import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChatsCircle,
  CheckCircle,
  Eraser,
  SpinnerGap,
  WarningCircle,
} from "@phosphor-icons/react";
import { api } from "../lib/api";
import type { PredictResponse, SampleText } from "../lib/types";
import {
  LABEL_META,
  PageTransition,
  ScoreBarList,
  SkeletonCard,
} from "../components/MotionPrimitives";

export default function PredictionPage() {
  const navigate = useNavigate();
  const [samples, setSamples] = useState<SampleText[]>([]);
  const [activeSampleIdx, setActiveSampleIdx] = useState<number | null>(0);

  const [judul, setJudul] = useState("");
  const [teks, setTeks] = useState("");
  const [mode, setMode] = useState<"Bandingkan" | "SVM Linear" | "Naive Bayes">("Bandingkan");
  const [res, setRes] = useState<PredictResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [showClean, setShowClean] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getOverview()
      .then(async (ov) => {
        if (cancelled) return;
        setSamples(ov.samples);
        if (ov.samples[0]) {
          const first = ov.samples[0];
          setActiveSampleIdx(0);
          setJudul(first.judul);
          setTeks(first.teks);
          const initialPred = await api.predict(first.teks, first.judul);
          if (!cancelled) setRes(initialPred);
        }
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Gagal memuat contoh prediksi.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const runPredict = async (t = teks, j = judul) => {
    const clean = t.trim();
    if (!clean) {
      setRes(null);
      setErr("Masukkan teks terlebih dahulu sebelum menjalankan klasifikasi.");
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const out = await api.predict(clean, j.trim());
      setRes(out);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Prediksi gagal dijalankan.");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setActiveSampleIdx(null);
    setJudul("");
    setTeks("");
    setRes(null);
    setErr("");
    setShowClean(false);
    textareaRef.current?.focus();
  };

  // Deteksi jika pengguna mengubah teks/judul setelah prediksi terakhir (mencegah hasil basi dianggap terbaru)
  const isDirty = Boolean(
    res && (teks.trim() !== res.teks_asli.trim() || judul.trim() !== res.judul.trim()),
  );

  const hasZeroMatch = Boolean(res && (res.teks_bersih.length === 0 || res.matched_tokens === 0));

  return (
    <PageTransition>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl sm:text-[1.95rem] font-extrabold tracking-tight text-[#111827]">
            Prediksi Teks
          </h1>
          <p className="text-sm text-[#4B5563] mt-0.5">
            Uji klasifikasi teks artikel atau informasi kesehatan anak untuk membandingkan skor relatif SVM Linear dan probabilitas Naive Bayes.
          </p>
        </div>

        <div className="space-y-4">
          <div className="bg-white border border-[#D5DDD8] rounded-2xl p-4 sm:p-5 space-y-4">
            {samples.length > 0 && (
              <div>
                <div className="text-xs font-bold text-[#4B5563] mb-2">Contoh Uji dari Notebook</div>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  {samples.map((s, i) => {
                    const isSelected = activeSampleIdx === i && !isDirty;
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setActiveSampleIdx(i);
                          setJudul(s.judul);
                          setTeks(s.teks);
                          void runPredict(s.teks, s.judul);
                        }}
                        className={`min-h-[44px] px-3.5 py-2 rounded-[10px] border text-left text-xs font-bold transition-colors ${
                          isSelected
                            ? "bg-[#E6F5EC] border-[#1F6B3B] text-[#0F3D22]"
                            : "bg-[#F8FAF9] hover:bg-[#E6F5EC] border-[#D5DDD8] hover:border-[#1F6B3B] text-[#111827]"
                        }`}
                      >
                        {s.nama}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-7 min-w-0">
                <label htmlFor="pred-judul" className="block text-xs font-bold text-[#111827] mb-1.5">
                  Judul Artikel (opsional)
                </label>
                <input
                  id="pred-judul"
                  type="text"
                  maxLength={250}
                  value={judul}
                  onChange={(e) => {
                    setJudul(e.target.value);
                    setActiveSampleIdx(null);
                  }}
                  placeholder="Opsional, digabungkan dengan teks seperti pipeline pelatihan"
                  className="w-full min-h-[44px] rounded-[10px] border border-[#85948B] px-3.5 text-sm bg-white"
                />
              </div>
              <div className="md:col-span-5 min-w-0">
                <div className="text-xs font-bold text-[#111827] mb-1.5">Mode Tampilan</div>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[#F4F6F5] border border-[#D5DDD8]" role="tablist">
                  {(["Bandingkan", "SVM Linear", "Naive Bayes"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={mode === m}
                      onClick={() => setMode(m)}
                      className={`min-h-[44px] sm:min-h-[36px] rounded-[8px] text-xs font-bold transition-colors ${
                        mode === m ? "bg-white text-[#0F3D22] border border-[#D5DDD8]" : "text-[#4B5563] hover:text-[#111827]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-baseline mb-1.5">
                <label htmlFor="pred-teks" className="text-xs font-bold text-[#111827]">
                  Teks Artikel atau Paragraf (maksimal 3.000 karakter)
                </label>
                <span className="text-xs text-[#525E57] tabular-nums">{teks.length.toLocaleString("id-ID")} / 3.000</span>
              </div>
              <textarea
                ref={textareaRef}
                id="pred-teks"
                rows={4}
                maxLength={3000}
                value={teks}
                onChange={(e) => {
                  setTeks(e.target.value);
                  setActiveSampleIdx(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    void runPredict();
                  }
                }}
                placeholder="Tempelkan paragraf artikel kesehatan anak... (Ctrl + Enter untuk langsung klasifikasi)"
                className="w-full rounded-[10px] border border-[#85948B] p-3.5 text-sm bg-white leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => void runPredict()}
                  disabled={loading || !teks.trim()}
                  className="w-full sm:w-auto min-h-[44px] px-5 rounded-[10px] bg-[#1F6B3B] hover:bg-[#0F3D22] text-white font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-55 transition-colors"
                >
                  {loading && <SpinnerGap size={16} className="animate-spin" aria-hidden="true" />}
                  <span>{isDirty ? "Perbarui Klasifikasi" : "Klasifikasikan Teks"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={loading || (!teks && !judul && !res)}
                  className="w-full sm:w-auto min-h-[44px] px-4 rounded-[10px] bg-white border border-[#85948B] hover:border-[#0F3D22] hover:bg-[#F1F7F3] text-[#111827] font-semibold text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-45 transition-colors"
                >
                  <Eraser size={16} aria-hidden="true" />
                  <span>Bersihkan</span>
                </button>
              </div>
              <span className="text-xs text-[#525E57] hidden sm:inline">Pintasan: Ctrl + Enter</span>
            </div>

            {err && (
              <div role="alert" className="rounded-xl bg-[#FEE2E2] border border-[#DC2626]/30 px-4 py-2.5 text-xs font-bold text-[#991B1B]">
                {err}
              </div>
            )}
          </div>

          {loading && !res ? (
            <div className="grid md:grid-cols-2 gap-4">
              <SkeletonCard className="h-44" />
              <SkeletonCard className="h-44" />
            </div>
          ) : res ? (
            <div className={`space-y-4 transition-opacity duration-200 ${isDirty ? "opacity-65" : "opacity-100"}`}>
              {isDirty && (
                <div className="rounded-xl bg-[#F1F7F3] border border-[#2E9E5B]/40 px-4 py-2.5 text-xs font-semibold text-[#14532D] flex flex-wrap items-center justify-between gap-2">
                  <span>Teks atau judul telah diubah. Hasil di bawah masih berasal dari input sebelumnya.</span>
                  <button
                    type="button"
                    onClick={() => void runPredict()}
                    className="font-bold text-[#0F3D22] underline"
                  >
                    Perbarui sekarang
                  </button>
                </div>
              )}

              {hasZeroMatch ? (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FEE2E2] border border-[#DC2626]/35 px-4 py-3 text-xs sm:text-sm text-[#991B1B] flex items-start gap-2"
                >
                  <WarningCircle size={18} weight="bold" className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong>Tidak ada kata yang dikenali kamus TF-IDF model (0 kata cocok).</strong> Skor di bawah hanya mencerminkan bias bawaan kelas. Masukkan kalimat informasi kesehatan atau pertumbuhan anak yang relevan.
                  </span>
                </div>
              ) : (
                <>
                  {res.char_len < 20 && (
                    <div className="rounded-xl bg-[#FEF3C7] border border-[#D97706]/35 px-4 py-3 text-xs font-semibold text-[#92400E]">
                      Teks kurang dari 20 karakter. Tambahkan konteks kalimat agar hasil klasifikasi lebih stabil.
                    </div>
                  )}

                  {mode === "Bandingkan" && (
                    res.agree ? (
                      <div className="rounded-xl bg-[#E6F5EC] border border-[#2E9E5B]/35 px-4 py-3 text-xs sm:text-sm text-[#14532D] flex items-start gap-2">
                        <CheckCircle size={18} weight="bold" className="shrink-0 mt-0.5 text-[#1F6B3B]" aria-hidden="true" />
                        <span>
                          <strong>Kedua model sepakat:</strong> SVM Linear dan Naive Bayes sama-sama memprediksi{" "}
                          <strong>{LABEL_META[res.svm.label]?.display || res.svm.label}</strong>.
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-[#FEF3C7] border border-[#D97706]/35 px-4 py-3 text-xs sm:text-sm text-[#92400E] flex items-start gap-2">
                        <WarningCircle size={18} weight="bold" className="shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          <strong>Kedua model berbeda pendapat:</strong> SVM Linear memprediksi{" "}
                          <strong>{LABEL_META[res.svm.label]?.display || res.svm.label}</strong>, sedangkan Naive Bayes memprediksi{" "}
                          <strong>{LABEL_META[res.nb.label]?.display || res.nb.label}</strong>. Periksa sebaran skor masing-masing kelas di bawah.
                        </span>
                      </div>
                    )
                  )}
                </>
              )}

              <div className={`grid gap-4 ${mode === "Bandingkan" ? "md:grid-cols-2" : "grid-cols-1"}`}>
                {(mode === "Bandingkan" || mode === "SVM Linear") && (
                  <ScoreBarList title="SVM (Linear Kernel)" block={res.svm} />
                )}
                {(mode === "Bandingkan" || mode === "Naive Bayes") && (
                  <ScoreBarList title="Naive Bayes (MultinomialNB)" block={res.nb} />
                )}
              </div>

              <div className="bg-white border border-[#D5DDD8] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowClean((v) => !v)}
                    className="text-xs font-bold text-[#0F3D22] hover:underline py-2"
                  >
                    {showClean ? "Sembunyikan hasil pembersihan teks" : "Lihat hasil pembersihan teks (preprocessing)"}
                  </button>
                  {typeof res.matched_tokens === "number" && (
                    <span className="text-xs font-semibold text-[#525E57] bg-[#F4F6F5] border border-[#E5ECE8] rounded-md px-2.5 py-1 tabular-nums">
                      {res.matched_tokens} fitur TF-IDF cocok
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate("/asisten", {
                      state: {
                        prefill: `Saya baru mengklasifikasikan teks berikut: "${res.teks_asli.slice(0, 380)}". Hasil SVM Linear adalah '${res.svm.label}' (skor relatif ${(res.svm.confidence * 100).toFixed(1)}%) dan Naive Bayes adalah '${res.nb.label}' (${(res.nb.confidence * 100).toFixed(1)}%). Jelaskan arti hasil ini.`,
                      },
                    })
                  }
                  className="min-h-[42px] px-4 rounded-[10px] bg-white border border-[#85948B] hover:border-[#0F3D22] hover:bg-[#F1F7F3] text-[#111827] font-semibold text-xs inline-flex items-center gap-2 transition-colors"
                >
                  <ChatsCircle size={16} weight="bold" aria-hidden="true" />
                  <span>Tanya Asisten AI tentang hasil ini</span>
                </button>

                {showClean && (
                  <pre className="w-full rounded-xl bg-[#F4F6F5] border border-[#E5ECE8] p-3 text-xs text-[#111827] whitespace-pre-wrap font-mono">
                    {res.teks_bersih || "(kosong setelah pembersihan)"}
                  </pre>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </PageTransition>
  );
}
