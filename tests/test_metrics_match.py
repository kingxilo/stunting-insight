"""Verifikasi reproduksibilitas metrik train.py terhadap hasil notebook referensi (selisih <= 0.0001)."""
import pytest

from src.models import artifacts_exist, load_metrics


def test_artifacts_and_metrics_match_notebook():
    assert artifacts_exist(), "Artefak belum dibuat. Jalankan `python -m src.train` terlebih dahulu."
    m = load_metrics()

    nb = m["models"]["naive_bayes"]["metrics_80_20"]
    svm = m["models"]["svm_linear"]["metrics_80_20"]
    cv_nb = m["cross_validation"]["naive_bayes"]
    cv_svm = m["cross_validation"]["svm_linear"]

    # Nilai referensi langsung dari output notebook Perbandingan_Naive_Bayes_dan_SVM_Stunting (1).ipynb
    assert abs(nb["accuracy"] - 0.7637) <= 0.0001
    assert abs(nb["precision_macro"] - 0.7842) <= 0.0001
    assert abs(nb["recall_macro"] - 0.7469) <= 0.0001
    assert abs(nb["f1_macro"] - 0.7628) <= 0.0001
    assert abs(nb["f1_weighted"] - 0.7637) <= 0.0001
    assert abs(cv_nb["accuracy_mean"] - 0.7592) <= 0.0002
    assert abs(cv_nb["f1_macro_mean"] - 0.7484) <= 0.0002

    assert abs(svm["accuracy"] - 0.8629) <= 0.0001
    assert abs(svm["precision_macro"] - 0.8568) <= 0.0001
    assert abs(svm["recall_macro"] - 0.8632) <= 0.0001
    assert abs(svm["f1_macro"] - 0.8595) <= 0.0001
    assert abs(svm["f1_weighted"] - 0.8629) <= 0.0001
    assert abs(cv_svm["accuracy_mean"] - 0.8561) <= 0.0002
    assert abs(cv_svm["f1_macro_mean"] - 0.8567) <= 0.0002

    # Skenario split harus tepat 80:20, 70:30, 60:40 (masing-masing 2 model = 6 entri)
    splits = sorted({row["split"] for row in m["split_scenarios"]})
    assert splits == ["60:40", "70:30", "80:20"]
    assert len(m["split_scenarios"]) == 6

    # Group split harus tersedia
    assert "holdout" in m["group_split"]
    assert "cv_5fold" in m["group_split"]
    assert m["summary"]["best_model_name"] == "SVM Linear"
