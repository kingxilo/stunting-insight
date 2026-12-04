"""Pemuatan dan pembersihan dataset stunting (mereproduksi pipeline notebook)."""
from __future__ import annotations

import logging
import re
from pathlib import Path
from urllib.parse import urlparse

import pandas as pd

from src.config import DEFAULT_DATASET_PATH, FALLBACK_DATASET_PATH

logger = logging.getLogger(__name__)


def bersihkan_teks(teks: str) -> str:
    """Membersihkan teks persis seperti fungsi `bersihkan_teks` pada notebook referensi."""
    teks = str(teks).lower()
    teks = re.sub(r"http\S+|www\.\S+", " ", teks)
    teks = re.sub(r"[^a-z0-9\s]", " ", teks)
    teks = re.sub(r"\s+", " ", teks).strip()
    return teks


def extract_domain(link: str) -> str:
    """Mengekstrak domain bersih dari URL sumber."""
    if not link or not isinstance(link, str):
        return "tidak diketahui"
    try:
        parsed = urlparse(link.strip())
        host = parsed.netloc.lower()
        if host.startswith("www."):
            host = host[4:]
        return host or "tidak diketahui"
    except Exception:
        return "tidak diketahui"


def map_source_group(domain: str) -> str:
    """Mengelompokkan domain ke lembaga utama (UNICEF, WHO, Kemenkes)."""
    d = (domain or "").lower()
    if "unicef" in d:
        return "UNICEF"
    if "who.int" in d:
        return "WHO"
    if "kemkes" in d:
        return "Kemenkes RI"
    return domain or "Lainnya"


def resolve_dataset_path(path: str | Path | None = None) -> Path:
    """Menemukan lokasi file CSV dataset."""
    if path is not None:
        p = Path(path)
        if p.exists():
            return p
    if DEFAULT_DATASET_PATH.exists():
        return DEFAULT_DATASET_PATH
    if FALLBACK_DATASET_PATH.exists():
        return FALLBACK_DATASET_PATH
    raise FileNotFoundError(
        f"Dataset tidak ditemukan di {DEFAULT_DATASET_PATH} maupun {FALLBACK_DATASET_PATH}."
    )


def load_data(path: str | Path | None = None) -> pd.DataFrame:
    """Memuat dan membersihkan dataset serta menurunkan kolom `sumber`, `panjang_teks`, dan `teks_bersih`."""
    csv_path = resolve_dataset_path(path)
    df = pd.read_csv(csv_path, encoding="utf-8-sig")

    required_cols = {"judul", "link", "teks", "label"}
    missing = required_cols - set(df.columns)
    if missing:
        raise ValueError(f"Kolom wajib tidak ditemukan pada dataset: {sorted(missing)}")

    # Pembersihan identik dengan notebook
    df["judul"] = df["judul"].fillna("").astype(str)
    df["link"] = df["link"].fillna("").astype(str).str.strip()
    df = df.dropna(subset=["teks", "label"]).copy()
    df["teks"] = df["teks"].astype(str).str.strip()
    df["label"] = df["label"].astype(str).str.strip().str.lower()
    df = df[(df["teks"] != "") & (df["label"] != "")]
    df = df.drop_duplicates(subset=["teks"]).reset_index(drop=True)

    # Kolom turunan
    df["teks_bersih"] = (df["judul"] + " " + df["teks"]).apply(bersihkan_teks)
    df["sumber"] = df["link"].apply(extract_domain)
    df["lembaga"] = df["sumber"].apply(map_source_group)
    df["panjang_teks"] = df["teks"].str.len()
    df["jumlah_kata"] = df["teks"].str.split().str.len()

    logger.info("Dataset berhasil dimuat: %d baris, %d artikel unik.", len(df), df["link"].nunique())
    return df


def summarize_dataset(df: pd.DataFrame) -> dict:
    """Menghitung ringkasan statistik dataset untuk dashboard, landing, dan chatbot."""
    total = int(len(df))
    label_counts = df["label"].value_counts().to_dict()
    label_pct = {k: round(v / total * 100, 2) if total else 0.0 for k, v in label_counts.items()}
    source_counts = df["sumber"].value_counts().to_dict()
    institution_counts = df["lembaga"].value_counts().to_dict()

    top_articles = (
        df.groupby(["judul", "link", "sumber", "lembaga"], dropna=False)
        .agg(
            jumlah_potongan=("teks", "count"),
            label_dominan=("label", lambda s: s.value_counts().index[0]),
            rata_panjang=("panjang_teks", "mean"),
        )
        .reset_index()
        .sort_values("jumlah_potongan", ascending=False)
    )

    return {
        "total_rows": total,
        "unique_articles": int(df["link"].nunique()),
        "unique_sources": int(df["sumber"].nunique()),
        "unique_institutions": int(df["lembaga"].nunique()),
        "num_classes": int(df["label"].nunique()),
        "avg_text_len": round(float(df["panjang_teks"].mean()), 1) if total else 0.0,
        "median_text_len": round(float(df["panjang_teks"].median()), 1) if total else 0.0,
        "avg_word_count": round(float(df["jumlah_kata"].mean()), 1) if total else 0.0,
        "label_counts": {k: int(v) for k, v in label_counts.items()},
        "label_pct": label_pct,
        "source_counts": {k: int(v) for k, v in source_counts.items()},
        "institution_counts": {k: int(v) for k, v in institution_counts.items()},
        "top_articles": top_articles.head(15).to_dict(orient="records"),
    }
