"""Unit test untuk fungsi pembersihan teks dan pemuatan dataset."""
from src.data_loader import bersihkan_teks, extract_domain, load_data


def test_bersihkan_teks_basic():
    raw = "Halo Dunia! Kunjungi https://www.who.int/stunting & www.unicef.org — Skor: 99,5%."
    clean = bersihkan_teks(raw)
    assert "http" not in clean
    assert "www" not in clean
    assert clean == "halo dunia kunjungi skor 99 5"


def test_extract_domain():
    assert extract_domain("https://www.unicef.org/indonesia/test") == "unicef.org"
    assert extract_domain("https://www.who.int/news-room/fact-sheets") == "who.int"
    assert extract_domain("https://keslan.kemkes.go.id/artikel/123") == "keslan.kemkes.go.id"


def test_load_data_integrity():
    df = load_data()
    assert len(df) == 5290
    assert {"judul", "link", "teks", "label", "teks_bersih", "sumber", "panjang_teks"}.issubset(df.columns)
    assert df["teks"].isna().sum() == 0
    assert df["label"].isna().sum() == 0
    assert df["teks"].duplicated().sum() == 0
    assert set(df["label"].unique()) == {"beresiko stunting", "sehat", "stunting"}
    assert df["label"].value_counts()["beresiko stunting"] == 2454
    assert df["label"].value_counts()["sehat"] == 2108
    assert df["label"].value_counts()["stunting"] == 728
