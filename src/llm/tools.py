"""Tool terstruktur yang dapat dipanggil Asisten Stunting Insight."""
from __future__ import annotations

from typing import Any

from src.models import load_metrics, load_model_bundle, predict_text
from src.rag import StuntingRAGIndex


def klasifikasi_teks(teks: str, bundle: dict | None = None) -> dict[str, Any]:
    """Mengklasifikasikan teks dengan Naive Bayes dan SVM Linear."""
    if not teks or not str(teks).strip():
        return {"error": "Teks tidak boleh kosong."}
    cleaned_input = str(teks).strip()[:3000]
    res = predict_text(cleaned_input, bundle=bundle)
    return {
        "teks_ringkas": cleaned_input[:240],
        "sepakat": res["agree"],
        "naive_bayes": {
            "label": res["nb"]["label"],
            "probabilitas": res["nb"]["scores"],
            "catatan_skor": res["nb"]["score_type"],
        },
        "svm_linear": {
            "label": res["svm"]["label"],
            "skor_relatif": res["svm"]["scores"],
            "catatan_skor": res["svm"]["score_type"],
        },
        "disclaimer": "Model mengklasifikasikan teks berdasarkan pola kata, bukan mendiagnosis status gizi anak.",
    }


def cari_artikel(
    kueri: str,
    rag_index: StuntingRAGIndex,
    label: str | None = None,
    sumber: str | None = None,
    k: int = 5,
) -> list[dict[str, Any]]:
    """Mencari potongan artikel relevan dari dataset Stunting Insight."""
    hits = rag_index.retrieve(kueri=kueri, k=k, label=label, sumber=sumber)
    return [
        {
            "judul": h["judul"],
            "sumber": h["sumber"],
            "lembaga": h["lembaga"],
            "label": h["label"],
            "link": h["link"],
            "skor_kemiripan": h["skor_kemiripan"],
            "teks": h["teks"][:350],
        }
        for h in hits
    ]


def ringkas_statistik(topik: str = "model", metrics: dict | None = None) -> dict[str, Any]:
    """Mengembalikan ringkasan angka resmi dari metrics.json berdasarkan topik."""
    if metrics is None:
        metrics = load_metrics()

    t = (topik or "model").strip().lower()
    ds = metrics["dataset_summary"]
    nb = metrics["models"]["naive_bayes"]["metrics_80_20"]
    svm = metrics["models"]["svm_linear"]["metrics_80_20"]
    cv = metrics["cross_validation"]

    if t == "dataset":
        return {
            "topik": "dataset",
            "total_baris": ds["total_rows"],
            "artikel_unik": ds["unique_articles"],
            "jumlah_kelas": ds["num_classes"],
            "jumlah_domain_sumber": ds["unique_sources"],
            "rata_panjang_karakter": ds["avg_text_len"],
            "median_panjang_karakter": ds["median_text_len"],
            "distribusi_label": ds["label_counts"],
            "persentase_label": ds["label_pct"],
        }
    if t == "kelas":
        return {
            "topik": "kelas",
            "distribusi_label": ds["label_counts"],
            "persentase_label": ds["label_pct"],
            "performa_per_kelas_nb": nb["per_class"],
            "performa_per_kelas_svm": svm["per_class"],
            "kelas_tersulit_model_terbaik": metrics["summary"]["hardest_class_best_model"],
            "recall_terendah_nb": metrics["summary"]["lowest_recall_class_nb"],
        }
    if t == "sumber":
        return {
            "topik": "sumber",
            "domain": ds["source_counts"],
            "lembaga": ds["institution_counts"],
            "top_5_artikel": ds["top_articles"][:5],
        }
    return {
        "topik": "model",
        "model_terbaik": metrics["summary"]["best_model_name"],
        "selisih_cv_f1_macro": metrics["summary"]["cv_f1_macro_diff"],
        "naive_bayes_80_20": {
            "accuracy": nb["accuracy"],
            "precision_macro": nb["precision_macro"],
            "recall_macro": nb["recall_macro"],
            "f1_macro": nb["f1_macro"],
            "f1_weighted": nb["f1_weighted"],
            "train_time_sec": nb["train_time_sec"],
            "pred_time_sec": nb["pred_time_sec"],
        },
        "svm_linear_80_20": {
            "accuracy": svm["accuracy"],
            "precision_macro": svm["precision_macro"],
            "recall_macro": svm["recall_macro"],
            "f1_macro": svm["f1_macro"],
            "f1_weighted": svm["f1_weighted"],
            "train_time_sec": svm["train_time_sec"],
            "pred_time_sec": svm["pred_time_sec"],
        },
        "cv_5fold": {
            "naive_bayes": {
                "accuracy_mean": cv["naive_bayes"]["accuracy_mean"],
                "f1_macro_mean": cv["naive_bayes"]["f1_macro_mean"],
            },
            "svm_linear": {
                "accuracy_mean": cv["svm_linear"]["accuracy_mean"],
                "f1_macro_mean": cv["svm_linear"]["f1_macro_mean"],
            },
        },
        "group_split_holdout_f1_macro": {
            "naive_bayes": metrics["group_split"]["holdout"]["naive_bayes"]["f1_macro"],
            "svm_linear": metrics["group_split"]["holdout"]["svm_linear"]["f1_macro"],
        },
    }


def execute_tool(
    name: str,
    arguments: dict[str, Any],
    rag_index: StuntingRAGIndex,
    metrics: dict,
    bundle: dict | None = None,
) -> dict[str, Any]:
    """Menjalankan tool berdasarkan nama dan mengembalikan hasil beserta daftar sumber."""
    if name == "klasifikasi_teks":
        teks = arguments.get("teks", "")
        res = klasifikasi_teks(teks=teks, bundle=bundle or load_model_bundle())
        return {"result": res, "sources": []}
    if name == "cari_artikel":
        hits = cari_artikel(
            kueri=arguments.get("kueri", ""),
            rag_index=rag_index,
            label=arguments.get("label"),
            sumber=arguments.get("sumber"),
            k=int(arguments.get("k", 5)),
        )
        return {"result": hits, "sources": hits}
    if name == "ringkas_statistik":
        topik = arguments.get("topik", "model")
        res = ringkas_statistik(topik=topik, metrics=metrics)
        return {"result": res, "sources": []}
    return {"result": {"error": f"Tool tidak dikenal: {name}"}, "sources": []}
