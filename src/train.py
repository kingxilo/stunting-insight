"""Pipeline pelatihan dan evaluasi model Naive Bayes & SVM (reproduksi persis notebook)."""
from __future__ import annotations

import json
import logging
import platform
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import (
    GroupShuffleSplit,
    StratifiedGroupKFold,
    StratifiedKFold,
    cross_val_score,
    train_test_split,
)
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import LabelEncoder
from sklearn.svm import SVC

from src.config import (
    APP_VERSION,
    ARTIFACTS_DIR,
    LABEL_ENCODER_PATH,
    METRICS_PATH,
    MODEL_NB_PATH,
    MODEL_SVM_PATH,
    RANDOM_SEED,
    SAMPLE_TEXTS,
    TFIDF_MAX_FEATURES,
    TFIDF_NGRAM_RANGE,
    TFIDF_SUBLINEAR_TF,
    VECTORIZER_PATH,
)
from src.data_loader import bersihkan_teks, load_data, summarize_dataset

logger = logging.getLogger(__name__)


def _extract_top_features(
    vectorizer: TfidfVectorizer,
    model_nb: MultinomialNB,
    model_svm: SVC,
    classes: list[str],
    top_n: int = 20,
) -> dict:
    """Mengekstrak n-gram paling berpengaruh per kelas untuk Naive Bayes dan SVM Linear."""
    feature_names = np.array(vectorizer.get_feature_names_out())
    nb_features: dict[str, list[dict]] = {}
    svm_features: dict[str, list[dict]] = {}

    # Naive Bayes: gunakan log-odds relatif terhadap rata-rata kelas lain agar fitur khas kelas muncul
    log_probs = model_nb.feature_log_prob_
    n_classes = len(classes)
    for idx, cls_name in enumerate(classes):
        other_mask = np.arange(n_classes) != idx
        log_odds = log_probs[idx] - np.mean(log_probs[other_mask], axis=0)
        top_idx = np.argsort(log_odds)[::-1][:top_n]
        nb_features[cls_name] = [
            {
                "fitur": str(feature_names[i]),
                "skor": round(float(log_odds[i]), 4),
                "log_prob": round(float(log_probs[idx, i]), 4),
            }
            for i in top_idx
        ]

    # SVM Linear (OvO pada multi-kelas):
    # Di scikit-learn SVC, pasangan (i, j) untuk i < j memiliki bobot positif untuk kelas i
    # dan negatif untuk kelas j. Kita agregasikan kontribusi setiap kelas dari semua hyperplane OvO.
    coef_dense = model_svm.coef_.toarray()
    class_weights = np.zeros((n_classes, coef_dense.shape[1]), dtype=np.float64)
    pair_idx = 0
    for i in range(n_classes):
        for j in range(i + 1, n_classes):
            class_weights[i] += coef_dense[pair_idx]
            class_weights[j] -= coef_dense[pair_idx]
            pair_idx += 1

    for idx, cls_name in enumerate(classes):
        scores = class_weights[idx]
        top_idx = np.argsort(scores)[::-1][:top_n]
        svm_features[cls_name] = [
            {
                "fitur": str(feature_names[i]),
                "skor": round(float(scores[i]), 4),
            }
            for i in top_idx
        ]

    return {"naive_bayes": nb_features, "svm_linear": svm_features}


def _evaluate_predictions(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    classes: list[str],
    train_time: float,
    pred_time: float,
) -> dict:
    """Menghitung seluruh metrik klasifikasi standar."""
    rep = classification_report(
        y_true, y_pred, target_names=classes, output_dict=True, zero_division=0
    )
    per_class = {}
    for cls in classes:
        per_class[cls] = {
            "precision": round(float(rep[cls]["precision"]), 4),
            "recall": round(float(rep[cls]["recall"]), 4),
            "f1_score": round(float(rep[cls]["f1-score"]), 4),
            "support": int(rep[cls]["support"]),
        }

    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision_macro": round(float(precision_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "recall_macro": round(float(recall_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "f1_macro": round(float(f1_score(y_true, y_pred, average="macro", zero_division=0)), 4),
        "f1_weighted": round(float(f1_score(y_true, y_pred, average="weighted", zero_division=0)), 4),
        "train_time_sec": round(float(train_time), 4),
        "pred_time_sec": round(float(pred_time), 4),
        "confusion_matrix": confusion_matrix(y_true, y_pred).tolist(),
        "per_class": per_class,
        "macro_avg": {
            "precision": round(float(rep["macro avg"]["precision"]), 4),
            "recall": round(float(rep["macro avg"]["recall"]), 4),
            "f1_score": round(float(rep["macro avg"]["f1-score"]), 4),
            "support": int(rep["macro avg"]["support"]),
        },
        "weighted_avg": {
            "precision": round(float(rep["weighted avg"]["precision"]), 4),
            "recall": round(float(rep["weighted avg"]["recall"]), 4),
            "f1_score": round(float(rep["weighted avg"]["f1-score"]), 4),
            "support": int(rep["weighted avg"]["support"]),
        },
    }


def train_all(
    df: pd.DataFrame | None = None,
    artifacts_dir: Path | None = None,
    progress_callback: Callable[[float, str], None] | None = None,
) -> dict:
    """Melatih ulang Naive Bayes & SVM Linear, menghitung CV, 3 skenario split, dan Group Split."""
    def _report(pct: float, msg: str) -> None:
        logger.info("[%.0f%%] %s", pct * 100, msg)
        if progress_callback is not None:
            progress_callback(pct, msg)

    out_dir = Path(artifacts_dir) if artifacts_dir else ARTIFACTS_DIR
    out_dir.mkdir(parents=True, exist_ok=True)

    _report(0.05, "Memuat dan membersihkan dataset...")
    if df is None:
        df = load_data()

    le = LabelEncoder()
    y = le.fit_transform(df["label"])
    classes = [str(c) for c in le.classes_]
    X = df["teks_bersih"]

    # 1. Split utama 80:20 (reproduksi persis notebook)
    _report(0.15, "Membuat split stratifikasi 80:20 dan vektorisasi TF-IDF...")
    X_train, X_test, y_train, y_test, idx_train, idx_test = train_test_split(
        X, y, df.index.to_numpy(), test_size=0.2, random_state=RANDOM_SEED, stratify=y
    )

    vectorizer = TfidfVectorizer(
        max_features=TFIDF_MAX_FEATURES,
        ngram_range=TFIDF_NGRAM_RANGE,
        sublinear_tf=TFIDF_SUBLINEAR_TF,
    )
    X_train_tfidf = vectorizer.fit_transform(X_train)
    X_test_tfidf = vectorizer.transform(X_test)

    # 2. Latih Multinomial Naive Bayes
    _report(0.25, "Melatih model Naive Bayes (MultinomialNB)...")
    t0 = time.perf_counter()
    model_nb = MultinomialNB(alpha=1.0)
    model_nb.fit(X_train_tfidf, y_train)
    train_time_nb = time.perf_counter() - t0

    t0 = time.perf_counter()
    y_pred_nb = model_nb.predict(X_test_tfidf)
    pred_time_nb = time.perf_counter() - t0
    eval_nb = _evaluate_predictions(y_test, y_pred_nb, classes, train_time_nb, pred_time_nb)

    # 3. Latih SVM Linear
    _report(0.35, "Melatih model SVM (Linear Kernel)...")
    t0 = time.perf_counter()
    model_svm = SVC(kernel="linear", C=1.0, random_state=RANDOM_SEED)
    model_svm.fit(X_train_tfidf, y_train)
    train_time_svm = time.perf_counter() - t0

    t0 = time.perf_counter()
    y_pred_svm = model_svm.predict(X_test_tfidf)
    pred_time_svm = time.perf_counter() - t0
    eval_svm = _evaluate_predictions(y_test, y_pred_svm, classes, train_time_svm, pred_time_svm)

    # 4. 5-Fold Stratified Cross-Validation (persis notebook)
    _report(0.50, "Menjalankan 5-Fold Stratified Cross-Validation...")
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_SEED)
    pipe_nb = Pipeline([
        ("tfidf", TfidfVectorizer(max_features=TFIDF_MAX_FEATURES, ngram_range=TFIDF_NGRAM_RANGE, sublinear_tf=TFIDF_SUBLINEAR_TF)),
        ("clf", MultinomialNB(alpha=1.0)),
    ])
    pipe_svm = Pipeline([
        ("tfidf", TfidfVectorizer(max_features=TFIDF_MAX_FEATURES, ngram_range=TFIDF_NGRAM_RANGE, sublinear_tf=TFIDF_SUBLINEAR_TF)),
        ("clf", SVC(kernel="linear", C=1.0, random_state=RANDOM_SEED)),
    ])

    cv_acc_nb = cross_val_score(pipe_nb, X, y, cv=skf, scoring="accuracy")
    cv_f1_nb = cross_val_score(pipe_nb, X, y, cv=skf, scoring="f1_macro")
    cv_acc_svm = cross_val_score(pipe_svm, X, y, cv=skf, scoring="accuracy")
    cv_f1_svm = cross_val_score(pipe_svm, X, y, cv=skf, scoring="f1_macro")

    cv_results = {
        "n_splits": 5,
        "naive_bayes": {
            "accuracy_folds": [round(float(v), 4) for v in cv_acc_nb],
            "accuracy_mean": round(float(cv_acc_nb.mean()), 4),
            "accuracy_std": round(float(cv_acc_nb.std()), 4),
            "f1_macro_folds": [round(float(v), 4) for v in cv_f1_nb],
            "f1_macro_mean": round(float(cv_f1_nb.mean()), 4),
            "f1_macro_std": round(float(cv_f1_nb.std()), 4),
        },
        "svm_linear": {
            "accuracy_folds": [round(float(v), 4) for v in cv_acc_svm],
            "accuracy_mean": round(float(cv_acc_svm.mean()), 4),
            "accuracy_std": round(float(cv_acc_svm.std()), 4),
            "f1_macro_folds": [round(float(v), 4) for v in cv_f1_svm],
            "f1_macro_mean": round(float(cv_f1_svm.mean()), 4),
            "f1_macro_std": round(float(cv_f1_svm.std()), 4),
        },
    }

    # 5. Skenario Split 80:20, 70:30, 60:40 (perbaikan dari bug duplikat 80:20 di notebook)
    _report(0.68, "Mengevaluasi skenario split 80:20, 70:30, dan 60:40...")
    split_scenarios = []
    for test_sz, nama_split in [(0.2, "80:20"), (0.3, "70:30"), (0.4, "60:40")]:
        X_tr, X_te, y_tr, y_te = train_test_split(
            X, y, test_size=test_sz, random_state=RANDOM_SEED, stratify=y
        )
        vec = TfidfVectorizer(
            max_features=TFIDF_MAX_FEATURES,
            ngram_range=TFIDF_NGRAM_RANGE,
            sublinear_tf=TFIDF_SUBLINEAR_TF,
        )
        X_tr_v = vec.fit_transform(X_tr)
        X_te_v = vec.transform(X_te)

        for nama_model, clf in [
            ("Naive Bayes", MultinomialNB(alpha=1.0)),
            ("SVM Linear", SVC(kernel="linear", C=1.0, random_state=RANDOM_SEED)),
        ]:
            t0 = time.perf_counter()
            clf.fit(X_tr_v, y_tr)
            t_train = time.perf_counter() - t0
            yp = clf.predict(X_te_v)
            split_scenarios.append({
                "split": nama_split,
                "train_size": int(len(X_tr)),
                "test_size": int(len(X_te)),
                "algoritma": nama_model,
                "accuracy": round(float(accuracy_score(y_te, yp)), 4),
                "precision_macro": round(float(precision_score(y_te, yp, average="macro", zero_division=0)), 4),
                "recall_macro": round(float(recall_score(y_te, yp, average="macro", zero_division=0)), 4),
                "f1_macro": round(float(f1_score(y_te, yp, average="macro", zero_division=0)), 4),
                "f1_weighted": round(float(f1_score(y_te, yp, average="weighted", zero_division=0)), 4),
                "train_time_sec": round(float(t_train), 4),
            })

    # Group Split per artikel (link) untuk mendeteksi potensi data leakage antar potongan artikel.
    _report(0.80, "Menjalankan evaluasi Group Split per artikel (anti-kebocoran)...")
    groups = df["link"].fillna(df["judul"]).astype(str).to_numpy()
    gss = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=RANDOM_SEED)
    g_train_idx, g_test_idx = next(gss.split(X, y, groups=groups))

    vec_g = TfidfVectorizer(
        max_features=TFIDF_MAX_FEATURES,
        ngram_range=TFIDF_NGRAM_RANGE,
        sublinear_tf=TFIDF_SUBLINEAR_TF,
    )
    X_g_tr = vec_g.fit_transform(X.iloc[g_train_idx])
    X_g_te = vec_g.transform(X.iloc[g_test_idx])
    y_g_tr = y[g_train_idx]
    y_g_te = y[g_test_idx]

    group_eval = {}
    for key_name, clf in [
        ("naive_bayes", MultinomialNB(alpha=1.0)),
        ("svm_linear", SVC(kernel="linear", C=1.0, random_state=RANDOM_SEED)),
    ]:
        t0 = time.perf_counter()
        clf.fit(X_g_tr, y_g_tr)
        t_tr = time.perf_counter() - t0
        t0 = time.perf_counter()
        yp_g = clf.predict(X_g_te)
        t_pr = time.perf_counter() - t0
        group_eval[key_name] = _evaluate_predictions(y_g_te, yp_g, classes, t_tr, t_pr)

    # 5-Fold StratifiedGroupKFold
    sgkf = StratifiedGroupKFold(n_splits=5)
    gcv_acc_nb = cross_val_score(pipe_nb, X, y, cv=sgkf, groups=groups, scoring="accuracy")
    gcv_f1_nb = cross_val_score(pipe_nb, X, y, cv=sgkf, groups=groups, scoring="f1_macro")
    gcv_acc_svm = cross_val_score(pipe_svm, X, y, cv=sgkf, groups=groups, scoring="accuracy")
    gcv_f1_svm = cross_val_score(pipe_svm, X, y, cv=sgkf, groups=groups, scoring="f1_macro")

    group_split_results = {
        "train_rows": int(len(g_train_idx)),
        "test_rows": int(len(g_test_idx)),
        "train_articles": int(pd.Series(groups[g_train_idx]).nunique()),
        "test_articles": int(pd.Series(groups[g_test_idx]).nunique()),
        "holdout": group_eval,
        "cv_5fold": {
            "naive_bayes": {
                "accuracy_mean": round(float(gcv_acc_nb.mean()), 4),
                "accuracy_std": round(float(gcv_acc_nb.std()), 4),
                "f1_macro_mean": round(float(gcv_f1_nb.mean()), 4),
                "f1_macro_std": round(float(gcv_f1_nb.std()), 4),
                "f1_macro_folds": [round(float(v), 4) for v in gcv_f1_nb],
            },
            "svm_linear": {
                "accuracy_mean": round(float(gcv_acc_svm.mean()), 4),
                "accuracy_std": round(float(gcv_acc_svm.std()), 4),
                "f1_macro_mean": round(float(gcv_f1_svm.mean()), 4),
                "f1_macro_std": round(float(gcv_f1_svm.std()), 4),
                "f1_macro_folds": [round(float(v), 4) for v in gcv_f1_svm],
            },
        },
    }

    # 7. Analisis kesalahan & fitur penting
    _report(0.90, "Mengekstrak fitur penting dan contoh kesalahan prediksi...")
    top_features = _extract_top_features(vectorizer, model_nb, model_svm, classes, top_n=20)

    pred_nb_labels = le.inverse_transform(y_pred_nb)
    pred_svm_labels = le.inverse_transform(y_pred_svm)
    actual_labels = le.inverse_transform(y_test)

    error_records = []
    for pos, orig_idx in enumerate(idx_test):
        act = str(actual_labels[pos])
        p_nb = str(pred_nb_labels[pos])
        p_svm = str(pred_svm_labels[pos])
        if act != p_nb or act != p_svm:
            row = df.iloc[orig_idx]
            error_records.append({
                "row_id": int(orig_idx),
                "judul": str(row["judul"]),
                "sumber": str(row["sumber"]),
                "link": str(row["link"]),
                "teks": str(row["teks"]),
                "aktual": act,
                "prediksi_nb": p_nb,
                "prediksi_svm": p_svm,
                "salah_nb": bool(act != p_nb),
                "salah_svm": bool(act != p_svm),
            })

    # 8. Prediksi 3 contoh teks notebook
    sample_preds = []
    for sample in SAMPLE_TEXTS:
        clean = bersihkan_teks(sample["teks"])
        vec_t = vectorizer.transform([clean])
        sample_preds.append({
            "nama": sample["nama"],
            "teks": sample["teks"],
            "prediksi_nb": str(le.inverse_transform(model_nb.predict(vec_t))[0]),
            "prediksi_svm": str(le.inverse_transform(model_svm.predict(vec_t))[0]),
        })

    # Ringkasan otomatis (model terbaik & kelas tersulit)
    best_model_key = (
        "svm_linear"
        if cv_results["svm_linear"]["f1_macro_mean"] >= cv_results["naive_bayes"]["f1_macro_mean"]
        else "naive_bayes"
    )
    best_model_name = "SVM Linear" if best_model_key == "svm_linear" else "Naive Bayes"
    best_per_class = eval_svm["per_class"] if best_model_key == "svm_linear" else eval_nb["per_class"]
    hardest_class = min(best_per_class.items(), key=lambda kv: kv[1]["f1_score"])[0]
    hardest_class_nb = min(eval_nb["per_class"].items(), key=lambda kv: kv[1]["recall"])[0]

    # Simpan artefak model
    _report(0.95, "Menyimpan model (.joblib) dan metrics.json...")
    joblib.dump(model_nb, out_dir / MODEL_NB_PATH.name)
    joblib.dump(model_svm, out_dir / MODEL_SVM_PATH.name)
    joblib.dump(vectorizer, out_dir / VECTORIZER_PATH.name)
    joblib.dump(le, out_dir / LABEL_ENCODER_PATH.name)

    metrics = {
        "metadata": {
            "app_version": APP_VERSION,
            "trained_at_utc": datetime.now(timezone.utc).isoformat(),
            "python_version": platform.python_version(),
            "sklearn_version": sklearn.__version__,
            "random_seed": RANDOM_SEED,
            "tfidf": {
                "max_features": TFIDF_MAX_FEATURES,
                "ngram_range": list(TFIDF_NGRAM_RANGE),
                "sublinear_tf": TFIDF_SUBLINEAR_TF,
                "vocab_size": int(len(vectorizer.vocabulary_)),
            },
            "split_80_20": {
                "train_rows": int(len(X_train)),
                "test_rows": int(len(X_test)),
            },
        },
        "classes": classes,
        "label_mapping": {str(cls): int(code) for cls, code in zip(le.classes_, le.transform(le.classes_))},
        "dataset_summary": summarize_dataset(df),
        "models": {
            "naive_bayes": {
                "name": "Naive Bayes (MultinomialNB)",
                "short_name": "Naive Bayes",
                "params": {"alpha": 1.0},
                "metrics_80_20": eval_nb,
            },
            "svm_linear": {
                "name": "SVM (Linear Kernel)",
                "short_name": "SVM Linear",
                "params": {"kernel": "linear", "C": 1.0, "random_state": RANDOM_SEED},
                "metrics_80_20": eval_svm,
            },
        },
        "cross_validation": cv_results,
        "split_scenarios": split_scenarios,
        "group_split": group_split_results,
        "summary": {
            "best_model_key": best_model_key,
            "best_model_name": best_model_name,
            "f1_macro_diff": round(
                abs(eval_svm["f1_macro"] - eval_nb["f1_macro"]), 4
            ),
            "cv_f1_macro_diff": round(
                abs(cv_results["svm_linear"]["f1_macro_mean"] - cv_results["naive_bayes"]["f1_macro_mean"]), 4
            ),
            "hardest_class_best_model": hardest_class,
            "lowest_recall_class_nb": hardest_class_nb,
            "total_errors_svm": int(sum(1 for r in error_records if r["salah_svm"])),
            "total_errors_nb": int(sum(1 for r in error_records if r["salah_nb"])),
            "total_test_rows": int(len(y_test)),
        },
        "top_features": top_features,
        "error_analysis": error_records,
        "sample_predictions": sample_preds,
    }

    metrics_file = out_dir / METRICS_PATH.name
    with open(metrics_file, "w", encoding="utf-8") as f:
        json.dump(metrics, f, ensure_ascii=False, indent=2)

    _report(1.0, "Pelatihan dan penyimpanan artefak selesai!")
    return metrics


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
    res = train_all()
    nb_m = res["models"]["naive_bayes"]["metrics_80_20"]
    svm_m = res["models"]["svm_linear"]["metrics_80_20"]
    print(f"Naive Bayes 80:20 -> Acc: {nb_m['accuracy']:.4f}, F1-Macro: {nb_m['f1_macro']:.4f}")
    print(f"SVM Linear  80:20 -> Acc: {svm_m['accuracy']:.4f}, F1-Macro: {svm_m['f1_macro']:.4f}")
    print(f"Best model (5-Fold CV): {res['summary']['best_model_name']}")
