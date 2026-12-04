# Stunting Insight: Aplikasi Klasifikasi Stunting & Asisten AI

Website interaktif modern berbasis **React 19 + TypeScript + Tailwind CSS v4 + Framer Motion + Recharts** yang terhubung ke backend **FastAPI (Python)** untuk eksplorasi dataset artikel stunting multi-sumber (UNICEF, WHO, Kemenkes RI), perbandingan kinerja **Naive Bayes (MultinomialNB)** vs **SVM (Linear Kernel)**, prediksi teks tunggal dan batch CSV, ekspor paket jurnal (CSV + PNG 300 DPI), serta **Asisten AI** streaming SSE yang dapat dihubungkan langsung ke **Google Gemini API**.

---

## Arsitektur & Fitur Utama

Aplikasi menyediakan **7 halaman utama** dengan navigasi responsif (fixed full-width navbar di Beranda, collapsible sidebar + sticky topbar di halaman analisis, serta tombol **Tanya Chatbot AI** mengambang di setiap halaman):

- **Beranda (`/`):** Fixed navbar penuh yang tetap diam di atas saat halaman digulir, headline proyek akhir, **Uji Klasifikasi Teks Langsung** (Naive Bayes vs SVM secara real-time), 3 foto open-source Wikimedia Commons dengan atribusi lisensi jelas, pita statistik count-up, ringkasan modul, alur pipeline 4 tahap, dan pernyataan non-medis.
- **Dashboard (`/dashboard`):** 4 kartu KPI utama (kartu fokus hijau zamrud gelap), grafik distribusi berpola garis (*hatched* SVG) dengan toggle Label/Sumber, ringkasan Model Terbaik (5-Fold CV), daftar 5 artikel terbanyak, perbandingan performa Naive Bayes vs SVM Linear, gauge proporsi kelas stunting, dan panel gelap Waktu Latih.
- **Eksplorasi Data (`/eksplorasi`):** Filter dinamis tanpa reload penuh (label, domain sumber, panjang karakter, kata kunci), 4 grafik interaktif, statistik panjang teks per kelas, heatmap sumber x label, Top N-Gram per kelas, dan unduh CSV terfilter.
- **Perbandingan Model (`/model`):** Tabel metrik utama ber-highlight, Confusion Matrix berdampingan (Jumlah / Persen), Classification Report per kelas, spring tabs untuk **5-Fold Stratified CV**, skenario split **80:20 / 70:30 / 60:40**, dan evaluasi **Group Split per artikel** (anti-kebocoran), Analisis Kesalahan, 15 Fitur N-Gram terpenting, serta **Ekspor Paket Jurnal (ZIP: CSV + PNG 300 DPI)**.
- **Prediksi Teks (`/prediksi`):** Prediksi teks tunggal (3 contoh notebook, probabilitas Naive Bayes vs skor relatif SVM) dan Prediksi Batch CSV (maksimal 5 MB / 5.000 baris) lengkap dengan template dan unduh CSV hasil.
- **Penjelajah Dataset (`/dataset`):** Pencarian global dari topbar maupun pencarian lokal ter-debounce, filter label & sumber, pagination, panel detail baris dengan prediksi langsung NB & SVM, serta potongan lain dari artikel yang sama.
- **Asisten AI (`/asisten`) & Floating Chatbot:** Streaming jawaban real-time via Server-Sent Events (SSE), modal **Koneksi Gemini** (input API key aman, pilihan model `gemini-3.5-flash-lite` / `gemini-3.5-flash` / `gemini-3.1-flash-lite` / kustom, tombol **Tes Koneksi**, opsi simpan ke `.env` lokal yang ter-gitignore), RAG top-5, function calling (`klasifikasi_teks`, `cari_artikel`, `ringkas_statistik`), perintah cepat (`/statistik model`, `/klasifikasi <teks>`, `/cari <kueri>`), serta **Mode Offline Lokal** otomatis tanpa API key.

---

## Cara Instalasi & Menjalankan

### 1. Buat Virtual Environment & Instal Dependensi Python

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Latih Model & Bangun Artefak (opsional bila `artifacts/` sudah tersedia)

```bash
python -m src.train
```

### 3. Build Frontend React (opsional bila `frontend/dist/` sudah tersedia)

```bash
cd frontend
npm install
npm run build
cd ..
```

### 4. Jalankan Server Aplikasi (Satu URL: Backend API + SPA Modern)

```bash
uvicorn backend.api:app --host 0.0.0.0 --port 8000
```

Buka **`http://localhost:8000`** di browser.

*(Opsional untuk pengembangan UI dengan Hot Module Replacement: jalankan `uvicorn backend.api:app --port 8000` di terminal 1 dan `cd frontend && npm run dev` di terminal 2 lalu buka `http://localhost:5173`.)*

### 5. Jalankan Pengujian Otomatis (`pytest`)

```bash
pytest -v
```

---

## Menghubungkan Gemini API Key

Anda dapat menghubungkan Gemini API dengan dua cara:

1. **Langsung dari antarmuka web (disarankan):** Klik tombol **Hubungkan Gemini** di topbar atau **Koneksi Gemini** di halaman **Asisten AI**. Tempelkan API key dari Google AI Studio, pilih model, klik **Tes Koneksi**, lalu klik **Aktifkan** (atau centang **Simpan juga ke file .env lokal** untuk penyimpanan lokal yang diabaikan Git).
2. **Manual melalui `.env`:** Salin `.env.example` menjadi `.env` di root proyek:
   ```env
   LLM_PROVIDER=gemini
   LLM_MODEL=gemini-3.5-flash-lite
   GEMINI_API_KEY=isi_api_key_anda
   ANTHROPIC_API_KEY=
   ```

Tanpa API key, chatbot tetap berjalan penuh di **Mode Offline Lokal** menggunakan `metrics.json`, model lokal, dan indeks RAG.

---

## Catatan Non-Medis & Asumsi

- Dataset berisi 5.290 potongan artikel kesehatan publik dari UNICEF, WHO, dan Kemenkes RI. Model mengklasifikasikan teks berdasarkan pola kata dan bukan alat diagnosis medis.
- Reproduksi split 80:20 (`random_state=42`) diverifikasi oleh `tests/test_metrics_match.py` dengan toleransi <= 0,0001 terhadap output notebook referensi.
