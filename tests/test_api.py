"""Pengujian otomatis seluruh endpoint FastAPI Stunting Insight."""
import io
import json
import zipfile

from fastapi.testclient import TestClient

from backend.api import app

client = TestClient(app)


def test_health_and_overview():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["artifacts_ready"] is True

    ov = client.get("/api/overview")
    assert ov.status_code == 200
    body = ov.json()
    assert body["dataset_summary"]["total_rows"] == 5290
    assert abs(body["models"]["svm_linear"]["metrics_80_20"]["accuracy"] - 0.8629) <= 0.0001
    assert len(body["images"]) == 3
    assert body["hero_image"] is not None
    assert body["hero_image"]["url"].startswith("/assets/images/")


def test_explore_filters_wordcloud_and_csv_export():
    ex = client.get("/api/explore", params={"labels": ["stunting"], "top_n": 10, "ngram_mode": "bigram"})
    assert ex.status_code == 200
    body = ex.json()
    assert body["total_filtered"] == 728
    assert len(body["ngrams_by_label"]["stunting"]) > 0

    # Edge case: kombinasi filter tanpa hasil mengembalikan 0 baris secara bersih.
    empty = client.get("/api/explore", params={"q": "zzzxxyy_tidak_ada_di_korpus_999"})
    assert empty.status_code == 200
    assert empty.json()["total_filtered"] == 0
    assert empty.json()["top_articles"] == []

    # Wordcloud PNG untuk kelas valid dan untuk subset kosong.
    wc = client.get("/api/explore/wordcloud", params={"label": "stunting", "labels": ["stunting"]})
    assert wc.status_code == 200
    assert wc.headers["content-type"] == "image/png"
    assert wc.content.startswith(b"\x89PNG\r\n\x1a\n")

    wc_empty = client.get(
        "/api/explore/wordcloud",
        params={"label": "stunting", "q": "zzzxxyy_tidak_ada_di_korpus_999"},
    )
    assert wc_empty.status_code == 200
    assert wc_empty.headers["content-type"] == "image/png"

    # Ekspor CSV terfilter dengan UTF-8 BOM.
    csv_res = client.get("/api/explore/export-csv", params={"labels": ["sehat"]})
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    csv_text = csv_res.content.decode("utf-8-sig")
    assert csv_text.splitlines()[0] == "judul,sumber,label,panjang_teks,teks,link"
    assert len(csv_text.splitlines()) > 100


def test_dataset_endpoints():
    ds = client.get("/api/dataset", params={"q": "stunting", "page": 1, "page_size": 10})
    assert ds.status_code == 200
    assert len(ds.json()["rows"]) > 0

    first_id = ds.json()["rows"][0]["row_id"]
    det = client.get(f"/api/dataset/{first_id}")
    assert det.status_code == 200
    assert "prediction" in det.json()

    not_found = client.get("/api/dataset/999999")
    assert not_found.status_code == 404


def test_model_metrics_and_valid_zip_archive():
    m = client.get("/api/model")
    assert m.status_code == 200
    mdata = m.json()
    assert "svm_linear" in mdata["models"]
    assert "naive_bayes" in mdata["models"]
    assert "cross_validation" in mdata
    assert "group_split" in mdata
    assert "split_scenarios" in mdata and len(mdata["split_scenarios"]) >= 6
    assert "top_features" in mdata and "error_analysis" in mdata

    z = client.get("/api/model/export-zip")
    assert z.status_code == 200
    assert z.headers["content-type"] == "application/zip"
    assert len(z.content) > 10000
    with zipfile.ZipFile(io.BytesIO(z.content)) as zf:
        names = zf.namelist()
        assert len(names) >= 3
        assert zf.testzip() is None


def test_predict_valid_empty_and_zero_match_guard():
    pr = client.post(
        "/api/predict",
        json={
            "judul": "Pencegahan Stunting Anak",
            "teks": "Anak balita mengalami gagal tumbuh kronis di bawah standar TB/U.",
        },
    )
    assert pr.status_code == 200
    pdata = pr.json()
    assert "nb" in pdata and "svm" in pdata
    assert pdata["matched_tokens"] > 0

    # Input kosong / spasi harus ditolak.
    bad_empty = client.post("/api/predict", json={"teks": "   "})
    assert bad_empty.status_code == 400

    # Input acak tanpa kecocokan kosakata korpus mengembalikan matched_tokens == 0.
    nonsense = client.post("/api/predict", json={"teks": "zzzzqqqqxxxx12345"})
    assert nonsense.status_code == 200
    assert nonsense.json()["matched_tokens"] == 0


def test_chat_stream_commands_and_llm_config_locked():
    # Pengunjung publik tidak boleh bisa melihat status internal atau mengubah API key server.
    assert client.get("/api/llm/status").status_code == 404
    assert client.post("/api/llm/config", json={"provider": "offline"}).status_code in (404, 405)

    # Pesan kosong ditolak.
    empty_chat = client.post("/api/chat/stream", json={"messages": []})
    assert empty_chat.status_code == 400

    # Uji perintah /statistik model.
    ch_stat = client.post(
        "/api/chat/stream",
        json={"messages": [{"role": "user", "content": "/statistik model"}]},
    )
    assert ch_stat.status_code == 200
    assert "0.8629" in ch_stat.text

    # Pastikan frame `done` hanya mengekspos field publik `sources` (tanpa bocoran key/status internal).
    done_frames = [
        json.loads(line.split("data:", 1)[1].strip())
        for line in ch_stat.text.splitlines()
        if line.startswith("data:") and '"type": "done"' in line
    ]
    assert len(done_frames) == 1
    assert set(done_frames[0]["meta"].keys()) == {"sources"}

    # Uji perintah /cari dan /klasifikasi.
    ch_cari = client.post(
        "/api/chat/stream",
        json={"messages": [{"role": "user", "content": "/cari asi eksklusif who"}]},
    )
    assert ch_cari.status_code == 200
    assert '"type": "done"' in ch_cari.text

    ch_cls = client.post(
        "/api/chat/stream",
        json={"messages": [{"role": "user", "content": "/klasifikasi Balita sehat rutin posyandu dan gizi seimbang."}]},
    )
    assert ch_cls.status_code == 200
    assert "SVM" in ch_cls.text and "Naive Bayes" in ch_cls.text


def test_spa_routes_and_unknown_api_404():
    for route in ["/", "/dashboard", "/eksplorasi", "/model", "/prediksi", "/asisten"]:
        res = client.get(route)
        assert res.status_code == 200
        assert "<!doctype html>" in res.text.lower()

    unknown_api = client.get("/api/endpoint-tidak-ada")
    assert unknown_api.status_code == 404
