import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ChatsCircle,
  CheckCircle,
  Eraser,
  Scales,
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
import { Badge, Button, FeaturePageHeader, GlassCard } from "../components/ui/primitives";

export default function PredictionPage() {
  const navigate = useNavigate();
  const [samples, setSamples] = useState<SampleText[]>([]);
  const [activeSampleIdx, setActiveSampleIdx] = useState<number | null>(null);

  const [judul, setJudul] = useState("");
  const [teks, setTeks] = useState("");
  const [mode, setMode] = useState<"Bandingkan" | "SVM Linear" | "Naive Bayes">("Bandingkan");
  const [res, setRes] = useState<PredictResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [showClean, setShowClean] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(300, Math.max(124, el.scrollHeight))}px`;
  }, [teks]);

  useEffect(() => {
    let cancelled = false;
    api
      .getOverview()
      .then((ov) => {
        if (!cancelled) setSamples(ov.samples);
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Gagal memuat contoh prediksi.");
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

  const isDirty = Boolean(
    res && (teks.trim() !== res.teks_asli.trim() || judul.trim() !== res.judul.trim()),
  );

  const hasZeroMatch = Boolean(res && (res.teks_bersih.length === 0 || res.matched_tokens === 0));

  return (
    <PageTransition>
      <div className="space-y-5">
        <FeaturePageHeader title="Prediksi Teks" />

        <div className="space-y-4">
          <GlassCard className="p-4 sm:p-5 space-y-4">
            {samples.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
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
                      className={`min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-full border text-xs font-bold transition-all ${
                        isSelected
                          ? "emerald-btn-glow border-transparent text-white"
                          : "bg-white/80 hover:bg-brand-50 border-[#7C8F84] hover:border-brand-700 text-zinc-900 hover:text-brand-900"
                      }`}
                    >
                      {s.nama}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-7 min-w-0">
                <label htmlFor="pred-judul" className="block text-xs font-bold text-zinc-800 mb-1.5">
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
                  placeholder="Judul artikel kesehatan anak..."
                  className="w-full min-h-[44px] rounded-xl border border-[#7C8F84] px-3.5 text-sm bg-white/90 focus:bg-white text-zinc-950 placeholder:text-zinc-500"
                />
              </div>
              <div className="md:col-span-5 min-w-0">
                <div className="text-xs font-bold text-zinc-800 mb-1.5">Mode Tampilan</div>
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-full bg-white/75 border border-emerald-950/10"
                  role="tablist"
                >
                  {(["Bandingkan", "SVM Linear", "Naive Bayes"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={mode === m}
                      onClick={() => setMode(m)}
                      className={`relative min-h-[44px] sm:min-h-[36px] rounded-full text-xs font-bold transition-colors ${
                        mode === m ? "text-brand-900" : "text-zinc-700 hover:text-zinc-950"
                      }`}
                    >
                      {mode === m && (
                        <motion.span
                          layoutId="pred-mode-pill"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="absolute inset-0 bg-brand-100/95 rounded-full border border-brand-500/35"
                        />
                      )}
                      <span className="relative z-10">{m}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-baseline mb-1.5">
                <label htmlFor="pred-teks" className="text-xs font-bold text-zinc-800">
                  Masukkan Teks
                </label>
                <span className="text-xs font-mono-num text-[#525E57]">
                  {teks.length.toLocaleString("id-ID")} / 3.000
                </span>
              </div>
              <div className="rounded-2xl bg-white/85 border border-[#7C8F84] focus-within:bg-white focus-within:border-brand-900 focus-within:ring-2 focus-within:ring-brand-900 transition-all overflow-hidden">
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
                  placeholder="Tulis atau tempel paragraf terkait pertumbuhan atau gizi anak di sini..."
                  className="w-full min-h-[124px] max-h-[300px] bg-transparent p-3.5 text-sm text-zinc-950 placeholder:text-zinc-500 leading-relaxed resize-none focus:outline-none"
                />
                <div className="px-3.5 py-2.5 bg-white/75 border-t border-emerald-950/[0.08] flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => void runPredict()}
                    disabled={loading || !teks.trim()}
                    className="w-full sm:w-auto"
                  >
                    {loading && <SpinnerGap size={16} className="animate-spin" aria-hidden="true" />}
                    <span>{isDirty ? "Perbarui Klasifikasi" : "Klasifikasikan Teks"}</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={handleClear}
                    disabled={loading || (!teks && !judul && !res)}
                    className="w-full sm:w-auto"
                  >
                    <Eraser size={16} aria-hidden="true" />
                    <span>Bersihkan</span>
                  </Button>
                </div>
              </div>
            </div>

            {err && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-300 px-4 py-2.5 text-xs font-bold text-rose-900"
              >
                {err}
              </div>
            )}
          </GlassCard>

          {loading && !res ? (
            <div className="grid md:grid-cols-2 gap-4">
              <SkeletonCard className="h-44" label="Menjalankan prediksi SVM Linear..." />
              <SkeletonCard className="h-44" label="Menjalankan prediksi Naive Bayes..." />
            </div>
          ) : res ? (
            <div className={`space-y-4 transition-opacity duration-150 ${isDirty ? "opacity-65" : "opacity-100"}`}>
              {isDirty && (
                <div className="rounded-2xl bg-brand-50/90 backdrop-blur-md border border-brand-700/35 px-4 py-2.5 text-xs font-semibold text-brand-900 flex flex-wrap items-center justify-between gap-2">
                  <span>Input berubah sejak prediksi terakhir.</span>
                  <button
                    type="button"
                    onClick={() => void runPredict()}
                    className="min-h-[36px] font-bold text-brand-900 underline"
                  >
                    Perbarui sekarang
                  </button>
                </div>
              )}

              {hasZeroMatch ? (
                <div
                  role="alert"
                  className="rounded-2xl bg-rose-50 border border-rose-300 px-4 py-3 text-xs font-semibold text-rose-900 flex items-center gap-2"
                >
                  <WarningCircle size={17} weight="bold" className="shrink-0" aria-hidden="true" />
                  <span>0 kata cocok dengan kamus TF-IDF. Masukkan kalimat kesehatan atau gizi anak.</span>
                </div>
              ) : mode === "Bandingkan" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={res.agree ? "emerald" : "amber"} className="px-3 py-1 text-xs">
                    {res.agree ? (
                      <CheckCircle size={14} weight="fill" aria-hidden="true" />
                    ) : (
                      <WarningCircle size={14} weight="fill" aria-hidden="true" />
                    )}
                    <span>
                      {res.agree
                        ? `Model Sepakat: ${LABEL_META[res.svm.label]?.display || res.svm.label}`
                        : `Berbeda: SVM ${LABEL_META[res.svm.label]?.display || res.svm.label} · NB ${LABEL_META[res.nb.label]?.display || res.nb.label}`}
                    </span>
                  </Badge>
                </div>
              ) : null}

              <div className={`grid gap-4 ${mode === "Bandingkan" ? "md:grid-cols-2" : "grid-cols-1"}`}>
                {(mode === "Bandingkan" || mode === "SVM Linear") && (
                  <ScoreBarList title="SVM (Linear Kernel)" block={res.svm} />
                )}
                {(mode === "Bandingkan" || mode === "Naive Bayes") && (
                  <ScoreBarList title="Naive Bayes (MultinomialNB)" block={res.nb} />
                )}
              </div>

              <GlassCard className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setShowClean((v) => !v)}
                  className="min-h-[44px] sm:min-h-[40px] px-3.5 rounded-full text-xs font-bold text-brand-900 hover:bg-brand-100/80 transition-colors"
                >
                  {showClean ? "Sembunyikan hasil preprocessing" : "Hasil preprocessing"}
                </button>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    navigate("/asisten", {
                      state: {
                        prefill: `Saya baru mengklasifikasikan teks berikut: "${res.teks_asli.slice(0, 380)}". Hasil SVM Linear adalah '${res.svm.label}' (skor relatif ${(res.svm.confidence * 100).toFixed(1)}%) dan Naive Bayes adalah '${res.nb.label}' (${(res.nb.confidence * 100).toFixed(1)}%). Jelaskan arti hasil ini.`,
                      },
                    })
                  }
                  className="w-full sm:w-auto"
                >
                  <ChatsCircle size={16} weight="bold" aria-hidden="true" />
                  <span>Tanya Asisten AI</span>
                </Button>

                {showClean && (
                  <pre className="w-full rounded-xl bg-white/85 border border-emerald-950/[0.08] p-3 text-xs text-zinc-950 whitespace-pre-wrap font-mono">
                    {res.teks_bersih || "(kosong setelah pembersihan)"}
                  </pre>
                )}
              </GlassCard>
            </div>
          ) : (
            <GlassCard className="p-8 text-center border-dashed border-[#7C8F84]/80 flex flex-col items-center justify-center">
              <div className="w-11 h-11 rounded-2xl bg-brand-100/90 text-brand-800 flex items-center justify-center mb-3">
                <Scales size={22} weight="bold" aria-hidden="true" />
              </div>
              <div className="text-sm font-bold text-zinc-950">Belum ada hasil klasifikasi</div>
              <p className="text-xs text-[#525E57] max-w-md mt-1 leading-relaxed">
                Tulis atau tempel teks di atas, atau pilih salah satu contoh untuk membandingkan hasil SVM Linear dan Naive Bayes.
              </p>
            </GlassCard>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
