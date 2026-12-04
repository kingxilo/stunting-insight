"""FastAPI backend untuk Stunting Insight SPA (REST API + SSE Streaming + Static SPA)."""
from __future__ import annotations

import io
import json
import logging
import math
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import CountVectorizer

from src.charts import generate_wordcloud_image
from src.config import (
    APP_NAME,
    APP_TAGLINE,
    APP_VERSION,
    ASSETS_DIR,
    BASE_DIR,
    HERO_OPEN_SOURCE_IMAGE,
    LABEL_DISPLAY,
    LABEL_ORDER,
    NON_MEDICAL_DISCLAIMER,
    OPEN_SOURCE_IMAGES,
    PROJECT_FULL_TITLE,
    SAMPLE_TEXTS,
)
from src.data_loader import load_data, summarize_dataset
from src.llm.client import MAX_INPUT_CHARS, stream_chat
from src.models import (
    artifacts_exist,
    build_journal_zip,
    load_metrics,
    load_model_bundle,
    predict_batch,
    predict_text,
)
from src.rag import StuntingRAGIndex

logger = logging.getLogger(__name__)

FRONTEND_DIST = BASE_DIR / "frontend" / "dist"

ID_STOPWORDS = {
    "dan", "yang", "di", "ke", "dari", "pada", "untuk", "dengan", "ini", "itu", "atau",
    "dalam", "tidak", "adalah", "akan", "juga", "oleh", "sebagai", "dapat", "lebih",
    "saat", "karena", "serta", "ada", "bisa", "telah", "agar", "secara", "bagi", "bahwa",
    "tersebut", "harus", "melalui", "antara", "namun", "seperti", "sangat", "masih",
    "sudah", "belum", "hingga", "sampai", "setiap", "sehingga", "bahkan", "para", "lain",
}


@lru_cache(maxsize=1)
def _get_df() -> pd.DataFrame:
    return load_data()


@lru_cache(maxsize=1)
def _get_metrics() -> dict:
    if not artifacts_exist():
        raise RuntimeError("Artefak model belum tersedia. Jalankan `python -m src.train`.")
    return load_metrics()


@lru_cache(maxsize=1)
def _get_bundle() -> dict:
    if not artifacts_exist():
        raise RuntimeError("Artefak model belum tersedia. Jalankan `python -m src.train`.")
    return load_model_bundle()


@lru_cache(maxsize=1)
def _get_rag() -> StuntingRAGIndex:
    return StuntingRAGIndex(_get_df())


def _filter_df(
    labels: list[str] | None = None,
    sources: list[str] | None = None,
    min_len: int | None = None,
    max_len: int | None = None,
    q: str | None = None,
) -> pd.DataFrame:
    df = _get_df()
    mask = np.ones(len(df), dtype=bool)
    if labels:
        norm_l = {l.strip().lower() for l in labels if l.strip()}
        if norm_l:
            mask &= df["label"].isin(norm_l).to_numpy()
    if sources:
        norm_s = {s.strip().lower() for s in sources if s.strip()}
        if norm_s:
            mask &= df["sumber"].str.lower().isin(norm_s).to_numpy()
    if min_len is not None:
        mask &= (df["panjang_teks"] >= min_len).to_numpy()
    if max_len is not None:
        mask &= (df["panjang_teks"] <= max_len).to_numpy()
    if q and q.strip():
        kw = q.strip().lower()
        mask &= (
            df["judul"].str.lower().str.contains(kw, regex=False, na=False).to_numpy()
            | df["teks"].str.lower().str.contains(kw, regex=False, na=False).to_numpy()
            | df["sumber"].str.lower().str.contains(kw, regex=False, na=False).to_numpy()
        )
    return df.loc[mask]


def _compute_top_ngrams(texts: pd.Series, top_n: int = 15, ngram_mode: str = "both") -> list[dict[str, Any]]:
    clean = texts.dropna().astype(str)
    if len(clean) == 0:
        return []
    ng_range = (1, 1) if ngram_mode == "unigram" else ((2, 2) if ngram_mode == "bigram" else (1, 2))
    vec = CountVectorizer(ngram_range=ng_range, max_features=3000, stop_words="english")
    try:
        mat = vec.fit_transform(clean)
        freqs = np.asarray(mat.sum(axis=0)).ravel()
        terms = vec.get_feature_names_out()
        pairs = [(str(t), int(f)) for t, f in zip(terms, freqs) if t not in ID_STOPWORDS and len(t) > 2]
        pairs.sort(key=lambda x: x[1], reverse=True)
        return [{"term": t, "count": c} for t, c in pairs[:top_n]]
    except ValueError:
        return []


app = FastAPI(title=f"{APP_NAME} API", version=APP_VERSION)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:8000", "http://127.0.0.1:8000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if ASSETS_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="assets")


class PredictRequest(BaseModel):
    teks: str = Field(..., min_length=1, max_length=3000)
    judul: str = Field("", max_length=250)


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    use_tools: bool = True


@app.get("/api/health")
def api_health() -> dict[str, Any]:
    return {
        "status": "ok",
        "app_name": APP_NAME,
        "version": APP_VERSION,
        "artifacts_ready": artifacts_exist(),
    }


@app.get("/api/overview")
def api_overview() -> dict[str, Any]:
    df = _get_df()
    metrics = _get_metrics()
    summary = summarize_dataset(df)
    images = [
        {
            "key": item["key"],
            "url": f"/assets/images/{Path(item['path']).name}",
            "width": item["width"],
            "height": item["height"],
            "judul": item["judul"],
            "deskripsi": item["deskripsi"],
            "alt": item["alt"],
            "penulis": item["penulis"],
            "lisensi": item["lisensi"],
            "sumber_url": item["sumber_url"],
        }
        for item in OPEN_SOURCE_IMAGES
    ]
    hero_image = None
    if Path(HERO_OPEN_SOURCE_IMAGE["path"]).exists():
        hero_image = {
            "key": HERO_OPEN_SOURCE_IMAGE["key"],
            "url": f"/assets/images/{Path(HERO_OPEN_SOURCE_IMAGE['path']).name}",
            "width": HERO_OPEN_SOURCE_IMAGE["width"],
            "height": HERO_OPEN_SOURCE_IMAGE["height"],
            "judul": HERO_OPEN_SOURCE_IMAGE["judul"],
            "deskripsi": HERO_OPEN_SOURCE_IMAGE["deskripsi"],
            "alt": HERO_OPEN_SOURCE_IMAGE["alt"],
            "penulis": HERO_OPEN_SOURCE_IMAGE["penulis"],
            "lisensi": HERO_OPEN_SOURCE_IMAGE["lisensi"],
            "sumber_url": HERO_OPEN_SOURCE_IMAGE["sumber_url"],
        }
    return {
        "app": {
            "name": APP_NAME,
            "version": APP_VERSION,
            "tagline": APP_TAGLINE,
            "project_full_title": PROJECT_FULL_TITLE,
            "disclaimer": NON_MEDICAL_DISCLAIMER,
        },
        "dataset_summary": summary,
        "length_bounds": {
            "min": int(df["panjang_teks"].min()),
            "max": int(df["panjang_teks"].max()),
        },
        "sources": sorted(df["sumber"].unique().tolist()),
        "models": metrics["models"],
        "cross_validation": metrics["cross_validation"],
        "group_split": {
            "holdout_svm_f1": metrics["group_split"]["holdout"]["svm_linear"]["f1_macro"],
            "holdout_nb_f1": metrics["group_split"]["holdout"]["naive_bayes"]["f1_macro"],
        },
        "summary": metrics["summary"],
        "samples": SAMPLE_TEXTS,
        "hero_image": hero_image,
        "images": images,
    }


@app.get("/api/explore")
def api_explore(
    labels: list[str] | None = Query(default=None),
    sources: list[str] | None = Query(default=None),
    min_len: int | None = None,
    max_len: int | None = None,
    q: str | None = None,
    top_n: int = Query(default=15, ge=5, le=30),
    ngram_mode: str = Query(default="both"),
) -> dict[str, Any]:
    df_all = _get_df()
    filtered = _filter_df(labels=labels, sources=sources, min_len=min_len, max_len=max_len, q=q)
    total = int(len(filtered))

    if total == 0:
        return {
            "total_all": int(len(df_all)),
            "total_filtered": 0,
            "unique_articles": 0,
            "avg_chars": 0.0,
            "avg_words": 0.0,
            "label_distribution": [],
            "length_stats": [],
            "heatmap": [],
            "top_articles": [],
            "ngrams_by_label": {c: [] for c in LABEL_ORDER},
        }

    # Distribusi label
    vc = filtered["label"].value_counts()
    label_dist = [
        {
            "label": cls,
            "display": LABEL_DISPLAY.get(cls, cls),
            "count": int(vc.get(cls, 0)),
            "pct": round(float(vc.get(cls, 0)) / total * 100, 1),
        }
        for cls in LABEL_ORDER
    ]

    # Statistik panjang teks (kuartil) per label
    length_stats = []
    for cls in LABEL_ORDER:
        sub = filtered[filtered["label"] == cls]["panjang_teks"]
        if len(sub) == 0:
            continue
        length_stats.append({
            "label": cls,
            "display": LABEL_DISPLAY.get(cls, cls),
            "count": int(len(sub)),
            "min": int(sub.min()),
            "q1": round(float(sub.quantile(0.25)), 1),
            "median": round(float(sub.median()), 1),
            "mean": round(float(sub.mean()), 1),
            "q3": round(float(sub.quantile(0.75)), 1),
            "max": int(sub.max()),
        })

    # Heatmap sumber x label
    ct = pd.crosstab(filtered["sumber"], filtered["label"]).reindex(columns=LABEL_ORDER, fill_value=0)
    ct = ct.loc[ct.sum(axis=1).sort_values(ascending=False).index]
    heatmap = [
        {
            "sumber": str(src),
            "beresiko_stunting": int(row["beresiko stunting"]),
            "sehat": int(row["sehat"]),
            "stunting": int(row["stunting"]),
            "total": int(row.sum()),
        }
        for src, row in ct.iterrows()
    ]

    # Top 15 artikel
    grp = (
        filtered.groupby(["judul", "sumber", "link"], dropna=False)
        .size()
        .reset_index(name="potongan")
        .sort_values("potongan", ascending=False)
        .head(15)
    )
    top_articles = [
        {
            "judul": str(r["judul"]),
            "sumber": str(r["sumber"]),
            "link": str(r["link"]),
            "potongan": int(r["potongan"]),
        }
        for _, r in grp.iterrows()
    ]

    # Top n-gram per kelas
    ngrams_by_label = {}
    for cls in LABEL_ORDER:
        sub_txt = filtered[filtered["label"] == cls]["teks_bersih"]
        ngrams_by_label[cls] = _compute_top_ngrams(sub_txt, top_n=top_n, ngram_mode=ngram_mode)

    return {
        "total_all": int(len(df_all)),
        "total_filtered": total,
        "unique_articles": int(filtered["link"].nunique()),
        "avg_chars": round(float(filtered["panjang_teks"].mean()), 1),
        "avg_words": round(float(filtered["jumlah_kata"].mean()), 1),
        "label_distribution": label_dist,
        "length_stats": length_stats,
        "heatmap": heatmap,
        "top_articles": top_articles,
        "ngrams_by_label": ngrams_by_label,
    }


@app.get("/api/explore/wordcloud")
def api_wordcloud(
    label: str = Query(...),
    labels: list[str] | None = Query(default=None),
    sources: list[str] | None = Query(default=None),
    min_len: int | None = None,
    max_len: int | None = None,
    q: str | None = None,
) -> Response:
    filtered = _filter_df(labels=labels, sources=sources, min_len=min_len, max_len=max_len, q=q)
    sub = filtered[filtered["label"] == label.strip().lower()]
    png = generate_wordcloud_image(sub["teks_bersih"], label.strip().lower())
    return Response(content=png, media_type="image/png")


@app.get("/api/explore/export-csv")
def api_explore_export_csv(
    labels: list[str] | None = Query(default=None),
    sources: list[str] | None = Query(default=None),
    min_len: int | None = None,
    max_len: int | None = None,
    q: str | None = None,
) -> Response:
    filtered = _filter_df(labels=labels, sources=sources, min_len=min_len, max_len=max_len, q=q)
    csv_bytes = filtered[["judul", "sumber", "label", "panjang_teks", "teks", "link"]].to_csv(index=False).encode("utf-8-sig")
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="dataset_stunting_terfilter.csv"'},
    )


@app.get("/api/model")
def api_model() -> dict[str, Any]:
    return _get_metrics()


@app.get("/api/model/export-zip")
def api_export_journal_zip() -> Response:
    df = _get_df()
    metrics = _get_metrics()
    zbytes = build_journal_zip(df, metrics)
    return Response(
        content=zbytes,
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="hasil_nb_svm_stunting.zip"'},
    )


@app.post("/api/predict")
def api_predict(req: PredictRequest) -> dict[str, Any]:
    teks = req.teks.strip()
    if not teks:
        raise HTTPException(status_code=400, detail="Teks tidak boleh kosong.")
    return predict_text(teks=teks, judul=req.judul.strip(), bundle=_get_bundle())


@app.post("/api/predict/batch")
async def api_predict_batch(file: UploadFile = File(...)) -> dict[str, Any]:
    raw = await file.read()
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Ukuran berkas melebihi batas 5 MB.")
    try:
        df_up = pd.read_csv(io.BytesIO(raw), encoding="utf-8-sig")
    except UnicodeDecodeError:
        df_up = pd.read_csv(io.BytesIO(raw), encoding="latin-1")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Format CSV tidak valid: {type(exc).__name__}") from exc

    if "teks" not in df_up.columns:
        raise HTTPException(status_code=400, detail="Kolom wajib `teks` tidak ditemukan pada berkas CSV.")
    if len(df_up) == 0:
        raise HTTPException(status_code=400, detail="Berkas CSV tidak memiliki baris data.")
    if len(df_up) > 5000:
        raise HTTPException(status_code=400, detail="Jumlah baris melebihi batas 5.000 baris.")

    df_res = predict_batch(df_up, bundle=_get_bundle())
    agree_rate = round(float(df_res["sepakat"].mean() * 100), 1)
    dom_svm = str(df_res["prediksi_svm"].mode()[0])
    csv_text = df_res.to_csv(index=False)

    preview_rows = df_res.head(100).fillna("").to_dict(orient="records")
    return {
        "total_rows": int(len(df_res)),
        "agree_rate": agree_rate,
        "dominant_svm": dom_svm,
        "dominant_svm_display": LABEL_DISPLAY.get(dom_svm, dom_svm),
        "preview": preview_rows,
        "csv_text": csv_text,
    }


@app.get("/api/predict/template-csv")
def api_predict_template_csv() -> Response:
    df_tpl = pd.DataFrame([{"judul": s["judul"], "teks": s["teks"]} for s in SAMPLE_TEXTS])
    return Response(
        content=df_tpl.to_csv(index=False).encode("utf-8-sig"),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="template_prediksi_batch.csv"'},
    )


@app.get("/api/dataset")
def api_dataset(
    q: str | None = None,
    labels: list[str] | None = Query(default=None),
    sources: list[str] | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=5, le=100),
) -> dict[str, Any]:
    df_all = _get_df()
    filtered = _filter_df(labels=labels, sources=sources, q=q)
    total = int(len(filtered))
    total_pages = max(1, math.ceil(total / page_size))
    safe_page = min(page, total_pages)
    start = (safe_page - 1) * page_size
    end = min(start + page_size, total)
    page_df = filtered.iloc[start:end]

    rows = []
    for idx, r in page_df.iterrows():
        teks_str = str(r["teks"])
        rows.append({
            "row_id": int(idx),
            "judul": str(r["judul"]),
            "sumber": str(r["sumber"]),
            "lembaga": str(r["lembaga"]),
            "label": str(r["label"]),
            "panjang_teks": int(r["panjang_teks"]),
            "teks_ringkas": teks_str if len(teks_str) <= 170 else teks_str[:167] + "...",
            "link": str(r["link"]),
        })

    return {
        "total_all": int(len(df_all)),
        "total_filtered": total,
        "page": safe_page,
        "page_size": page_size,
        "total_pages": total_pages,
        "rows": rows,
    }


@app.get("/api/dataset/{row_id}")
def api_dataset_detail(row_id: int) -> dict[str, Any]:
    df = _get_df()
    if row_id < 0 or row_id >= len(df):
        raise HTTPException(status_code=404, detail="ID baris dataset tidak ditemukan.")
    row = df.iloc[row_id]
    pred = predict_text(str(row["teks"]), judul=str(row["judul"]), bundle=_get_bundle())
    same = df[(df["link"] == row["link"]) & (df.index != row_id)].head(12)
    siblings = [
        {
            "row_id": int(sid),
            "label": str(sr["label"]),
            "teks": str(sr["teks"])[:260] + ("..." if len(str(sr["teks"])) > 260 else ""),
        }
        for sid, sr in same.iterrows()
    ]
    return {
        "row_id": int(row_id),
        "judul": str(row["judul"]),
        "sumber": str(row["sumber"]),
        "lembaga": str(row["lembaga"]),
        "label": str(row["label"]),
        "link": str(row["link"]),
        "teks": str(row["teks"]),
        "panjang_teks": int(row["panjang_teks"]),
        "prediction": pred,
        "same_article_count": int(len(df[(df["link"] == row["link"]) & (df.index != row_id)])),
        "same_article_samples": siblings,
    }


@app.post("/api/chat/stream")
def api_chat_stream(req: ChatRequest) -> StreamingResponse:
    if not req.messages:
        raise HTTPException(status_code=400, detail="Pesan tidak boleh kosong.")
    payload = [{"role": m.role, "content": m.content[:MAX_INPUT_CHARS]} for m in req.messages[-10:]]

    gen, meta = stream_chat(
        messages=payload,
        rag_index=_get_rag(),
        metrics=_get_metrics(),
        bundle=_get_bundle(),
        use_tools=req.use_tools,
    )

    def _sse():
        for chunk in gen:
            yield f"data: {json.dumps({'type': 'token', 'text': chunk}, ensure_ascii=False)}\n\n"
        public_meta = {"sources": meta.get("sources", [])}
        yield f"data: {json.dumps({'type': 'done', 'meta': public_meta}, ensure_ascii=False)}\n\n"

    return StreamingResponse(_sse(), media_type="text/event-stream")


# Sajikan bundle produksi React SPA bila frontend/dist sudah dibuild.
if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    spa_sub = FRONTEND_DIST / "spa-assets"
    if spa_sub.exists():
        app.mount("/spa-assets", StaticFiles(directory=str(spa_sub)), name="spa-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Endpoint tidak ditemukan.")
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
