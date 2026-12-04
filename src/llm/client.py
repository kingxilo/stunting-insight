"""Klien LLM multi-provider (Gemini, Anthropic, Offline) dengan tes koneksi dan manajemen sesi aman."""
from __future__ import annotations

import json
import logging
import os
import re
import time
from pathlib import Path
from typing import Any, Generator

from dotenv import load_dotenv

from src.config import BASE_DIR, NON_MEDICAL_DISCLAIMER
from src.llm.prompts import SYSTEM_PROMPT, build_metrics_context, build_rag_context
from src.llm.tools import cari_artikel, execute_tool, klasifikasi_teks, ringkas_statistik
from src.rag import StuntingRAGIndex

logger = logging.getLogger(__name__)
ENV_PATH = BASE_DIR / ".env"
load_dotenv(ENV_PATH, override=False)

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
GEMINI_MODEL_CHOICES = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
    "gemini-2.5-flash",
    "gemini-2.5-pro",
]
DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-4-20250514"
REQUEST_TIMEOUT_SEC = 30
MAX_INPUT_CHARS = 2000


def _read_secret_or_env(key: str) -> str:
    """Membaca variabel dari os.environ lalu fallback ke st.secrets bila tersedia."""
    val = os.getenv(key, "").strip()
    if val:
        return val
    try:
        import streamlit as st

        if key in st.secrets:
            return str(st.secrets[key]).strip()
    except Exception:
        pass
    return ""


def _resolve_gemini_key(runtime_gemini_key: str | None = None) -> tuple[str, str]:
    """Mengembalikan (key, sumber) dengan prioritas: sesi UI, .env, lalu st.secrets."""
    if runtime_gemini_key and runtime_gemini_key.strip():
        return runtime_gemini_key.strip(), "sesi"
    env_val = os.getenv("GEMINI_API_KEY", "").strip()
    if env_val:
        return env_val, ".env"
    secret_val = _read_secret_or_env("GEMINI_API_KEY")
    if secret_val:
        return secret_val, "st.secrets"
    return "", "tidak ada"


def save_gemini_config_to_env(
    api_key: str,
    model_name: str = DEFAULT_GEMINI_MODEL,
    provider: str = "gemini",
    env_path: Path | None = None,
) -> Path:
    """Menyimpan konfigurasi Gemini ke file .env lokal (ter-gitignore) tanpa menimpa variabel lain."""
    target = env_path or ENV_PATH
    clean_key = (api_key or "").strip()
    clean_model = (model_name or DEFAULT_GEMINI_MODEL).strip()
    clean_prov = (provider or "gemini").strip().lower()

    existing_lines: list[str] = []
    if target.exists():
        existing_lines = target.read_text(encoding="utf-8").splitlines()

    updates = {
        "LLM_PROVIDER": clean_prov,
        "LLM_MODEL": clean_model,
        "GEMINI_API_KEY": clean_key,
    }
    seen: set[str] = set()
    new_lines: list[str] = []
    for line in existing_lines:
        stripped = line.strip()
        if stripped and not stripped.startswith("#") and "=" in stripped:
            k = stripped.split("=", 1)[0].strip()
            if k in updates:
                new_lines.append(f"{k}={updates[k]}")
                seen.add(k)
                continue
        new_lines.append(line)

    for k, v in updates.items():
        if k not in seen:
            new_lines.append(f"{k}={v}")

    target.write_text("\n".join(new_lines) + "\n", encoding="utf-8")

    # Perbarui environment proses aktif agar perubahan langsung terbaca.
    os.environ["LLM_PROVIDER"] = clean_prov
    os.environ["LLM_MODEL"] = clean_model
    if clean_key:
        os.environ["GEMINI_API_KEY"] = clean_key
    elif "GEMINI_API_KEY" in os.environ:
        del os.environ["GEMINI_API_KEY"]
    return target


def test_gemini_connection(api_key: str, model_name: str = DEFAULT_GEMINI_MODEL) -> tuple[bool, str]:
    """Menguji koneksi Gemini API dengan permintaan ringan dan mengembalikan status manusiawi."""
    clean_key = (api_key or "").strip()
    if not clean_key:
        return False, "API key Gemini kosong. Tempelkan API key terlebih dahulu."
    chosen_model = (model_name or DEFAULT_GEMINI_MODEL).strip()

    try:
        from google import genai
        from google.genai import types

        t0 = time.perf_counter()
        client = genai.Client(api_key=clean_key, http_options={"timeout": 15000})
        resp = client.models.generate_content(
            model=chosen_model,
            contents="Balas singkat dengan kata: OK",
            config=types.GenerateContentConfig(max_output_tokens=128, temperature=0.0),
        )
        latency = time.perf_counter() - t0
        if resp and (resp.text or "").strip():
            return True, f"Terhubung ke {chosen_model} dalam {latency:.2f} detik."
        return True, f"Koneksi ke {chosen_model} berhasil ({latency:.2f} detik)."
    except Exception as exc:
        msg = str(exc).lower()
        if "api_key" in msg or "api key" in msg or "401" in msg or "unauthenticated" in msg or "invalid" in msg:
            return False, "API key Gemini ditolak. Periksa kembali key dari Google AI Studio."
        if "429" in msg or "quota" in msg or "resource_exhausted" in msg:
            return False, "Kuota atau rate limit Gemini API tercapai. Coba lagi nanti atau ganti model."
        if "404" in msg or "not found" in msg or "no longer available" in msg:
            return False, f"Model '{chosen_model}' tidak tersedia pada akun Anda. Coba gunakan gemini-3.5-flash-lite."
        return False, f"Gagal terhubung ke Gemini ({type(exc).__name__}). Periksa koneksi internet Anda."


def get_provider_status(
    override_provider: str | None = None,
    override_model: str | None = None,
    runtime_gemini_key: str | None = None,
) -> dict[str, Any]:
    """Menentukan provider aktif tanpa pernah mengekspos isi API key."""
    env_provider = (override_provider or _read_secret_or_env("LLM_PROVIDER")).lower()
    gemini_key, gemini_source = _resolve_gemini_key(runtime_gemini_key)
    has_gemini = bool(gemini_key)
    has_anthropic = bool(_read_secret_or_env("ANTHROPIC_API_KEY"))
    custom_model = (override_model or _read_secret_or_env("LLM_MODEL")).strip()

    if env_provider == "offline":
        active = "offline"
    elif env_provider == "gemini":
        active = "gemini" if has_gemini else "offline"
    elif env_provider == "anthropic":
        active = "anthropic" if has_anthropic else "offline"
    else:
        if has_gemini:
            active = "gemini"
        elif has_anthropic:
            active = "anthropic"
        else:
            active = "offline"

    if active == "gemini":
        model_name = custom_model or DEFAULT_GEMINI_MODEL
    elif active == "anthropic":
        model_name = custom_model or DEFAULT_ANTHROPIC_MODEL
    else:
        model_name = "offline-rule-rag"

    return {
        "configured_provider": env_provider or "otomatis",
        "active_provider": active,
        "model_name": model_name,
        "has_gemini_key": has_gemini,
        "gemini_key_source": gemini_source,
        "has_anthropic_key": has_anthropic,
        "is_offline": active == "offline",
    }


def _stream_text_chunks(text: str, delay: float = 0.006) -> Generator[str, None, None]:
    """Mengalirkan teks per potongan kecil agar respons tampil bertahap."""
    words = text.split(" ")
    buf = []
    for i, w in enumerate(words):
        buf.append(w)
        if len(buf) >= 4 or i == len(words) - 1:
            yield " ".join(buf) + ("" if i == len(words) - 1 else " ")
            buf = []
            if delay > 0:
                time.sleep(delay)


def _handle_slash_command(
    user_text: str,
    rag_index: StuntingRAGIndex,
    metrics: dict,
    bundle: dict | None,
) -> tuple[str, list[dict]] | None:
    """Menangani perintah eksplisit /klasifikasi, /cari, dan /statistik."""
    stripped = user_text.strip()
    lower = stripped.lower()

    if lower.startswith("/klasifikasi"):
        payload = stripped[len("/klasifikasi"):].strip()
        if not payload:
            return (
                "Gunakan format `/klasifikasi <teks artikel>` untuk mengklasifikasikan teks dengan Naive Bayes dan SVM Linear.",
                [],
            )
        res = klasifikasi_teks(payload, bundle=bundle)
        nb = res["naive_bayes"]
        svm = res["svm_linear"]
        nb_str = ", ".join(f"**{k}**: {v*100:.1f}%" for k, v in nb["probabilitas"].items())
        svm_str = ", ".join(f"**{k}**: {v*100:.1f}%" for k, v in svm["skor_relatif"].items())
        sepakat_txt = (
            "Kedua model sepakat pada prediksi ini."
            if res["sepakat"]
            else "Catatan: kedua model berbeda pendapat, tinjau sebaran skor tiap kelas."
        )
        reply = (
            f"### Hasil Klasifikasi Teks\n\n"
            f"- **Naive Bayes (MultinomialNB):** `{nb['label']}`  \n"
            f"  Probabilitas posterior: {nb_str}\n"
            f"- **SVM Linear:** `{svm['label']}`  \n"
            f"  Skor relatif (bukan probabilitas terkalibrasi): {svm_str}\n\n"
            f"{sepakat_txt}\n\n"
            f"> *{NON_MEDICAL_DISCLAIMER}*"
        )
        return reply, []

    if lower.startswith("/cari"):
        query = stripped[len("/cari"):].strip()
        label = None
        sumber = None
        m_lbl = re.search(r"label:([^\s]+(?:\s+stunting)?)", query, flags=re.I)
        if m_lbl:
            label = m_lbl.group(1).strip()
            query = query.replace(m_lbl.group(0), "").strip()
        m_src = re.search(r"sumber:([^\s]+)", query, flags=re.I)
        if m_src:
            sumber = m_src.group(1).strip()
            query = query.replace(m_src.group(0), "").strip()
        hits = cari_artikel(query or "stunting", rag_index=rag_index, label=label, sumber=sumber, k=5)
        if not hits:
            return "Tidak ditemukan potongan artikel yang sesuai dengan kriteria pencarian Anda.", []
        lines = [f"### Hasil Pencarian Artikel ({len(hits)} potongan teratas)\n"]
        for i, h in enumerate(hits, 1):
            lines.append(
                f"{i}. **{h['judul']}** ({h['sumber']}, label `{h['label']}`, skor {h['skor_kemiripan']:.3f})  \n"
                f"   > {h['teks'][:220]}...  \n"
                f"   [Buka sumber asli]({h['link']})"
            )
        return "\n".join(lines), hits

    if lower.startswith("/statistik"):
        topik = stripped[len("/statistik"):].strip().lower() or "model"
        if topik not in {"dataset", "model", "kelas", "sumber"}:
            topik = "model"
        stat = ringkas_statistik(topik=topik, metrics=metrics)
        return _format_stats_reply(stat, metrics), []

    return None


def _format_stats_reply(stat: dict, metrics: dict) -> str:
    """Memformat ringkasan statistik JSON menjadi markdown bahasa Indonesia."""
    topik = stat.get("topik", "model")
    if topik == "dataset":
        dist = "\n".join(
            f"- **{k}**: {v:,} baris ({stat['persentase_label'][k]:.1f}%)"
            for k, v in stat["distribusi_label"].items()
        )
        return (
            f"### Ringkasan Dataset Stunting Insight\n\n"
            f"- Total potongan teks: **{stat['total_baris']:,} baris**\n"
            f"- Jumlah artikel unik: **{stat['artikel_unik']:,} artikel**\n"
            f"- Jumlah kelas: **{stat['jumlah_kelas']} kelas**\n"
            f"- Domain sumber: **{stat['jumlah_domain_sumber']} domain** (UNICEF, WHO, Kemenkes RI)\n"
            f"- Rata-rata panjang teks: **{stat['rata_panjang_karakter']:.1f} karakter** (median {stat['median_panjang_karakter']:.1f})\n\n"
            f"**Distribusi Label:**\n{dist}"
        )
    if topik == "sumber":
        dom = "\n".join(f"- `{k}`: {v:,} potongan" for k, v in stat["domain"].items())
        return f"### Distribusi Sumber Dataset\n\n{dom}"
    if topik == "kelas":
        svm_pc = stat["performa_per_kelas_svm"]
        nb_pc = stat["performa_per_kelas_nb"]
        rows = []
        for cls in metrics["classes"]:
            rows.append(
                f"| `{cls}` | {stat['distribusi_label'][cls]:,} ({stat['persentase_label'][cls]:.1f}%) | "
                f"{nb_pc[cls]['f1_score']:.4f} (R={nb_pc[cls]['recall']:.4f}) | "
                f"{svm_pc[cls]['f1_score']:.4f} (R={svm_pc[cls]['recall']:.4f}) |"
            )
        table = (
            "| Kelas | Jumlah | F1 Naive Bayes | F1 SVM Linear |\n"
            "|---|---:|---:|---:|\n" + "\n".join(rows)
        )
        return (
            f"### Performa Per Kelas\n\n{table}\n\n"
            f"Kelas dengan F1-Score paling rendah pada model terbaik adalah `{stat['kelas_tersulit_model_terbaik']}`, "
            f"sedangkan pada Naive Bayes recall terendah juga pada `{stat['recall_terendah_nb']}`."
        )

    nb = stat["naive_bayes_80_20"]
    svm = stat["svm_linear_80_20"]
    cv_nb = stat["cv_5fold"]["naive_bayes"]
    cv_svm = stat["cv_5fold"]["svm_linear"]
    gs = stat["group_split_holdout_f1_macro"]
    return (
        f"### Perbandingan Kinerja Naive Bayes vs SVM Linear\n\n"
        f"| Metrik | Naive Bayes | SVM Linear |\n"
        f"|---|---:|---:|\n"
        f"| Accuracy (80:20) | {nb['accuracy']:.4f} | **{svm['accuracy']:.4f}** |\n"
        f"| Precision Macro | {nb['precision_macro']:.4f} | **{svm['precision_macro']:.4f}** |\n"
        f"| Recall Macro | {nb['recall_macro']:.4f} | **{svm['recall_macro']:.4f}** |\n"
        f"| F1-Score Macro | {nb['f1_macro']:.4f} | **{svm['f1_macro']:.4f}** |\n"
        f"| 5-Fold CV Accuracy | {cv_nb['accuracy_mean']:.4f} | **{cv_svm['accuracy_mean']:.4f}** |\n"
        f"| 5-Fold CV F1-Macro | {cv_nb['f1_macro_mean']:.4f} | **{cv_svm['f1_macro_mean']:.4f}** |\n"
        f"| Group Split F1-Macro | {gs['naive_bayes']:.4f} | **{gs['svm_linear']:.4f}** |\n"
        f"| Waktu Latih (detik) | **{nb['train_time_sec']:.4f}** | {svm['train_time_sec']:.4f} |\n\n"
        f"Model terbaik berdasarkan 5-Fold CV F1-Macro adalah **{stat['model_terbaik']}** "
        f"(unggul **{stat['selisih_cv_f1_macro']:.4f}** poin F1-Macro)."
    )


def _offline_reply(
    user_text: str,
    rag_index: StuntingRAGIndex,
    metrics: dict,
    bundle: dict | None,
) -> tuple[str, list[dict]]:
    """Engine mode offline deterministik berbasis metrics.json, tools lokal, dan RAG."""
    slash = _handle_slash_command(user_text, rag_index, metrics, bundle)
    if slash is not None:
        return slash

    q = user_text.strip()
    ql = q.lower()

    medical_kw = ["anak saya", "dosis", "obat", "resep", "berat badan anak saya", "tinggi anak saya", "diagnosa", "diagnosis anak"]
    if any(k in ql for k in medical_kw):
        return (
            "Asisten Stunting Insight bukan tenaga medis sehingga tidak dapat mendiagnosis kondisi anak "
            "atau memberikan dosis obat maupun suplemen.\n\n"
            "Pemantauan tumbuh kembang anak dilakukan melalui pengukuran berat dan panjang atau tinggi badan berkala "
            "sesuai kurva pertumbuhan WHO/KIA, asupan gizi seimbang, serta pencegahan infeksi. "
            "Silakan berkonsultasi langsung dengan posyandu, puskesmas, bidan, atau dokter anak untuk penilaian klinis.\n\n"
            f"> *{NON_MEDICAL_DISCLAIMER}*",
            [],
        )

    offtopic_kw = ["saham", "kripto", "bitcoin", "politik", "pilpres", "sepak bola", "resep kue", "kode game", "cuaca besok"]
    if any(k in ql for k in offtopic_kw):
        return (
            "Pertanyaan tersebut berada di luar cakupan Asisten Stunting Insight. "
            "Saya dapat membantu menjelaskan dataset stunting, hasil perbandingan model Naive Bayes vs SVM, "
            "klasifikasi teks artikel, pencarian artikel UNICEF/WHO/Kemenkes, serta informasi umum gizi anak.",
            [],
        )

    cls_match = re.search(r"(?:klasifikasikan|prediksi|uji teks)(?:\s+teks\s+ini)?\s*[:\-]\s*(.+)", q, flags=re.I | re.S)
    if cls_match:
        return _handle_slash_command(f"/klasifikasi {cls_match.group(1).strip()}", rag_index, metrics, bundle) or ("", [])

    if any(k in ql for k in ["cari artikel", "temukan artikel", "artikel who", "artikel unicef", "artikel kemkes", "cari berita", "kutipan"]):
        sumber = None
        if "who" in ql:
            sumber = "who"
        elif "unicef" in ql:
            sumber = "unicef"
        elif "kemkes" in ql or "kemenkes" in ql:
            sumber = "kemkes"

        label = None
        if "beresiko stunting" in ql or "berisiko stunting" in ql:
            label = "beresiko stunting"
        elif "sehat" in ql:
            label = "sehat"
        elif "stunting" in ql:
            label = "stunting"

        hits = cari_artikel(kueri=q, rag_index=rag_index, label=label, sumber=sumber, k=5)
        if not hits:
            return "Tidak ditemukan potongan artikel yang sesuai dengan kriteria tersebut di dataset.", []
        lines = [f"Ditemukan **{len(hits)} potongan artikel** yang relevan dari dataset Stunting Insight:\n"]
        for i, h in enumerate(hits, 1):
            lines.append(
                f"{i}. **{h['judul']}** ({h['sumber']}, label `{h['label']}`)  \n"
                f"   > {h['teks'][:220]}...  \n"
                f"   [Tautan sumber]({h['link']})"
            )
        return "\n".join(lines), hits

    if ("stunting" in ql and any(k in ql for k in ["sulit", "rendah", "recall", "imbalance", "tidak seimbang"])) or "kelas tersulit" in ql:
        ds = metrics["dataset_summary"]
        nb_st = metrics["models"]["naive_bayes"]["metrics_80_20"]["per_class"]["stunting"]
        svm_st = metrics["models"]["svm_linear"]["metrics_80_20"]["per_class"]["stunting"]
        reply = (
            "### Mengapa Kelas `stunting` Paling Sulit Diprediksi?\n\n"
            f"1. **Proporsi sampel paling kecil:** kelas `stunting` hanya berjumlah **{ds['label_counts']['stunting']:,} baris ({ds['label_pct']['stunting']:.1f}%)** "
            f"dari total {ds['total_rows']:,} data, jauh lebih sedikit dibanding `beresiko stunting` ({ds['label_counts']['beresiko stunting']:,} / {ds['label_pct']['beresiko stunting']:.1f}%) "
            f"dan `sehat` ({ds['label_counts']['sehat']:,} / {ds['label_pct']['sehat']:.1f}%).\n"
            f"2. **Tumpang tindih kosakata dengan `beresiko stunting`:** banyak artikel kesehatan membahas faktor risiko sekaligus dampak stunting dalam paragraf yang berdekatan.\n"
            f"3. **Perbedaan perilaku algoritma:** pada Naive Bayes, prior probabilitas condong ke kelas mayoritas sehingga Recall `stunting` berada di **{nb_st['recall']:.4f}** (F1={nb_st['f1_score']:.4f}). "
            f"SVM Linear memaksimalkan margin pemisah antarkelas sehingga Recall `stunting` naik menjadi **{svm_st['recall']:.4f}** (F1={svm_st['f1_score']:.4f}), "
            f"meski F1-nya tetap terendah dibanding dua kelas lain.\n\n"
            "Karena ketimpangan kelas ini, evaluasi utama menggunakan **F1-Macro** agar ketiga kelas memiliki bobot setara."
        )
        return reply, []

    if any(k in ql for k in ["model mana", "lebih baik", "terbaik", "akurasi", "accuracy", "f1", "svm", "naive bayes", "perbandingan", "group split", "kebocoran", "cv", "cross validation", "waktu latih"]):
        stat = ringkas_statistik("model", metrics=metrics)
        table_md = _format_stats_reply(stat, metrics)
        extra = (
            "\n\nPada ruang fitur TF-IDF berdimensi tinggi (10.000 fitur unigram dan bigram), "
            "SVM kernel linear membentuk hyperplane pemisah yang efektif meski banyak kata saling berkorelasi, "
            "sedangkan Naive Bayes mengasumsikan independensi fitur (dilatih jauh lebih cepat, namun skornya lebih rendah). "
            "Pada uji **Group Split per artikel** (mencegah potongan dari artikel yang sama masuk ke latih dan uji sekaligus), "
            f"F1-Macro berada di **{stat['group_split_holdout_f1_macro']['svm_linear']:.4f}** (SVM) vs **{stat['group_split_holdout_f1_macro']['naive_bayes']:.4f}** (Naive Bayes)."
        )
        return table_md + extra, []

    if any(k in ql for k in ["dataset", "jumlah data", "berapa data", "sumber data", "distribusi"]):
        topik = "sumber" if "sumber" in ql else "dataset"
        stat = ringkas_statistik(topik, metrics=metrics)
        return _format_stats_reply(stat, metrics), []

    hits = cari_artikel(kueri=q, rag_index=rag_index, k=4)
    if any(k in ql for k in ["apa itu stunting", "konsep stunting", "pengertian stunting", "penyebab stunting", "cegah stunting", "pencegahan stunting", "gizi"]):
        intro = (
            "### Ringkasan Konsep Stunting\n\n"
            "Stunting adalah kondisi gagal tumbuh pada anak balita akibat kekurangan gizi kronis dan infeksi berulang, "
            "terutama pada 1.000 Hari Pertama Kehidupan (sejak masa kehamilan hingga anak berusia 2 tahun). "
            "Kondisi ini ditandai dengan panjang atau tinggi badan anak di bawah standar usianya berdasarkan standar pertumbuhan WHO.\n\n"
            "Upaya pencegahan umum mencakup pemenuhan gizi ibu hamil, ASI eksklusif 6 bulan, MP-ASI bergizi seimbang dengan protein hewani, "
            "imunisasi lengkap, akses air bersih serta sanitasi, dan pemantauan rutin di posyandu.\n\n"
        )
        if hits:
            intro += "**Referensi terkait dari dataset Stunting Insight:**\n"
            for h in hits[:3]:
                intro += f"- **{h['judul']}** ({h['sumber']}, label `{h['label']}`)\n"
        intro += f"\n> *{NON_MEDICAL_DISCLAIMER}*"
        return intro, hits[:3]

    if hits and hits[0]["skor_kemiripan"] > 0.05:
        lines = ["Berikut potongan artikel paling relevan dari basis data Stunting Insight:\n"]
        for i, h in enumerate(hits[:3], 1):
            lines.append(
                f"{i}. **{h['judul']}** ({h['sumber']}, label `{h['label']}`)  \n"
                f"   > {h['teks'][:220]}..."
            )
        lines.append(
            "\nAnda juga dapat memakai perintah langsung: `/statistik model`, `/statistik dataset`, "
            "`/klasifikasi <teks>`, atau `/cari <kata kunci>`."
        )
        return "\n".join(lines), hits[:3]

    return (
        "Silakan ajukan pertanyaan tentang metrik Naive Bayes vs SVM, dataset UNICEF/WHO/Kemenkes, atau klasifikasi teks. "
        "Perintah langsung yang tersedia: `/statistik model`, `/statistik dataset`, `/klasifikasi <teks>`, dan `/cari <kueri>`.",
        [],
    )


def _call_gemini_stream(
    messages: list[dict[str, str]],
    api_key: str,
    model_name: str,
    context_text: str,
    rag_index: StuntingRAGIndex,
    metrics: dict,
    bundle: dict | None,
    use_tools: bool,
    collected_sources: list[dict],
) -> Generator[str, None, None]:
    """Streaming chat via google-genai SDK dengan function calling."""
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key, http_options={"timeout": REQUEST_TIMEOUT_SEC * 1000})

    def tool_klasifikasi_teks(teks: str) -> dict:
        """Mengklasifikasikan teks artikel kesehatan ke label sehat, beresiko stunting, atau stunting dengan Naive Bayes dan SVM Linear."""
        out = execute_tool("klasifikasi_teks", {"teks": teks}, rag_index, metrics, bundle)
        return out["result"]

    def tool_cari_artikel(kueri: str, label: str = "", sumber: str = "", k: int = 5) -> list[dict]:
        """Mencari potongan artikel nyata dari dataset Stunting Insight (UNICEF, WHO, Kemenkes)."""
        out = execute_tool(
            "cari_artikel",
            {"kueri": kueri, "label": label or None, "sumber": sumber or None, "k": k},
            rag_index,
            metrics,
            bundle,
        )
        collected_sources.extend(out["sources"])
        return out["result"]

    def tool_ringkas_statistik(topik: str = "model") -> dict:
        """Mengambil statistik resmi dari metrics.json. topik harus salah satu dari: dataset, model, kelas, sumber."""
        out = execute_tool("ringkas_statistik", {"topik": topik}, rag_index, metrics, bundle)
        return out["result"]

    sys_inst = f"{SYSTEM_PROMPT}\n\n{context_text}"
    history_contents = []
    for msg in messages[-10:]:
        role = "user" if msg["role"] == "user" else "model"
        history_contents.append(types.Content(role=role, parts=[types.Part.from_text(text=msg["content"])]))

    config = types.GenerateContentConfig(
        system_instruction=sys_inst,
        temperature=0.3,
        tools=[tool_klasifikasi_teks, tool_cari_artikel, tool_ringkas_statistik] if use_tools else None,
    )

    if use_tools:
        resp = client.models.generate_content(model=model_name, contents=history_contents, config=config)
        text = resp.text or "Tidak ada respons yang dihasilkan oleh model."
        yield from _stream_text_chunks(text, delay=0.004)
    else:
        stream = client.models.generate_content_stream(model=model_name, contents=history_contents, config=config)
        for chunk in stream:
            if chunk.text:
                yield chunk.text


def _call_anthropic_stream(
    messages: list[dict[str, str]],
    model_name: str,
    context_text: str,
    rag_index: StuntingRAGIndex,
    metrics: dict,
    bundle: dict | None,
    use_tools: bool,
    collected_sources: list[dict],
) -> Generator[str, None, None]:
    """Streaming chat via Anthropic SDK dengan tool_use."""
    import anthropic

    api_key = _read_secret_or_env("ANTHROPIC_API_KEY")
    client = anthropic.Anthropic(api_key=api_key, timeout=REQUEST_TIMEOUT_SEC)

    tools_schema = [
        {
            "name": "klasifikasi_teks",
            "description": "Klasifikasikan teks artikel kesehatan menggunakan model Naive Bayes dan SVM Linear.",
            "input_schema": {
                "type": "object",
                "properties": {"teks": {"type": "string", "description": "Teks yang akan diklasifikasikan"}},
                "required": ["teks"],
            },
        },
        {
            "name": "cari_artikel",
            "description": "Cari potongan artikel stunting nyata di dataset Stunting Insight.",
            "input_schema": {
                "type": "object",
                "properties": {
                    "kueri": {"type": "string"},
                    "label": {"type": "string", "description": "Opsional: sehat, beresiko stunting, atau stunting"},
                    "sumber": {"type": "string", "description": "Opsional: who, unicef, atau kemkes"},
                    "k": {"type": "integer", "default": 5},
                },
                "required": ["kueri"],
            },
        },
        {
            "name": "ringkas_statistik",
            "description": "Ambil angka resmi dataset dan evaluasi model dari metrics.json.",
            "input_schema": {
                "type": "object",
                "properties": {
                    "topik": {"type": "string", "enum": ["dataset", "model", "kelas", "sumber"]},
                },
                "required": ["topik"],
            },
        },
    ]

    conv = [
        {"role": ("user" if m["role"] == "user" else "assistant"), "content": m["content"]}
        for m in messages[-10:]
    ]
    sys_inst = f"{SYSTEM_PROMPT}\n\n{context_text}"

    if use_tools:
        first = client.messages.create(
            model=model_name,
            max_tokens=1024,
            system=sys_inst,
            messages=conv,
            tools=tools_schema,
            temperature=0.3,
        )
        tool_uses = [b for b in first.content if getattr(b, "type", "") == "tool_use"]
        if tool_uses:
            conv.append({"role": "assistant", "content": first.content})
            tool_results = []
            for tu in tool_uses:
                out = execute_tool(tu.name, tu.input or {}, rag_index, metrics, bundle)
                collected_sources.extend(out["sources"])
                tool_results.append({
                    "type": "tool_result",
                    "tool_use_id": tu.id,
                    "content": json.dumps(out["result"], ensure_ascii=False),
                })
            conv.append({"role": "user", "content": tool_results})
            with client.messages.stream(
                model=model_name,
                max_tokens=1024,
                system=sys_inst,
                messages=conv,
                temperature=0.3,
            ) as stream:
                for text in stream.text_stream:
                    yield text
            return
        text_parts = [b.text for b in first.content if getattr(b, "type", "") == "text"]
        yield from _stream_text_chunks("".join(text_parts), delay=0.004)
        return

    with client.messages.stream(
        model=model_name,
        max_tokens=1024,
        system=sys_inst,
        messages=conv,
        temperature=0.3,
    ) as stream:
        for text in stream.text_stream:
            yield text


def stream_chat(
    messages: list[dict[str, str]],
    rag_index: StuntingRAGIndex,
    metrics: dict,
    bundle: dict | None = None,
    use_tools: bool = True,
    override_provider: str | None = None,
    override_model: str | None = None,
    runtime_gemini_key: str | None = None,
) -> tuple[Generator[str, None, None], dict[str, Any]]:
    """Antarmuka tunggal streaming chat (Gemini / Anthropic / Offline) beserta metadata sumber."""
    status = get_provider_status(
        override_provider=override_provider,
        override_model=override_model,
        runtime_gemini_key=runtime_gemini_key,
    )
    gemini_key, _ = _resolve_gemini_key(runtime_gemini_key)

    last_user_msg = ""
    for m in reversed(messages):
        if m.get("role") == "user":
            last_user_msg = str(m.get("content", ""))[:MAX_INPUT_CHARS]
            break

    meta: dict[str, Any] = {
        "provider_used": status["active_provider"],
        "model_name": status["model_name"],
        "fallback_used": False,
        "error_note": "",
        "sources": [],
    }

    slash = _handle_slash_command(last_user_msg, rag_index, metrics, bundle)
    if slash is not None:
        reply_text, sources = slash
        meta["sources"] = sources
        return _stream_text_chunks(reply_text, delay=0.005), meta

    rag_hits = rag_index.retrieve(last_user_msg, k=5)
    relevant_hits = [h for h in rag_hits if h["skor_kemiripan"] >= 0.06]

    if status["active_provider"] == "offline":
        reply_text, offline_sources = _offline_reply(last_user_msg, rag_index, metrics, bundle)
        meta["sources"] = offline_sources if offline_sources else relevant_hits[:3]
        return _stream_text_chunks(reply_text, delay=0.005), meta

    context_text = f"{build_metrics_context(metrics)}\n\n{build_rag_context(relevant_hits)}"

    def _generator() -> Generator[str, None, None]:
        collected: list[dict] = []
        last_err: Exception | None = None
        for attempt in range(2):
            try:
                if status["active_provider"] == "gemini":
                    yield from _call_gemini_stream(
                        messages=messages,
                        api_key=gemini_key,
                        model_name=status["model_name"],
                        context_text=context_text,
                        rag_index=rag_index,
                        metrics=metrics,
                        bundle=bundle,
                        use_tools=use_tools,
                        collected_sources=collected,
                    )
                elif status["active_provider"] == "anthropic":
                    yield from _call_anthropic_stream(
                        messages=messages,
                        model_name=status["model_name"],
                        context_text=context_text,
                        rag_index=rag_index,
                        metrics=metrics,
                        bundle=bundle,
                        use_tools=use_tools,
                        collected_sources=collected,
                    )
                meta["sources"] = collected if collected else relevant_hits[:5]
                return
            except Exception as exc:
                last_err = exc
                logger.warning("Percobaan %d ke %s gagal: %s", attempt + 1, status["active_provider"], type(exc).__name__)
                time.sleep(0.5)

        meta["fallback_used"] = True
        meta["provider_used"] = "offline"
        meta["error_note"] = f"Layanan {status['active_provider']} tidak merespons ({type(last_err).__name__ if last_err else 'timeout'})."
        reply_text, offline_sources = _offline_reply(last_user_msg, rag_index, metrics, bundle)
        meta["sources"] = offline_sources if offline_sources else relevant_hits[:3]
        yield f"*(Koneksi ke {status['active_provider'].upper()} gagal. Jawaban di bawah disajikan oleh mode offline lokal agar percakapan tetap berjalan.)*\n\n"
        yield from _stream_text_chunks(reply_text, delay=0.004)

    return _generator(), meta
