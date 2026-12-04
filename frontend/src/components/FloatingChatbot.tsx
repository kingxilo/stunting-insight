import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  ArrowsOutSimple,
  BookOpen,
  ChatsCircle,
  PaperPlaneRight,
  SpinnerGap,
  Trash,
  X,
} from "@phosphor-icons/react";
import { api } from "../lib/api";
import type { ChatTurn } from "../lib/types";

const QUICK_CHIPS = [
  "Model mana yang lebih baik dan kenapa?",
  "Kenapa kelas stunting paling sulit diprediksi?",
  "Cari artikel WHO berlabel stunting",
];

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-bold text-[#111827]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 rounded bg-[#F1F7F3] border border-[#D5DDD8] text-[#0F3D22] font-mono text-[0.82em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function QuickFormattedMessage({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="space-y-1.5 text-[0.84rem] leading-relaxed text-[#111827]">
      {lines.map((raw, idx) => {
        const line = raw.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }
        if (line.startsWith("### ")) {
          return (
            <div key={idx} className="font-extrabold text-[#0F3D22] pt-0.5">
              {renderInlineMarkdown(line.slice(4))}
            </div>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <div key={idx} className="font-extrabold text-[#0F3D22] text-sm pt-0.5">
              {renderInlineMarkdown(line.slice(3))}
            </div>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2E9E5B] mt-2 shrink-0" aria-hidden="true" />
              <div className="flex-1">{renderInlineMarkdown(line.slice(2))}</div>
            </div>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

export function FloatingChatbot() {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [openSources, setOpenSources] = useState<Record<number, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, open]);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const raf = requestAnimationFrame(() => inputRef.current?.focus());
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") setOpen(false);
      };
      window.addEventListener("keydown", onKey);
      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("keydown", onKey);
      };
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  if (location.pathname === "/asisten") return null;

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || streaming) return;
    setInput("");
    const nextTurns: ChatTurn[] = [...turns, { role: "user", content: clean }, { role: "assistant", content: "" }];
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
              copy[copy.length - 1] = { ...last, sources: meta.sources || [], errorNote: meta.error_note };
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
          content: err instanceof Error ? err.message : "Terjadi kesalahan saat menghubungi asisten.",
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

  return (
    <>
      <motion.button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.97 }}
        aria-expanded={open}
        aria-controls="floating-chatbot-dialog"
        className="fixed right-4 bottom-4 sm:right-5 sm:bottom-5 z-[950] w-[52px] h-[52px] sm:w-auto sm:h-auto sm:min-h-[48px] sm:px-5 rounded-full bg-gradient-to-br from-[#1F6B3B] to-[#0F3D22] text-white font-bold text-sm shadow-lg hover:shadow-xl border border-[#092414] inline-flex items-center justify-center gap-2.5 transition-shadow"
        aria-label="Buka panel cepat Chatbot AI"
      >
        <ChatsCircle size={22} weight="bold" aria-hidden="true" />
        <span className="hidden sm:inline">Tanya Chatbot AI</span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[1060] bg-[#0F172A]/35 flex justify-end"
            onClick={() => setOpen(false)}
          >
            <motion.section
              id="floating-chatbot-dialog"
              initial={{ x: 420 }}
              animate={{ x: 0 }}
              exit={{ x: 420 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Panel cepat Asisten AI Stunting Insight"
              className="w-full max-w-[420px] h-[100dvh] bg-white border-l border-[#D5DDD8] shadow-2xl flex flex-col"
            >
              <div className="px-4 py-3.5 border-b border-[#D5DDD8] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-[#111827]">Asisten Stunting Insight</div>
                  <div className="text-xs text-[#4B5563] truncate">
                    Tanya metrik model &amp; artikel stunting
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {turns.length > 0 && !streaming && (
                    <button
                      type="button"
                      onClick={() => {
                        setTurns([]);
                        setOpenSources({});
                      }}
                      title="Hapus percakapan"
                      aria-label="Hapus percakapan cepat"
                      className="w-10 h-10 rounded-lg text-[#4B5563] hover:bg-[#FEF2F2] hover:text-[#991B1B] flex items-center justify-center transition-colors"
                    >
                      <Trash size={17} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate("/asisten");
                    }}
                    title="Buka halaman penuh Asisten AI"
                    aria-label="Buka layar penuh Asisten AI"
                    className="w-10 h-10 rounded-lg text-[#4B5563] hover:bg-[#F1F7F3] hover:text-[#0F3D22] flex items-center justify-center transition-colors"
                  >
                    <ArrowsOutSimple size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Tutup panel cepat chatbot"
                    className="w-10 h-10 rounded-lg text-[#4B5563] hover:bg-[#F4F6F5] flex items-center justify-center transition-colors"
                  >
                    <X size={19} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div ref={scrollRef} aria-live="polite" className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F4F6F5]">
                {turns.length === 0 ? (
                  <div className="rounded-xl bg-white border border-[#D5DDD8] p-4 space-y-3">
                    <div className="text-sm font-bold text-[#111827]">
                      Tanyakan hasil model atau uji teks langsung
                    </div>
                    <p className="text-xs text-[#4B5563] leading-relaxed">
                      Angka diambil dari <code>metrics.json</code> dan potongan artikel dari dataset UNICEF, WHO, dan Kemenkes RI.
                    </p>
                    <div className="space-y-1.5">
                      {QUICK_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => void sendMessage(chip)}
                          className="w-full text-left text-xs font-semibold text-[#0F3D22] bg-[#F1F7F3] hover:bg-[#E6F5EC] border border-[#C6E6D2] rounded-lg px-3 py-2.5 transition-colors"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  turns.map((t, idx) => {
                    const hasSources = Boolean(t.sources && t.sources.length > 0);
                    const sourcesExpanded = Boolean(openSources[idx]);
                    return (
                      <div
                        key={idx}
                        className={`flex flex-col ${t.role === "user" ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                            t.role === "user"
                              ? "bg-[#1F6B3B] text-white whitespace-pre-wrap"
                              : "bg-white text-[#111827] border border-[#D5DDD8]"
                          }`}
                        >
                          {t.role === "user" ? (
                            t.content
                          ) : t.content ? (
                            <QuickFormattedMessage content={t.content} />
                          ) : streaming && idx === turns.length - 1 ? (
                            <span className="text-xs text-[#525E57]">Menyusun jawaban...</span>
                          ) : null}

                          {t.role === "assistant" && hasSources && (
                            <div className="mt-2.5 pt-2 border-t border-[#E5ECE8]">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenSources((prev) => ({ ...prev, [idx]: !prev[idx] }))
                                }
                                aria-expanded={sourcesExpanded}
                                className="inline-flex items-center gap-1.5 text-[0.72rem] font-bold text-[#0F3D22] hover:underline"
                              >
                                <BookOpen size={13} aria-hidden="true" />
                                <span>
                                  {sourcesExpanded ? "Sembunyikan" : "Lihat"} {t.sources?.length} sumber rujukan
                                </span>
                              </button>

                              {sourcesExpanded && (
                                <ul className="mt-2 space-y-1.5">
                                  {t.sources?.slice(0, 4).map((src, sIdx) => (
                                    <li
                                      key={sIdx}
                                      className="rounded-lg bg-[#F8FAF9] border border-[#E5ECE8] px-2.5 py-2 text-[0.72rem]"
                                    >
                                      <div className="font-bold text-[#111827] line-clamp-2">
                                        {src.judul}
                                      </div>
                                      <div className="flex items-center justify-between gap-2 mt-1 text-[#525E57]">
                                        <span className="truncate">{src.sumber}</span>
                                        {src.link && (
                                          <a
                                            href={src.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="shrink-0 font-bold text-[#0F3D22] hover:underline inline-flex items-center gap-0.5"
                                          >
                                            <span>Buka</span>
                                            <ArrowUpRight size={11} aria-hidden="true" />
                                          </a>
                                        )}
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSubmit}
                className="px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white border-t border-[#D5DDD8] flex items-center gap-2"
              >
                <label htmlFor="quick-chat-input" className="sr-only">
                  Ketik pertanyaan untuk Asisten AI
                </label>
                <input
                  ref={inputRef}
                  id="quick-chat-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={2000}
                  placeholder="Tulis pertanyaan atau /klasifikasi..."
                  className="flex-1 min-h-[44px] rounded-[10px] border border-[#85948B] px-3.5 text-sm text-[#111827] bg-white"
                />
                <button
                  type="submit"
                  disabled={streaming || !input.trim()}
                  aria-label="Kirim pesan"
                  className="w-11 h-11 rounded-[10px] bg-[#1F6B3B] hover:bg-[#0F3D22] text-white flex items-center justify-center disabled:opacity-50 transition-colors shrink-0"
                >
                  {streaming ? (
                    <SpinnerGap size={18} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <PaperPlaneRight size={18} weight="bold" aria-hidden="true" />
                  )}
                </button>
              </form>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
