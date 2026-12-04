"""Ekspor artefak ML terlatih, dataset kompak, arsip ZIP 300 DPI, dan aset statis untuk Vercel."""
from __future__ import annotations

import gzip
import json
import shutil
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from backend.api import api_overview
from src.config import ASSETS_DIR, HERO_OPEN_SOURCE_IMAGE, METRICS_PATH, OPEN_SOURCE_IMAGES
from src.data_loader import load_data
from src.models import build_journal_zip, load_metrics, load_model_bundle

API_DATA_DIR = BASE_DIR / "api" / "_data"
PUBLIC_DIR = BASE_DIR / "frontend" / "public"
PUBLIC_ASSETS_DIR = PUBLIC_DIR / "assets"
PUBLIC_IMAGES_DIR = PUBLIC_ASSETS_DIR / "images"
PUBLIC_DOWNLOADS_DIR = PUBLIC_DIR / "downloads"


def _round_list(values, ndigits: int = 6) -> list[float]:
    return [round(float(v), ndigits) for v in values]


def main() -> None:
    API_DATA_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DOWNLOADS_DIR.mkdir(parents=True, exist_ok=True)

    df = load_data()
    metrics = load_metrics()
    bundle = load_model_bundle()

    # 1. Ekspor bobot TF-IDF + MultinomialNB + Linear SVM (OvO) ke gzipped JSON
    vec = bundle["vectorizer"]
    nb = bundle["nb"]
    svm = bundle["svm"]
    le = bundle["label_encoder"]

    vocab_sorted = {str(k): int(v) for k, v in sorted(vec.vocabulary_.items(), key=lambda kv: kv[1])}
    svm_coef_dense = svm.coef_.toarray()

    weights_payload = {
        "classes": [str(c) for c in le.classes_],
        "vocab": vocab_sorted,
        "idf": _round_list(vec.idf_, 6),
        "nb": {
            "class_log_prior": _round_list(nb.class_log_prior_, 6),
            "feature_log_prob": [_round_list(row, 6) for row in nb.feature_log_prob_],
        },
        "svm": {
            "coef": [_round_list(row, 6) for row in svm_coef_dense],
            "intercept": _round_list(svm.intercept_, 6),
        },
    }
    weights_path = API_DATA_DIR / "model_weights.json.gz"
    with gzip.open(weights_path, "wb", compresslevel=9) as f:
        f.write(json.dumps(weights_payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))

    # 2. Ekspor dataset 5.290 baris ke gzipped JSON
    rows = []
    for idx, r in df.iterrows():
        rows.append(
            {
                "row_id": int(idx),
                "judul": str(r["judul"]),
                "sumber": str(r["sumber"]),
                "lembaga": str(r["lembaga"]),
                "label": str(r["label"]),
                "panjang_teks": int(r["panjang_teks"]),
                "jumlah_kata": int(r["jumlah_kata"]),
                "teks": str(r["teks"]),
                "teks_bersih": str(r["teks_bersih"]),
                "link": str(r["link"]),
            }
        )
    dataset_path = API_DATA_DIR / "dataset.json.gz"
    with gzip.open(dataset_path, "wb", compresslevel=9) as f:
        f.write(json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))

    # 3. Ekspor overview.json & metrics.json
    overview_payload = api_overview()
    overview_path = API_DATA_DIR / "overview.json"
    overview_path.write_text(
        json.dumps(overview_payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    metrics_dest = API_DATA_DIR / "metrics.json"
    shutil.copy2(METRICS_PATH, metrics_dest)

    # 4. Pre-build paket jurnal ZIP 300 DPI asli (Matplotlib/Seaborn)
    zip_bytes = build_journal_zip(df, metrics)
    zip_dest = PUBLIC_DOWNLOADS_DIR / "hasil_nb_svm_stunting.zip"
    zip_dest.write_bytes(zip_bytes)

    # 5. Salin aset aktif ke frontend/public/assets/ agar otomatis dibundel Vite ke dist/assets/
    shutil.copy2(ASSETS_DIR / "logo_stunting_insight.svg", PUBLIC_ASSETS_DIR / "logo_stunting_insight.svg")
    hero_src = Path(HERO_OPEN_SOURCE_IMAGE["path"])
    if hero_src.exists():
        shutil.copy2(hero_src, PUBLIC_IMAGES_DIR / hero_src.name)
    for item in OPEN_SOURCE_IMAGES:
        src_img = Path(item["path"])
        if src_img.exists():
            shutil.copy2(src_img, PUBLIC_IMAGES_DIR / src_img.name)

    for p in [weights_path, dataset_path, overview_path, metrics_dest, zip_dest]:
        print(f"EXPORTED {p.relative_to(BASE_DIR)} -> {p.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    main()
