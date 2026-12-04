import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowUpRight, WarningCircle } from "@phosphor-icons/react";
import type { PredictBlock } from "../lib/types";

export const LABEL_ORDER = ["beresiko stunting", "sehat", "stunting"] as const;

export const LABEL_META: Record<
  string,
  { display: string; bar: string; text: string; bg: string; border: string }
> = {
  sehat: {
    display: "Sehat",
    bar: "#2E9E5B",
    text: "#14532D",
    bg: "#E6F5EC",
    border: "rgba(46, 158, 91, 0.35)",
  },
  "beresiko stunting": {
    display: "Beresiko Stunting",
    bar: "#D97706",
    text: "#92400E",
    bg: "#FEF3C7",
    border: "rgba(217, 119, 6, 0.35)",
  },
  stunting: {
    display: "Stunting",
    bar: "#DC2626",
    text: "#991B1B",
    bg: "#FEE2E2",
    border: "rgba(220, 38, 38, 0.35)",
  },
};

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 32 : 38}
        height={compact ? 32 : 38}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Logo Stunting Insight"
        className="shrink-0"
      >
        <rect width="40" height="40" rx="10" fill="#0F3D22" />
        <path
          d="M10.5 14.5C10.5 12.6 12.1 11.5 14.4 11.5H18.8V14.2H14.6C13.7 14.2 13.3 14.6 13.3 15.2C13.3 15.8 13.8 16.1 14.9 16.4L16.5 16.8C18.7 17.4 19.7 18.6 19.7 20.5C19.7 22.8 18 24.3 15.2 24.3H10.5V21.5H15.1C16.2 21.5 16.8 21.1 16.8 20.4C16.8 19.8 16.3 19.4 15.1 19.1L13.6 18.7C11.5 18.1 10.5 16.8 10.5 14.5Z"
          fill="#FFFFFF"
        />
        <rect x="22.4" y="21.5" width="3.2" height="7" rx="1.2" fill="#2E9E5B" />
        <rect x="27.2" y="16.5" width="3.2" height="12" rx="1.2" fill="#6FCF97" />
        <rect x="32.0" y="11.5" width="3.2" height="17" rx="1.2" fill="#C7F0D6" />
        <rect x="10.5" y="26.5" width="9.2" height="2" rx="1" fill="#2E9E5B" />
      </svg>
      {!compact && (
        <div className="min-w-0">
          <div className="text-[1.08rem] font-extrabold tracking-tight text-[#111827] leading-tight truncate">
            Stunting Insight
          </div>
          <div className="text-[0.72rem] font-semibold text-[#525E57] leading-tight">
            Analitik Klasifikasi
          </div>
        </div>
      )}
    </div>
  );
}

export const MOTION_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: MOTION_EASE } }}
      exit={{ opacity: 0, y: -4, transition: { duration: 0.16, ease: MOTION_EASE } }}
    >
      {children}
    </motion.div>
  );
}

export function RevealOnScroll({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.38, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function CountUpNumber({
  value,
  decimals = 0,
  suffix = "",
  className = "",
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView || reduced) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 640;
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      setDisplay(value * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value, reduced]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString("id-ID");

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatted}
      {suffix}
    </span>
  );
}

export function LabelBadge({ label }: { label: string }) {
  const key = (label || "").trim().toLowerCase();
  const meta = LABEL_META[key] || {
    display: label,
    bar: "#2E9E5B",
    text: "#14532D",
    bg: "#E6F5EC",
    border: "rgba(46,158,91,0.35)",
  };
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] text-xs font-bold whitespace-nowrap"
      style={{
        backgroundColor: meta.bg,
        color: meta.text,
        border: `1px solid ${meta.border}`,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: meta.bar }}
        aria-hidden="true"
      />
      {meta.display}
    </span>
  );
}

export function ScoreBarList({
  title,
  block,
}: {
  title: string;
  block: PredictBlock;
}) {
  return (
    <div
      role="region"
      aria-label={`Hasil prediksi ${title}`}
      className="bg-zinc-50/80 border border-zinc-200/90 rounded-2xl p-4"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
        <strong className="text-[0.9rem] font-bold text-zinc-950">{title}</strong>
        <LabelBadge label={block.label} />
      </div>
      <div className="text-[0.72rem] text-zinc-500 mb-3">{block.score_type}</div>
      <div className="space-y-2.5">
        {LABEL_ORDER.map((cls) => {
          const pct = (block.scores[cls] ?? 0) * 100;
          const meta = LABEL_META[cls];
          return (
            <div key={cls}>
              <div className="flex justify-between text-xs font-semibold text-zinc-800 mb-1">
                <span>{meta.display}</span>
                <span className="font-mono-num text-zinc-900">{pct.toFixed(1)}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-zinc-200/80 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full rounded-full"
                  style={{ backgroundColor: meta.bar }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SkeletonCard({ className = "h-36" }: { className?: string }) {
  return (
    <div
      className={`rounded-2xl bg-white border border-[#D5DDD8] p-5 animate-pulse ${className}`}
      aria-busy="true"
      aria-label="Memuat data"
    >
      <div className="h-4 w-32 bg-[#E5ECE8] rounded mb-3" />
      <div className="h-8 w-24 bg-[#E5ECE8] rounded mb-3" />
      <div className="h-3 w-44 bg-[#EEF2F0] rounded" />
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white border border-[#D5DDD8] p-8 text-center">
      <div className="text-base font-bold text-[#111827] mb-1">{title}</div>
      <p className="text-sm text-[#4B5563] max-w-md mx-auto mb-4">{description}</p>
      {action}
    </div>
  );
}

export function ErrorStateCard({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl bg-[#FEE2E2] border border-[#DC2626]/30 p-5 flex items-start gap-3 text-[#991B1B]"
    >
      <WarningCircle size={22} weight="bold" className="shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <div className="font-bold text-sm mb-0.5">Gagal memuat data</div>
        <p className="text-sm">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3.5 py-2 min-h-[44px] rounded-[10px] bg-white text-[#991B1B] font-semibold text-xs border border-[#DC2626]/40 hover:bg-[#FEF2F2] transition-colors"
        >
          Coba Lagi
        </button>
      )}
    </div>
  );
}

export function SiteFooter({ disclaimer }: { disclaimer?: string }) {
  const text =
    disclaimer ||
    "Catatan Metodologi & Non-Medis: Model pada aplikasi ini dilatih menggunakan 5.290 potongan teks artikel kesehatan terkait pertumbuhan dan gizi anak (UNICEF, WHO, Kemenkes RI) untuk klasifikasi kategori sehat, beresiko stunting, dan stunting, bukan untuk diagnosis antropometri klinis.";
  return (
    <footer className="mt-10 rounded-2xl bg-white border border-[#D5DDD8] px-5 py-4 text-xs text-[#4B5563] flex flex-wrap items-center justify-between gap-3 leading-relaxed">
      <p className="max-w-4xl">
        <strong className="text-[#111827] font-semibold">{text}</strong>
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
        <span>Sumber:</span>
        <a
          href="https://www.unicef.org"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-[#0F3D22] hover:underline"
        >
          UNICEF <ArrowUpRight size={13} aria-hidden="true" />
        </a>
        <a
          href="https://www.who.int"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-[#0F3D22] hover:underline"
        >
          WHO <ArrowUpRight size={13} aria-hidden="true" />
        </a>
        <a
          href="https://www.kemkes.go.id"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-[#0F3D22] hover:underline"
        >
          Kemenkes RI <ArrowUpRight size={13} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
