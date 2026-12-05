import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Brain,
  Check,
  Copy,
  DownloadSimple,
  MagnifyingGlass,
  PaperPlaneRight,
  Scales,
  Sparkle,
  SpinnerGap,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { api } from "../lib/api";
import type { ChatTurn } from "../lib/types";
import { LabelBadge, PageTransition } from "../components/MotionPrimitives";
import { Badge, GlassCard } from "../components/ui/primitives";

const PROMPT_CARDS = [
  {
    icon: Scales,
    title: "Naive Bayes vs SVM",
    subtitle: "Metrik 80:20, 5-Fold CV, dan Group Split",
    prompt: "Model mana yang lebih baik dan apa buktinya dari 80:20, 5-Fold CV, dan Group Split?",
  },
  {
    icon: Sparkle,
    title: "Kelas stunting tersulit",
    subtitle: "Analisis recall dan kesalahan prediksi",
    prompt: "Kenapa kelas stunting paling sulit diprediksi oleh Naive Bayes?",
  },
  {
    icon: MagnifyingGlass,
    title: "Referensi artikel WHO",
    subtitle: "Telusuri korpus ASI eksklusif & pencegahan",
    prompt: "/cari pencegahan stunting asi eksklusif who",
  },
  {
    icon: Brain,
    title: "Uji kalimat cepat",
    subtitle: "Klasifikasi langsung NB & SVM di chat",
    prompt:
      "/klasifikasi Anak balita menunjukkan pertumbuhan tinggi badan normal sesuai kurva WHO dan rutin posyandu.",
  },
];

const MAX_CHARS = 2000;
const RATE_LIMIT_COUNT = 20;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-bold text-zinc-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-brand-100/80 border border-brand-500/25 text-brand-900 font-mono text-[0.82em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function FormattedMessage({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-zinc-900">
      {lines.map((raw, idx) => {
        const line = raw.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-1.5" aria-hidden="true" />;
        }
        if (line.startsWith("### ")) {
          return (
            <h3 key={idx} className="text-[0.95rem] font-extrabold text-brand-900 pt-1">
              {renderInlineMarkdown(line.slice(4))}
            </h3>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h2 key={idx} className="text-base font-extrabold text-brand-900 pt-1">
              {renderInlineMarkdown(line.slice(3))}
            </h2>
          );
        }
        if (line.startsWith("> ")) {
          return (
            <blockquote
              key={idx}
              className="border-l-[3px] border-brand-500 pl-3 py-0.5 text-xs text-zinc-600 italic"
            >
              {renderInlineMarkdown(line.slice(2))}
            </blockquote>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-2 shrink-0" aria-hidden="true" />
              <div className="flex-1">{renderInlineMarkdown(line.slice(2))}</div>
            </div>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

function AssistantMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="11" fill="#0F3D22" />
      <path
        d="M10.5 14.5C10.5 12.6 12.1 11.5 14.4 11.5H18.8V14.2H14.6C13.7 14.2 13.3 14.6 13.3 15.2C13.3 15.8 13.8 16.1 14.9 16.4L16.5 16.8C18.7 17.4 19.7 18.6 19.7 20.5C19.7 22.8 18 24.3 15.2 24.3H10.5V21.5H15.1C16.2 21.5 16.8 21.1 16.8 20.4C16.8 19.8 16.3 19.4 15.1 19.1L13.6 18.7C11.5 18.1 10.5 16.8 10.5 14.5Z"
        fill="#FFFFFF"
      />
      <rect x="22.4" y="21.5" width="3.2" height="7" rx="1.2" fill="#2E9E5B" />
      <rect x="27.2" y="16.5" width="3.2" height="12" rx="1.2" fill="#6FCF97" />
      <rect x="32.0" y="11.5" width="3.2" height="17" rx="1.2" fill="#C7F0D6" />
      <rect x="10.5" y="26.5" width="9.2" height="2" rx="1" fill="#2E9E5B" />
    </svg>
  );
}

export default function AssistantPage() {
  const location = useLocation();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [rateError, setRateError] = useState("");
  const [openSources, setOpenSources] = useState<Record<number, boolean>>({});
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const timestampsRef = useRef<number[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const prefillHandledRef = useRef<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns]);

  useEffect(() => {
    const state = location.state as { prefill?: string } | null;
    if (state?.prefill && prefillHandledRef.current !== state.prefill) {
      prefillHandledRef.current = state.prefill;
      setInput(state.prefill.slice(0, MAX_CHARS));
      inputRef.current?.focus();
    }
  }, [location.state]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || streaming) return;
    if (text.length > MAX_CHARS) {
      setRateError(`Panjang pesan maksimal ${MAX_CHARS.toLocaleString("id-ID")} karakter.`);
      return;
    }

    const now = Date.now();
    timestampsRef.current = timestampsRef.current.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (timestampsRef.current.length >= RATE_LIMIT_COUNT) {
      setRateError("Batas 20 pesan per 10 menit tercapai. Tunggu sebentar.");
      return;
    }
    timestampsRef.current.push(now);
    setRateError("");
    setInput("");

    const nextTurns: ChatTurn[] = [
      ...turns,
      { role: "user", content: text },
      { role: "assistant", content: "" },
    ];
    setTurns(nextTurns);
    setStreaming(true);

    try {
      const payload = nextTurns.slice(0, -1).map((t) => ({ role: t.role, content: t.content }));
      await api.streamChat(
        payload,
        (chunk) => {
          setTurns((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last && last.role === "assistant") {
              copy[copy.length - 1] = { ...last, content: last.content + chunk };
            }
            return copy;
          });
        },
        (meta) => {
          setTurns((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last && last.role === "assistant") {
              copy[copy.length - 1] = {
                ...last,
                sources: meta.sources || [],
                errorNote: meta.error_note,
              };
            }
            return copy;
          });
        },
      );
    } catch (err) {
      setTurns((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = {
          role: "assistant",
          content: err instanceof Error ? err.message : "Gagal menghubungi server asisten.",
        };
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // ignore clipboard permission fallback
    }
  };

  const handleDownloadTranscript = () => {
    if (turns.length === 0) return;
    const lines = [
      "# Transkrip Percakapan Asisten AI Stunting Insight",
      "",
      ...turns.flatMap((t, idx) => [
        `## ${idx + 1}. ${t.role === "user" ? "Pengguna" : "Asisten AI"}`,
        "",
        t.content,
        "",
      ]),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "transkrip_asisten_stunting_insight.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PageTransition>
      <GlassCard className="flex flex-col h-[calc(100dvh-92px)] lg:h-[calc(100dvh-104px)] min-h-[420px] max-h-[840px] overflow-hidden">
        {/* Compact Frosted Header */}
        <header className="px-4 sm:px-5 py-3 border-b border-emerald-950/[0.08] bg-white/75 backdrop-blur-xl flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <AssistantMark size={36} />
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-zinc-950 tracking-tight truncate">
                Asisten AI
              </h1>
              <Badge variant="emerald">RAG · Gemini</Badge>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadTranscript}
              disabled={turns.length === 0}
              aria-label="Unduh transkrip Markdown"
              className="min-h-[42px] sm:min-h-[36px] px-3.5 rounded-full bg-white/80 border border-emerald-950/10 hover:border-brand-500/45 hover:bg-brand-50 text-zinc-800 hover:text-brand-900 font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-all"
            >
              <DownloadSimple size={15} weight="bold" aria-hidden="true" />
              <span className="hidden sm:inline">Unduh (.md)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTurns([]);
                setOpenSources({});
                setRateError("");
                inputRef.current?.focus();
              }}
              disabled={turns.length === 0 || streaming}
              aria-label="Reset percakapan"
              className="min-h-[42px] sm:min-h-[36px] px-3.5 rounded-full bg-white/80 border border-emerald-950/10 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 text-zinc-800 font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 transition-all"
            >
              <Trash size={15} weight="bold" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </header>

        {/* Main Chat Canvas */}
        <div
          aria-live="polite"
          className="flex-1 overflow-y-auto px-3 sm:px-6 py-5 sm:py-6 bg-gradient-to-b from-white/30 to-brand-50/45 flex flex-col"
        >
          {turns.length === 0 ? (
            <div className="my-auto w-full max-w-[720px] mx-auto py-2 space-y-5">
              <div className="text-center">
                <h2 className="text-xl sm:text-2xl font-extrabold text-zinc-950 tracking-tight">
                  Mulai Analisis
                </h2>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                {PROMPT_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.title}
                      type="button"
                      disabled={streaming}
                      onClick={() => void sendMessage(card.prompt)}
                      className="group text-left rounded-2xl glass-card glass-card-hover p-4 flex items-start gap-3.5 disabled:opacity-50"
                    >
                      <span className="w-9 h-9 rounded-xl bg-brand-100/90 group-hover:bg-brand-800 text-brand-900 group-hover:text-white flex items-center justify-center shrink-0 transition-colors mt-0.5">
                        <Icon size={18} weight="bold" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-zinc-950 group-hover:text-brand-900 flex items-center justify-between gap-2">
                          <span className="truncate">{card.title}</span>
                          <ArrowRight
                            size={14}
                            weight="bold"
                            className="text-zinc-400 group-hover:text-brand-800 group-hover:translate-x-0.5 transition-transform shrink-0"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5 truncate">{card.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[740px] mx-auto space-y-5">
              {turns.map((turn, idx) => {
                const isUser = turn.role === "user";
                const isLastStreaming = streaming && idx === turns.length - 1;
                return (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className={`flex gap-2 sm:gap-3 ${isUser ? "justify-end" : "justify-start items-start"}`}
                  >
                    {!isUser && (
                      <span className="hidden sm:inline-flex shrink-0">
                        <AssistantMark size={30} />
                      </span>
                    )}

                    <div className={`min-w-0 ${isUser ? "max-w-[90%] sm:max-w-[78%]" : "flex-1 max-w-full sm:max-w-[90%]"}`}>
                      {isUser ? (
                        <div className="rounded-2xl rounded-tr-sm bg-gradient-to-br from-[#1F6B3B] to-[#0F3D22] text-white px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-[0_8px_22px_-8px_rgba(15,61,34,0.45)]">
                          {turn.content}
                        </div>
                      ) : (
                        <div className="rounded-2xl rounded-tl-sm bg-white/88 backdrop-blur-md border border-emerald-950/[0.09] px-4 py-3.5 shadow-[0_4px_18px_-6px_rgba(15,61,34,0.08)]">
                          {turn.content ? (
                            <FormattedMessage content={turn.content} />
                          ) : isLastStreaming ? (
                            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500 py-1">
                              <SpinnerGap size={15} className="animate-spin text-brand-700" aria-hidden="true" />
                              <span>Menyusun jawaban...</span>
                            </div>
                          ) : null}

                          {turn.content && !isLastStreaming && (
                            <div className="mt-3 pt-2.5 border-t border-emerald-950/[0.07] flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {turn.sources && turn.sources.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenSources((prev) => ({ ...prev, [idx]: !prev[idx] }))
                                    }
                                    className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-100/80 hover:bg-brand-100 border border-brand-500/30 text-xs font-bold text-brand-900 transition-colors"
                                  >
                                    <BookOpen size={14} weight="bold" aria-hidden="true" />
                                    <span>
                                      {openSources[idx]
                                        ? "Tutup sumber"
                                        : `${turn.sources.length} Sumber`}
                                    </span>
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleCopy(turn.content, idx)}
                                className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-zinc-500 hover:text-brand-900 hover:bg-brand-50 transition-colors"
                              >
                                {copiedIdx === idx ? (
                                  <>
                                    <Check size={14} weight="bold" className="text-brand-700" aria-hidden="true" />
                                    <span>Tersalin</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy size={14} aria-hidden="true" />
                                    <span>Salin</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}

                          <AnimatePresence>
                            {turn.sources && turn.sources.length > 0 && openSources[idx] && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                              >
                                <div className="mt-3 grid gap-2">
                                  {turn.sources.map((src, sIdx) => (
                                    <div
                                      key={sIdx}
                                      className="rounded-xl bg-white/80 border border-emerald-950/[0.08] p-3 text-xs space-y-1.5"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <strong className="text-zinc-950 leading-snug">{src.judul}</strong>
                                        <LabelBadge label={src.label} />
                                      </div>
                                      <p className="text-zinc-600 line-clamp-2 leading-relaxed">{src.teks}</p>
                                      <div className="flex items-center justify-between gap-2 text-[0.72rem] text-zinc-500">
                                        <span>
                                          {src.sumber}
                                          {typeof src.skor_kemiripan === "number"
                                            ? ` (${(src.skor_kemiripan * 100).toFixed(1)}%)`
                                            : ""}
                                        </span>
                                        {src.link && (
                                          <a
                                            href={src.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-0.5 font-bold text-brand-900 hover:underline"
                                          >
                                            Buka <ArrowUpRight size={12} aria-hidden="true" />
                                          </a>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Integrated Frosted Composer */}
        <div className="px-3 sm:px-6 pt-3 sm:pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white/80 backdrop-blur-xl border-t border-emerald-950/[0.08] shrink-0">
          <div className="w-full max-w-[740px] mx-auto space-y-2">
            {rateError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50/95 border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-900 flex items-center gap-2"
              >
                <WarningCircle size={16} weight="bold" aria-hidden="true" />
                <span>{rateError}</span>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="flex items-end gap-2 rounded-2xl bg-white/85 border border-emerald-950/15 focus-within:border-brand-700 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-500/15 p-1.5 sm:p-2 transition-all"
            >
              <label htmlFor="assistant-chat-input" className="sr-only">
                Tulis pertanyaan untuk Asisten AI
              </label>
              <textarea
                ref={inputRef}
                id="assistant-chat-input"
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage(input);
                  }
                }}
                maxLength={MAX_CHARS}
                placeholder="Tanyakan performa model, stunting, atau /klasifikasi..."
                className="flex-1 min-h-[44px] max-h-32 bg-transparent px-2.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 resize-none focus:outline-none"
              />
              <button
                type="submit"
                disabled={streaming || !input.trim()}
                aria-label="Kirim pesan"
                className="min-h-[44px] min-w-[44px] px-4 rounded-xl emerald-btn-glow text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-45 transition-all active:scale-[0.98] shrink-0"
              >
                {streaming ? (
                  <SpinnerGap size={17} className="animate-spin" aria-hidden="true" />
                ) : (
                  <PaperPlaneRight size={17} weight="bold" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{streaming ? "Mengirim" : "Kirim"}</span>
              </button>
            </form>
          </div>
        </div>
      </GlassCard>
    </PageTransition>
  );
}
