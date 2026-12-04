"""Inferensi model, pemuatan artefak, dan ekspor paket jurnal ZIP (CSV + PNG 300 DPI)."""
from __future__ import annotations

import io
import json
import logging
import zipfile
from pathlib import Path

import joblib
import matplotlib
import numpy as np
import pandas as pd

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns

from src.config import (
    LABEL_COLORS,
    LABEL_DISPLAY,
    LABEL_ENCODER_PATH,
    METRICS_PATH,
    MODEL_COLORS,
    MODEL_NB_PATH,
    MODEL_SVM_PATH,
    VECTORIZER_PATH,
)
from src.data_loader import bersihkan_teks

logger = logging.getLogger(__name__)


def artifacts_exist() -> bool:
    """Memeriksa apakah seluruh artefak model dan metrics.json tersedia."""
    return all(
        p.exists()
        for p in [MODEL_NB_PATH, MODEL_SVM_PATH, VECTORIZER_PATH, LABEL_ENCODER_PATH, METRICS_PATH]
    )


def load_metrics(path: Path | None = None) -> dict:
    """Memuat metrics.json hasil pelatihan."""
    target = path or METRICS_PATH
    if not target.exists():
        raise FileNotFoundError(f"File metrik tidak ditemukan: {target}")
    with open(target, "r", encoding="utf-8") as f:
        return json.load(f)


def load_model_bundle() -> dict:
    """Memuat model NB, SVM, TF-IDF vectorizer, dan LabelEncoder dari disk."""
    if not artifacts_exist():
        raise FileNotFoundError("Artefak model belum tersedia. Jalankan pelatihan terlebih dahulu.")
    return {
        "nb": joblib.load(MODEL_NB_PATH),
        "svm": joblib.load(MODEL_SVM_PATH),
        "vectorizer": joblib.load(VECTORIZER_PATH),
        "label_encoder": joblib.load(LABEL_ENCODER_PATH),
    }


def _softmax(values: np.ndarray) -> np.ndarray:
    """Menghitung softmax secara stabil untuk mengubah skor decision_function menjadi skor relatif."""
    arr = np.asarray(values, dtype=np.float64)
    shifted = arr - np.max(arr)
    exp_v = np.exp(shifted)
    return exp_v / np.sum(exp_v)


def predict_text(
    teks: str,
    judul: str = "",
    bundle: dict | None = None,
) -> dict:
    """Memprediksi satu teks menggunakan Naive Bayes dan SVM Linear."""
    if bundle is None:
        bundle = load_model_bundle()

    model_nb = bundle["nb"]
    model_svm = bundle["svm"]
    vectorizer = bundle["vectorizer"]
    le = bundle["label_encoder"]
    classes = [str(c) for c in le.classes_]

    gabungan = f"{judul.strip()} {teks.strip()}".strip() if judul else teks.strip()
    teks_bersih = bersihkan_teks(gabungan)
    vec = vectorizer.transform([teks_bersih])

    # Naive Bayes: probabilitas posterior (predict_proba)
    nb_pred_idx = int(model_nb.predict(vec)[0])
    nb_label = str(le.inverse_transform([nb_pred_idx])[0])
    nb_probs = model_nb.predict_proba(vec)[0]
    nb_scores = {cls: round(float(prob), 4) for cls, prob in zip(classes, nb_probs)}

    # SVM Linear: decision_function -> softmax (skor relatif, bukan probabilitas terkalibrasi)
    svm_pred_idx = int(model_svm.predict(vec)[0])
    svm_label = str(le.inverse_transform([svm_pred_idx])[0])
    raw_dec = model_svm.decision_function(vec)
    if raw_dec.ndim == 2:
        raw_vec = raw_dec[0]
    else:
        raw_vec = np.array([float(-raw_dec[0]), float(raw_dec[0])])
    svm_rel = _softmax(raw_vec)
    svm_scores = {cls: round(float(sc), 4) for cls, sc in zip(classes, svm_rel)}
    svm_raw = {cls: round(float(sc), 4) for cls, sc in zip(classes, raw_vec)}

    return {
        "teks_asli": teks,
        "judul": judul,
        "teks_bersih": teks_bersih,
        "char_len": len(teks.strip()),
        "matched_tokens": int(vec.nnz),
        "agree": nb_label == svm_label,
        "nb": {
            "label": nb_label,
            "scores": nb_scores,
            "confidence": nb_scores[nb_label],
            "score_type": "Probabilitas posterior (predict_proba)",
            "is_calibrated": True,
        },
        "svm": {
            "label": svm_label,
            "scores": svm_scores,
            "raw_scores": svm_raw,
            "confidence": svm_scores[svm_label],
            "score_type": "Skor relatif (bukan probabilitas terkalibrasi)",
            "is_calibrated": False,
        },
    }


def predict_batch(df_in: pd.DataFrame, bundle: dict | None = None) -> pd.DataFrame:
    """Memprediksi batch dataframe dengan kolom wajib `teks` dan opsional `judul`."""
    if bundle is None:
        bundle = load_model_bundle()

    if "teks" not in df_in.columns:
        raise ValueError("File CSV harus memiliki kolom `teks`.")

    df_out = df_in.copy()
    judul_col = df_out["judul"].fillna("").astype(str) if "judul" in df_out.columns else pd.Series([""] * len(df_out))
    teks_col = df_out["teks"].fillna("").astype(str)
    teks_bersih = (judul_col + " " + teks_col).apply(bersihkan_teks)

    vec = bundle["vectorizer"].transform(teks_bersih)
    le = bundle["label_encoder"]
    classes = [str(c) for c in le.classes_]

    # Naive Bayes
    nb_pred = le.inverse_transform(bundle["nb"].predict(vec))
    nb_proba = bundle["nb"].predict_proba(vec)

    # SVM Linear
    svm_pred = le.inverse_transform(bundle["svm"].predict(vec))
    svm_dec = bundle["svm"].decision_function(vec)
    svm_rel = np.apply_along_axis(_softmax, 1, svm_dec)

    df_out["prediksi_nb"] = nb_pred
    df_out["skor_nb_tertinggi"] = np.round(np.max(nb_proba, axis=1), 4)
    df_out["prediksi_svm"] = svm_pred
    df_out["skor_relatif_svm_tertinggi"] = np.round(np.max(svm_rel, axis=1), 4)
    df_out["sepakat"] = df_out["prediksi_nb"] == df_out["prediksi_svm"]

    for i, cls in enumerate(classes):
        slug = cls.replace(" ", "_")
        df_out[f"nb_prob_{slug}"] = np.round(nb_proba[:, i], 4)
        df_out[f"svm_rel_{slug}"] = np.round(svm_rel[:, i], 4)

    return df_out


def build_journal_zip(df: pd.DataFrame, metrics: dict) -> bytes:
    """Membuat paket jurnal (ZIP berisi CSV tabel + grafik PNG 300 DPI)."""
    buf = io.BytesIO()
    classes = metrics["classes"]
    nb_m = metrics["models"]["naive_bayes"]["metrics_80_20"]
    svm_m = metrics["models"]["svm_linear"]["metrics_80_20"]
    cv_nb = metrics["cross_validation"]["naive_bayes"]
    cv_svm = metrics["cross_validation"]["svm_linear"]

    # 1. Tabel perbandingan utama
    df_perbandingan = pd.DataFrame([
        {
            "Algoritma": "Naive Bayes (MultinomialNB)",
            "Accuracy (80:20)": nb_m["accuracy"],
            "Precision Macro": nb_m["precision_macro"],
            "Recall Macro": nb_m["recall_macro"],
            "F1-Score Macro": nb_m["f1_macro"],
            "F1-Score Weighted": nb_m["f1_weighted"],
            "CV Accuracy (5-Fold)": cv_nb["accuracy_mean"],
            "CV F1-Macro (5-Fold)": cv_nb["f1_macro_mean"],
            "Waktu Latih (detik)": nb_m["train_time_sec"],
            "Waktu Prediksi (detik)": nb_m["pred_time_sec"],
        },
        {
            "Algoritma": "SVM (Linear Kernel)",
            "Accuracy (80:20)": svm_m["accuracy"],
            "Precision Macro": svm_m["precision_macro"],
            "Recall Macro": svm_m["recall_macro"],
            "F1-Score Macro": svm_m["f1_macro"],
            "F1-Score Weighted": svm_m["f1_weighted"],
            "CV Accuracy (5-Fold)": cv_svm["accuracy_mean"],
            "CV F1-Macro (5-Fold)": cv_svm["f1_macro_mean"],
            "Waktu Latih (detik)": svm_m["train_time_sec"],
            "Waktu Prediksi (detik)": svm_m["pred_time_sec"],
        },
    ])

    # 2. Tabel detail per kelas
    detail_rows = []
    for nama_alg, m in [("Naive Bayes (MultinomialNB)", nb_m), ("SVM (Linear Kernel)", svm_m)]:
        for cls in classes:
            c = m["per_class"][cls]
            detail_rows.append({
                "Algoritma": nama_alg,
                "Kelas": cls,
                "Precision": c["precision"],
                "Recall": c["recall"],
                "F1-Score": c["f1_score"],
                "Support": c["support"],
            })
        for avg_k, avg_label in [("macro_avg", "macro avg"), ("weighted_avg", "weighted avg")]:
            c = m[avg_k]
            detail_rows.append({
                "Algoritma": nama_alg,
                "Kelas": avg_label,
                "Precision": c["precision"],
                "Recall": c["recall"],
                "F1-Score": c["f1_score"],
                "Support": c["support"],
            })
    df_detail = pd.DataFrame(detail_rows)

    # 3. Tabel skenario split
    df_split = pd.DataFrame(metrics["split_scenarios"])

    # 4. Tabel group split
    gs = metrics["group_split"]
    df_group = pd.DataFrame([
        {
            "Algoritma": "Naive Bayes (MultinomialNB)",
            "Standard 80:20 F1-Macro": nb_m["f1_macro"],
            "Group Split 80:20 F1-Macro": gs["holdout"]["naive_bayes"]["f1_macro"],
            "Standard 5-Fold CV F1-Macro": cv_nb["f1_macro_mean"],
            "Group 5-Fold CV F1-Macro": gs["cv_5fold"]["naive_bayes"]["f1_macro_mean"],
        },
        {
            "Algoritma": "SVM (Linear Kernel)",
            "Standard 80:20 F1-Macro": svm_m["f1_macro"],
            "Group Split 80:20 F1-Macro": gs["holdout"]["svm_linear"]["f1_macro"],
            "Standard 5-Fold CV F1-Macro": cv_svm["f1_macro_mean"],
            "Group 5-Fold CV F1-Macro": gs["cv_5fold"]["svm_linear"]["f1_macro_mean"],
        },
    ])

    # 5. Tabel uji prediksi contoh teks
    df_samples = pd.DataFrame(metrics.get("sample_predictions", []))

    def _fig_to_png_bytes(fig: plt.Figure) -> bytes:
        img_buf = io.BytesIO()
        fig.savefig(img_buf, format="png", dpi=300, bbox_inches="tight", facecolor="white")
        plt.close(fig)
        return img_buf.getvalue()

    # Grafik 1: Distribusi kelas
    fig1, ax1 = plt.subplots(figsize=(6.8, 4.2))
    counts = df["label"].value_counts()
    bar_colors = [LABEL_COLORS.get(lbl, "#2E9E5B") for lbl in counts.index]
    bars = ax1.bar(
        [LABEL_DISPLAY.get(lbl, lbl) for lbl in counts.index],
        counts.values,
        color=bar_colors,
        width=0.55,
    )
    for b, val in zip(bars, counts.values):
        pct = val / len(df) * 100
        ax1.annotate(
            f"{val:,} ({pct:.1f}%)",
            (b.get_x() + b.get_width() / 2, val),
            ha="center",
            va="bottom",
            fontsize=9,
            fontweight="bold",
        )
    ax1.set_title("Distribusi Kelas Status Stunting", fontsize=12, fontweight="bold", pad=12)
    ax1.set_ylabel("Jumlah Data")
    ax1.set_ylim(0, max(counts.values) * 1.16)
    ax1.grid(axis="y", linestyle="--", alpha=0.35)
    ax1.spines[["top", "right"]].set_visible(False)
    png1 = _fig_to_png_bytes(fig1)

    # Grafik 2: Confusion Matrix berdampingan
    fig2, axes = plt.subplots(1, 2, figsize=(11.5, 4.6))
    disp_labels = [LABEL_DISPLAY.get(c, c) for c in classes]
    sns.heatmap(
        np.array(nb_m["confusion_matrix"]),
        annot=True,
        fmt="d",
        cmap="Greens",
        xticklabels=disp_labels,
        yticklabels=disp_labels,
        ax=axes[0],
        cbar=False,
    )
    axes[0].set_title(f"Confusion Matrix - Naive Bayes\n(Accuracy: {nb_m['accuracy']:.4f})", fontweight="bold")
    axes[0].set_xlabel("Prediksi Label")
    axes[0].set_ylabel("Label Sebenarnya")

    sns.heatmap(
        np.array(svm_m["confusion_matrix"]),
        annot=True,
        fmt="d",
        cmap="YlGn",
        xticklabels=disp_labels,
        yticklabels=disp_labels,
        ax=axes[1],
        cbar=False,
    )
    axes[1].set_title(f"Confusion Matrix - SVM Linear\n(Accuracy: {svm_m['accuracy']:.4f})", fontweight="bold")
    axes[1].set_xlabel("Prediksi Label")
    axes[1].set_ylabel("Label Sebenarnya")
    fig2.tight_layout()
    png2 = _fig_to_png_bytes(fig2)

    # Grafik 3: Perbandingan kinerja utama
    fig3, ax3 = plt.subplots(figsize=(9.5, 4.8))
    metric_labels = ["Accuracy\n(80:20)", "Precision\nMacro", "Recall\nMacro", "F1-Score\nMacro", "CV Accuracy\n(5-Fold)", "CV F1-Macro\n(5-Fold)"]
    nb_vals = [nb_m["accuracy"], nb_m["precision_macro"], nb_m["recall_macro"], nb_m["f1_macro"], cv_nb["accuracy_mean"], cv_nb["f1_macro_mean"]]
    svm_vals = [svm_m["accuracy"], svm_m["precision_macro"], svm_m["recall_macro"], svm_m["f1_macro"], cv_svm["accuracy_mean"], cv_svm["f1_macro_mean"]]
    x_pos = np.arange(len(metric_labels))
    w = 0.36
    b1 = ax3.bar(x_pos - w / 2, nb_vals, w, label="Naive Bayes", color=MODEL_COLORS["Naive Bayes"])
    b2 = ax3.bar(x_pos + w / 2, svm_vals, w, label="SVM Linear", color=MODEL_COLORS["SVM Linear"])
    for group in (b1, b2):
        for bar in group:
            h = bar.get_height()
            ax3.annotate(f"{h:.3f}", (bar.get_x() + bar.get_width() / 2, h), ha="center", va="bottom", fontsize=8.5, fontweight="bold")
    ax3.set_title("Perbandingan Kinerja Naive Bayes vs SVM Linear", fontsize=12, fontweight="bold", pad=12)
    ax3.set_xticks(x_pos)
    ax3.set_xticklabels(metric_labels)
    ax3.set_ylim(0, 1.12)
    ax3.set_ylabel("Skor")
    ax3.legend(frameon=False)
    ax3.grid(axis="y", linestyle="--", alpha=0.35)
    ax3.spines[["top", "right"]].set_visible(False)
    png3 = _fig_to_png_bytes(fig3)

    # Grafik 4: Standard vs Group Split (anti-leakage)
    fig4, ax4 = plt.subplots(figsize=(8.2, 4.4))
    cats = ["Standard Split\n(80:20)", "Group Split\n(Per Artikel)", "5-Fold CV\n(Stratified)", "5-Fold Group CV\n(Per Artikel)"]
    nb_g = [nb_m["f1_macro"], gs["holdout"]["naive_bayes"]["f1_macro"], cv_nb["f1_macro_mean"], gs["cv_5fold"]["naive_bayes"]["f1_macro_mean"]]
    svm_g = [svm_m["f1_macro"], gs["holdout"]["svm_linear"]["f1_macro"], cv_svm["f1_macro_mean"], gs["cv_5fold"]["svm_linear"]["f1_macro_mean"]]
    x4 = np.arange(len(cats))
    gb1 = ax4.bar(x4 - w / 2, nb_g, w, label="Naive Bayes", color=MODEL_COLORS["Naive Bayes"])
    gb2 = ax4.bar(x4 + w / 2, svm_g, w, label="SVM Linear", color=MODEL_COLORS["SVM Linear"])
    for group in (gb1, gb2):
        for bar in group:
            h = bar.get_height()
            ax4.annotate(f"{h:.3f}", (bar.get_x() + bar.get_width() / 2, h), ha="center", va="bottom", fontsize=8.5, fontweight="bold")
    ax4.set_title("Dampak Kebocoran Artikel: Standard Split vs Group Split (F1-Macro)", fontsize=11.5, fontweight="bold", pad=12)
    ax4.set_xticks(x4)
    ax4.set_xticklabels(cats)
    ax4.set_ylim(0, 1.12)
    ax4.set_ylabel("F1-Macro")
    ax4.legend(frameon=False)
    ax4.grid(axis="y", linestyle="--", alpha=0.35)
    ax4.spines[["top", "right"]].set_visible(False)
    png4 = _fig_to_png_bytes(fig4)

    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("hasil_jurnal/01_distribusi_kelas_stunting.png", png1)
        zf.writestr("hasil_jurnal/02_confusion_matrix_nb_svm.png", png2)
        zf.writestr("hasil_jurnal/03_perbandingan_kinerja_nb_svm.png", png3)
        zf.writestr("hasil_jurnal/04_standard_vs_group_split.png", png4)
        zf.writestr("hasil_jurnal/tabel_01_perbandingan_nb_svm.csv", df_perbandingan.to_csv(index=False).encode("utf-8-sig"))
        zf.writestr("hasil_jurnal/tabel_02_detail_per_kelas_nb_svm.csv", df_detail.to_csv(index=False).encode("utf-8-sig"))
        zf.writestr("hasil_jurnal/tabel_03_perbandingan_split_80_70_60.csv", df_split.to_csv(index=False).encode("utf-8-sig"))
        zf.writestr("hasil_jurnal/tabel_04_evaluasi_group_split.csv", df_group.to_csv(index=False).encode("utf-8-sig"))
        zf.writestr("hasil_jurnal/tabel_05_uji_prediksi_teks_baru.csv", df_samples.to_csv(index=False).encode("utf-8-sig"))

    return buf.getvalue()
