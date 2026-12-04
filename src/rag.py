"""Indeks RAG ringan berbasis TF-IDF cosine similarity untuk pencarian artikel dataset."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel

from src.data_loader import bersihkan_teks


class StuntingRAGIndex:
    """Indeks pencarian potongan artikel berdasarkan kemiripan TF-IDF cosine."""

    def __init__(self, df: pd.DataFrame) -> None:
        self.df = df.reset_index(drop=True)
        self.vectorizer = TfidfVectorizer(
            max_features=15000,
            ngram_range=(1, 2),
            sublinear_tf=True,
        )
        corpus = self.df["teks_bersih"].fillna("").astype(str)
        self.matrix = self.vectorizer.fit_transform(corpus)

    def retrieve(
        self,
        kueri: str,
        k: int = 5,
        label: str | None = None,
        sumber: str | None = None,
    ) -> list[dict]:
        """Mengembalikan top-k potongan dataset paling relevan dengan kueri."""
        k = max(1, min(int(k), 15))
        clean_q = bersihkan_teks(kueri or "")

        mask = np.ones(len(self.df), dtype=bool)
        if label:
            lbl_norm = label.strip().lower()
            mask &= self.df["label"].str.lower().to_numpy() == lbl_norm
        if sumber:
            src_norm = sumber.strip().lower()
            mask &= (
                self.df["sumber"].str.lower().str.contains(src_norm, na=False).to_numpy()
                | self.df["lembaga"].str.lower().str.contains(src_norm, na=False).to_numpy()
            )

        valid_indices = np.where(mask)[0]
        if len(valid_indices) == 0:
            return []

        if not clean_q:
            top_indices = valid_indices[:k]
            scores = np.zeros(len(top_indices))
        else:
            q_vec = self.vectorizer.transform([clean_q])
            sims = linear_kernel(q_vec, self.matrix[valid_indices]).ravel()
            order = np.argsort(sims)[::-1][:k]
            top_indices = valid_indices[order]
            scores = sims[order]

        results = []
        for idx, sim in zip(top_indices, scores):
            row = self.df.iloc[int(idx)]
            results.append({
                "row_id": int(idx),
                "judul": str(row["judul"]),
                "sumber": str(row["sumber"]),
                "lembaga": str(row["lembaga"]),
                "link": str(row["link"]),
                "label": str(row["label"]),
                "teks": str(row["teks"]),
                "skor_kemiripan": round(float(sim), 4),
            })
        return results
