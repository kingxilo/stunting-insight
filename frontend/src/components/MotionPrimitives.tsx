import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowUpRight, WarningCircle } from "@phosphor-icons/react";
import type { PredictBlock } from "../lib/types";

export const LABEL_ORDER = ["beresiko stunting", "sehat", "stunting"] as const;

export const LABEL_META: Record<
  string,
  {
    display: string;
    bar: string;
    text: string;
    bg: string;
    border: string;
    grad: string;
    dotHalo: string;
    shadow: string;
  }
> = {
  sehat: {
    display: "Sehat",
    bar: "#1F6B3B",
    text: "#0F3D22",
    bg: "#E3F7EB",
    border: "rgba(46, 158, 91, 0.35)",
    grad: "linear-gradient(180deg, rgba(237, 251, 243, 0.96) 0%, rgba(213, 242, 226, 0.9) 100%)",
    dotHalo: "0 0 0 3px rgba(46, 158, 91, 0.22)",
    shadow: "0 4px 14px -6px rgba(31, 107, 59, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.92)",
  },
  "beresiko stunting": {
    display: "Beresiko Stunting",
    bar: "#D97706",
    text: "#78350F",
    bg: "#FEF3C7",
    border: "rgba(217, 119, 6, 0.35)",
    grad: "linear-gradient(180deg, rgba(255, 253, 242, 0.96) 0%, rgba(253, 238, 200, 0.92) 100%)",
    dotHalo: "0 0 0 3px rgba(217, 119, 6, 0.22)",
    shadow: "0 4px 14px -6px rgba(180, 83, 9, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.92)",
  },
  stunting: {
    display: "Stunting",
    bar: "#DC2626",
    text: "#881337",
    bg: "#FEE2E2",
    border: "rgba(220, 38, 38, 0.32)",
    grad: "linear-gradient(180deg, rgba(255, 245, 246, 0.96) 0%, rgba(255, 224, 228, 0.92) 100%)",
    dotHalo: "0 0 0 3px rgba(220, 38, 38, 0.2)",
    shadow: "0 4px 14px -6px rgba(185, 28, 28, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.92)",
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
          <div className="text-[1.06rem] font-extrabold tracking-tight text-zinc-950 leading-tight truncate">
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
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: MOTION_EASE } }}
      exit={{ opacity: 0, y: -4, transition: { duration: 0.14, ease: MOTION_EASE } }}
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
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.34, delay, ease: MOTION_EASE }}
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
    const duration = 560;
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
    bar: "#1F6B3B",
    text: "#0F3D22",
    bg: "#E3F7EB",
    border: "rgba(46, 158, 91, 0.35)",
    grad: "linear-gradient(180deg, rgba(237, 251, 243, 0.96) 0%, rgba(213, 242, 226, 0.9) 100%)",
    dotHalo: "0 0 0 3px rgba(46, 158, 91, 0.22)",
    shadow: "0 4px 14px -6px rgba(31, 107, 59, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.92)",
  };
  return (
    <span
      className="inline-flex items-center gap-2 px-3 py-1 rounded-full backdrop-blur-md text-xs font-bold tracking-[-0.01em] whitespace-nowrap"
      style={{
        background: meta.grad,
        color: meta.text,
        border: `1px solid ${meta.border}`,
        boxShadow: meta.shadow,
      }}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: meta.bar, boxShadow: meta.dotHalo }}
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
      className="min-w-0 glass-card rounded-2xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
        <strong className="text-[0.92rem] font-bold text-zinc-950">{title}</strong>
        <LabelBadge label={block.label} />
      </div>
      <div className="text-xs text-[#525E57] mb-3.5">{block.score_type}</div>
      <div className="space-y-2.5">
        {LABEL_ORDER.map((cls) => {
          const pct = (block.scores[cls] ?? 0) * 100;
          const meta = LABEL_META[cls];
          return (
            <div key={cls}>
              <div className="flex justify-between text-xs font-semibold text-zinc-800 mb-1">
                <span>{meta.display}</span>
                <span className="font-mono-num text-zinc-950">{pct.toFixed(1)}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#E8F0EB] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  transition={{ duration: 0.48, ease: MOTION_EASE }}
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

export function SkeletonCard({
  className = "h-36",
  label = "Memuat data analisis...",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      className={`rounded-2xl glass-card p-5 animate-pulse motion-reduce:animate-none ${className}`}
      role="status"
      aria-busy="true"
    >
      <span className="text-xs font-semibold text-[#525E57] block mb-3">{label}</span>
      <div className="h-7 w-24 bg-[#E4EFE8] rounded-lg mb-3" aria-hidden="true" />
      <div className="h-3 w-44 bg-[#EDF4F0] rounded" aria-hidden="true" />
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
    <div className="rounded-2xl glass-card border-dashed border-[#7C8F84] p-8 text-center">
      <div className="text-base font-bold text-zinc-950 mb-1">{title}</div>
      <p className="text-sm text-zinc-600 max-w-md mx-auto mb-4">{description}</p>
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
      className="rounded-2xl bg-rose-50 border border-rose-300 p-4 flex items-start gap-3 text-rose-900"
    >
      <WarningCircle size={22} weight="bold" className="shrink-0 mt-0.5 text-rose-700" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <div className="font-bold text-sm mb-0.5">Gagal memuat data</div>
        <p className="text-xs text-rose-800">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 min-h-[44px] rounded-[10px] bg-rose-700 text-white font-semibold text-xs hover:bg-rose-800 transition-colors shrink-0"
        >
          Coba Lagi
        </button>
      )}
    </div>
  );
}

export function SiteFooter({ disclaimer }: { disclaimer?: string }) {
  void disclaimer;
  return (
    <footer className="mt-8 rounded-2xl glass-card px-4 py-3 text-xs text-zinc-700 flex flex-wrap items-center justify-between gap-2.5">
      <span className="font-medium">Klasifikasi teks artikel, bukan diagnosis klinis</span>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
        <a
          href="https://www.unicef.org"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-0 text-brand-900 hover:text-brand-700 hover:underline"
        >
          UNICEF <ArrowUpRight size={12} aria-hidden="true" />
        </a>
        <a
          href="https://www.who.int"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-0 text-brand-900 hover:text-brand-700 hover:underline"
        >
          WHO <ArrowUpRight size={12} aria-hidden="true" />
        </a>
        <a
          href="https://www.kemkes.go.id"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-0 text-brand-900 hover:text-brand-700 hover:underline"
        >
          Kemenkes RI <ArrowUpRight size={12} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
