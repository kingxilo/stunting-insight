"""Konfigurasi global, path, palet warna WCAG AA, dan konstanta Stunting Insight."""
from __future__ import annotations

from pathlib import Path

APP_NAME = "Stunting Insight"
APP_VERSION = "2.1.0"
APP_TAGLINE = "Perbandingan Naive Bayes dan SVM untuk Klasifikasi Status Stunting"
PROJECT_FULL_TITLE = (
    "Perbandingan Kinerja Algoritma Naive Bayes dan SVM untuk Klasifikasi Status Stunting "
    "pada Anak Berdasarkan Data Pertumbuhan"
)

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
ARTIFACTS_DIR = BASE_DIR / "artifacts"
ASSETS_DIR = BASE_DIR / "assets"
IMAGES_DIR = ASSETS_DIR / "images"
NOTEBOOK_DIR = BASE_DIR / "notebook"
LOGO_PATH = ASSETS_DIR / "logo_stunting_insight.svg"

DEFAULT_DATASET_PATH = DATA_DIR / "dataset_stunting_multi_sumber_labeled.csv"
FALLBACK_DATASET_PATH = BASE_DIR / "dataset_stunting_multi_sumber_labeled.csv"

METRICS_PATH = ARTIFACTS_DIR / "metrics.json"
MODEL_NB_PATH = ARTIFACTS_DIR / "model_naive_bayes_stunting.joblib"
MODEL_SVM_PATH = ARTIFACTS_DIR / "model_svm_linear_stunting.joblib"
VECTORIZER_PATH = ARTIFACTS_DIR / "tfidf_vectorizer_stunting.joblib"
LABEL_ENCODER_PATH = ARTIFACTS_DIR / "label_encoder_stunting.joblib"

RANDOM_SEED = 42
TFIDF_MAX_FEATURES = 10000
TFIDF_NGRAM_RANGE = (1, 2)
TFIDF_SUBLINEAR_TF = True

# Palet terverifikasi WCAG AA: 2 hijau inti + 1 aksen cerah di atas netral terang.
COLORS = {
    "bg_outer": "#E9ECEA",
    "bg_content": "#F4F6F5",
    "card": "#FFFFFF",
    "border": "#D5DDD8",
    "border_strong": "#85948B",
    "green_primary": "#1F6B3B",
    "green_dark": "#0F3D22",
    "green_accent": "#2E9E5B",
    "green_light": "#E6F5EC",
    "green_soft": "#F1F7F3",
    "text_primary": "#111827",
    "text_secondary": "#4B5563",
    "text_muted": "#525E57",
}

# Warna grafik (bar/segment) konsisten per kelas.
LABEL_COLORS = {
    "sehat": "#2E9E5B",
    "beresiko stunting": "#D97706",
    "stunting": "#DC2626",
}

# Warna teks chip status (terverifikasi >= 6.3:1 terhadap latar chip masing-masing).
LABEL_TEXT_COLORS = {
    "sehat": "#14532D",
    "beresiko stunting": "#92400E",
    "stunting": "#991B1B",
}

LABEL_BG_COLORS = {
    "sehat": "#E6F5EC",
    "beresiko stunting": "#FEF3C7",
    "stunting": "#FEE2E2",
}

LABEL_DISPLAY = {
    "sehat": "Sehat",
    "beresiko stunting": "Beresiko Stunting",
    "stunting": "Stunting",
}

LABEL_ORDER = ["beresiko stunting", "sehat", "stunting"]

MODEL_COLORS = {
    "Naive Bayes": "#6FCF97",
    "Naive Bayes (MultinomialNB)": "#6FCF97",
    "SVM Linear": "#14532D",
    "SVM (Linear Kernel)": "#14532D",
}

SAMPLE_TEXTS = [
    {
        "nama": "Contoh 1: Gagal Tumbuh Kronis",
        "judul": "Deteksi dini gagal tumbuh balita",
        "teks": "Anak balita mengalami gagal tumbuh kronis dengan tinggi badan sangat pendek di bawah standar TB/U.",
    },
    {
        "nama": "Contoh 2: Faktor Risiko Ibu Hamil",
        "judul": "Risiko anemia pada ibu hamil",
        "teks": "Ibu hamil mengalami anemia dan kurang energi kronis sehingga meningkatkan faktor risiko berat badan lahir rendah.",
    },
    {
        "nama": "Contoh 3: Gizi & Imunisasi Optimal",
        "judul": "Pencegahan melalui ASI dan MP-ASI",
        "teks": "Pemberian ASI eksklusif, MP-ASI bergizi seimbang, dan imunisasi lengkap membantu tumbuh kembang anak optimal.",
    },
]

NON_MEDICAL_DISCLAIMER = (
    "Catatan Metodologi & Non-Medis: Model pada aplikasi ini dilatih menggunakan 5.290 potongan teks "
    "artikel kesehatan terkait pertumbuhan dan gizi anak (UNICEF, WHO, Kemenkes RI) untuk klasifikasi kategori "
    "sehat, beresiko stunting, dan stunting, bukan untuk diagnosis antropometri klinis. "
    "Untuk pemeriksaan gizi anak, konsultasikan dengan posyandu, puskesmas, atau dokter anak."
)

HERO_OPEN_SOURCE_IMAGE = {
    "key": "hero_stunting_insight",
    "path": IMAGES_DIR / "hero_stunting_insight.jpg",
    "width": 1376,
    "height": 768,
    "judul": "Pemantauan Tinggi Badan & Gizi Anak",
    "deskripsi": "Pengukuran tinggi badan anak bersama tenaga kesehatan dan ibu sebagai upaya deteksi dini dan pencegahan stunting.",
    "alt": "Tenaga kesehatan anak mengukur tinggi badan balita Indonesia di papan ukur pertumbuhan bersama sang ibu dan sajian buah serta sayuran segar",
    "penulis": "Stunting Insight Editorial",
    "lisensi": "Bebas Royalti",
    "sumber_url": "",
}

OPEN_SOURCE_IMAGES = [
    {
        "key": "posyandu",
        "path": IMAGES_DIR / "posyandu_kanoman.jpg",
        "width": 960,
        "height": 638,
        "judul": "Pemantauan Pertumbuhan di Posyandu",
        "deskripsi": "Pengukuran rutin berat dan tinggi badan balita di layanan Posyandu menjadi deteksi dini risiko gagal tumbuh.",
        "alt": "Kegiatan pemantauan pertumbuhan anak dan layanan kesehatan di Posyandu Desa Kanoman, Indonesia",
        "penulis": "Kanoman123",
        "lisensi": "CC BY-SA 4.0",
        "sumber_url": "https://commons.wikimedia.org/wiki/File:Kegiatan_Posyandu_Desa_Kanoman.jpg",
    },
    {
        "key": "pemeriksaan",
        "path": IMAGES_DIR / "pemeriksaan_anak.jpg",
        "width": 960,
        "height": 686,
        "judul": "Pemeriksaan Kesehatan Anak Berkala",
        "deskripsi": "Evaluasi klinis oleh tenaga medis membantu mengidentifikasi infeksi berulang yang menghambat tumbuh kembang.",
        "alt": "Dokter anak memeriksa kondisi kesehatan seorang anak menggunakan stetoskop",
        "penulis": "Official U.S. Navy",
        "lisensi": "Public Domain",
        "sumber_url": "https://commons.wikimedia.org/wiki/File:A_Continuing_Promise_2015_physician_examines_a_child.jpg",
    },
    {
        "key": "gizi",
        "path": IMAGES_DIR / "gizi_seimbang.jpg",
        "width": 960,
        "height": 641,
        "judul": "Edukasi Pangan & Gizi Seimbang",
        "deskripsi": "Asupan mikronutrien, sayur, buah, dan protein hewani pada 1.000 Hari Pertama Kehidupan berperan utama mencegah stunting.",
        "alt": "Tenaga kesehatan menjelaskan pola makan bergizi seimbang bersama buah dan sayuran segar",
        "penulis": "Shixart1985",
        "lisensi": "CC BY 2.0",
        "sumber_url": "https://commons.wikimedia.org/wiki/File:Healthcare_professional_sharing_healthy_lifestyle_tips_while_holding_a_glass_of_water_next_to_fresh_fruits_and_vegetables.jpg",
    },
]
