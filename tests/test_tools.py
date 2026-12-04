"""Unit test untuk tools chatbot, RAG, prediksi, ekspor ZIP, dan mode offline."""
import io
import zipfile

import pandas as pd

from src.data_loader import load_data
from src.llm.client import (
    get_provider_status,
    save_gemini_config_to_env,
    stream_chat,
    test_gemini_connection as check_gemini_connection,
)
from src.llm.tools import cari_artikel, klasifikasi_teks, ringkas_statistik
from src.models import build_journal_zip, load_metrics, load_model_bundle, predict_batch, predict_text
from src.rag import StuntingRAGIndex


def test_predict_text_and_batch():
    bundle = load_model_bundle()
    res = predict_text("Pemberian ASI eksklusif dan imunisasi lengkap membantu tumbuh kembang anak optimal.", bundle=bundle)
    assert res["nb"]["label"] in {"sehat", "beresiko stunting", "stunting"}
    assert res["svm"]["label"] in {"sehat", "beresiko stunting", "stunting"}
    assert "bukan probabilitas terkalibrasi" in res["svm"]["score_type"].lower()
    assert abs(sum(res["nb"]["scores"].values()) - 1.0) < 0.01
    assert abs(sum(res["svm"]["scores"].values()) - 1.0) < 0.01

    df_in = pd.DataFrame({
        "judul": ["Test 1", "Test 2"],
        "teks": [
            "Anak balita mengalami gagal tumbuh kronis dengan tinggi badan sangat pendek.",
            "ASI eksklusif dan MP-ASI bergizi seimbang mendukung tumbuh kembang sehat.",
        ],
    })
    df_out = predict_batch(df_in, bundle=bundle)
    assert len(df_out) == 2
    assert {"prediksi_nb", "prediksi_svm", "sepakat"}.issubset(df_out.columns)


def test_tools_and_offline_chatbot():
    df = load_data()
    metrics = load_metrics()
    bundle = load_model_bundle()
    rag = StuntingRAGIndex(df)

    # Tool: ringkas_statistik
    stat = ringkas_statistik("model", metrics=metrics)
    assert stat["svm_linear_80_20"]["accuracy"] == metrics["models"]["svm_linear"]["metrics_80_20"]["accuracy"]

    # Tool: cari_artikel
    hits = cari_artikel("stunting", rag_index=rag, label="stunting", sumber="who", k=3)
    assert len(hits) > 0
    assert all("who" in h["sumber"] and h["label"] == "stunting" for h in hits)

    # Tool: klasifikasi_teks
    cls = klasifikasi_teks("Anak balita mengalami gagal tumbuh kronis.", bundle=bundle)
    assert "naive_bayes" in cls and "svm_linear" in cls

    # Chatbot mode offline tanpa API key: 4 skenario penerimaan PRD Bagian 6
    gen1, _ = stream_chat(
        [{"role": "user", "content": "Berapa akurasi SVM?"}],
        rag_index=rag,
        metrics=metrics,
        bundle=bundle,
        override_provider="offline",
    )
    txt1 = "".join(gen1)
    assert f"{metrics['models']['svm_linear']['metrics_80_20']['accuracy']:.4f}" in txt1

    gen2, _ = stream_chat(
        [{"role": "user", "content": "Klasifikasikan teks ini: ASI eksklusif membantu tumbuh kembang anak optimal"}],
        rag_index=rag,
        metrics=metrics,
        bundle=bundle,
        override_provider="offline",
    )
    txt2 = "".join(gen2)
    assert "Naive Bayes" in txt2 and "SVM Linear" in txt2

    gen3, meta3 = stream_chat(
        [{"role": "user", "content": "Cari artikel WHO berlabel stunting"}],
        rag_index=rag,
        metrics=metrics,
        bundle=bundle,
        override_provider="offline",
    )
    txt3 = "".join(gen3)
    assert "who.int" in txt3 and len(meta3["sources"]) > 0


def test_build_journal_zip():
    df = load_data()
    metrics = load_metrics()
    zbytes = build_journal_zip(df, metrics)
    with zipfile.ZipFile(io.BytesIO(zbytes), "r") as zf:
        names = set(zf.namelist())
        assert "hasil_jurnal/tabel_01_perbandingan_nb_svm.csv" in names
        assert "hasil_jurnal/02_confusion_matrix_nb_svm.png" in names
        assert "hasil_jurnal/04_standard_vs_group_split.png" in names


def test_gemini_runtime_key_and_env_helper(tmp_path):
    status = get_provider_status(
        override_provider="gemini",
        override_model="gemini-2.5-pro",
        runtime_gemini_key="dummy-session-key",
    )
    assert status["active_provider"] == "gemini"
    assert status["model_name"] == "gemini-2.5-pro"
    assert status["has_gemini_key"] is True
    assert status["gemini_key_source"] == "sesi"

    ok, msg = check_gemini_connection("", "gemini-2.5-flash")
    assert ok is False
    assert "kosong" in msg.lower()

    env_file = tmp_path / ".env"
    env_file.write_text("OTHER_VAR=keep_me\n", encoding="utf-8")
    save_gemini_config_to_env("dummy-key", "gemini-2.5-flash", provider="gemini", env_path=env_file)
    content = env_file.read_text(encoding="utf-8")
    assert "OTHER_VAR=keep_me" in content
    assert "GEMINI_API_KEY=dummy-key" in content
    assert "LLM_MODEL=gemini-2.5-flash" in content

