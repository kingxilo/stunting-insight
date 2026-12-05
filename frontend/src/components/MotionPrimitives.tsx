import { useEffect, useId, useRef, useState, type ReactNode } from "react";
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

export function BrandMark({
  size = 40,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Logo Stunting Insight"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="4" y1="2" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#27874E" />
          <stop offset="52%" stopColor="#114C29" />
          <stop offset="100%" stopColor="#072112" />
        </linearGradient>
        <radialGradient
          id={`${uid}-glow`}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(32 12) rotate(135) scale(26)"
        >
          <stop offset="0%" stopColor="#7EE8A8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#2E9E5B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-rim`} x1="6" y1="2" x2="38" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
          <stop offset="45%" stopColor="#6FCF97" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id={`${uid}-leaf`} x1="11" y1="31" x2="31" y2="11" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4CC37D" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#A7F3C5" stopOpacity="0.42" />
        </linearGradient>
        <linearGradient id={`${uid}-curve`} x1="11" y1="31" x2="33" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9DF0BF" />
          <stop offset="55%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="42" height="42" rx="12" fill={`url(#${uid}-bg)`} />
      <rect x="1" y="1" width="42" height="42" rx="12" fill={`url(#${uid}-glow)`} />
      <rect x="1.6" y="1.6" width="40.8" height="40.8" rx="11.4" stroke={`url(#${uid}-rim)`} strokeWidth="1.2" />
      <path
        d="M11.5 30.2C12.2 21.4 18.8 14.3 29.8 11.8C28.2 21.2 22.8 28 14 31.4C12.7 31.9 11.4 31.3 11.5 30.2Z"
        fill={`url(#${uid}-leaf)`}
      />
      <path
        d="M11.8 30.8C16.2 29.1 18.8 24.4 22.2 21.2C25.2 18.4 28.4 16.9 32.2 13.2"
        stroke={`url(#${uid}-curve)`}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M13 33.4H29.5" stroke="#6FCF97" strokeOpacity="0.38" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="32.2" cy="13.2" r="4.6" fill="#7EE8A8" fillOpacity="0.28" />
      <circle cx="32.2" cy="13.2" r="2.3" fill="#FFFFFF" />
    </svg>
  );
}

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="group flex items-center gap-2.5 select-none">
      <div className="rounded-[12px] shadow-[0_6px_16px_-6px_rgba(15,61,34,0.42)] transition-transform duration-200 group-hover:scale-[1.04]">
        <BrandMark size={compact ? 34 : 38} />
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="text-[1.05rem] font-extrabold tracking-[-0.025em] text-zinc-950 leading-tight truncate">
            Stunting <span className="text-brand-700">Insight</span>
          </div>
          <div className="text-[0.7rem] font-semibold text-[#525E57] leading-tight">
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
      initial={{ opacity: 0, y: 18, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.52, delay, ease: MOTION_EASE }}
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
