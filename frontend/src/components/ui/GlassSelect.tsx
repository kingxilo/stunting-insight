import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CaretDown, Check } from "@phosphor-icons/react";

export interface GlassSelectOption<T extends string | number> {
  value: T;
  label: string;
}

interface GlassSelectProps<T extends string | number> {
  value: T;
  options: ReadonlyArray<GlassSelectOption<T>>;
  onChange: (value: T) => void;
  ariaLabel: string;
  align?: "left" | "right";
  className?: string;
}

export function GlassSelect<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
  align = "left",
  className = "",
}: GlassSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(() =>
    Math.max(0, options.findIndex((o) => o.value === value)),
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listboxId = useId();

  const selectedOption = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    const idx = options.findIndex((o) => o.value === value);
    if (idx >= 0) setActiveIdx(idx);
  }, [value, options]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [open]);

  const selectByIndex = (idx: number) => {
    const target = options[idx];
    if (!target) return;
    onChange(target.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIdx((i) => (i + 1) % options.length);
      }
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIdx((i) => (i - 1 + options.length) % options.length);
      }
      return;
    }
    if (e.key === "Home" && open) {
      e.preventDefault();
      setActiveIdx(0);
      return;
    }
    if (e.key === "End" && open) {
      e.preventDefault();
      setActiveIdx(options.length - 1);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        selectByIndex(activeIdx);
      }
    }
  };

  return (
    <div ref={containerRef} className={`relative min-w-0 ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={`w-full min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-between gap-2.5 transition-all duration-150 ${
          open
            ? "bg-white border-brand-700 text-brand-900 ring-2 ring-brand-500/25 shadow-[0_8px_20px_-8px_rgba(31,107,59,0.28)]"
            : "bg-white/85 hover:bg-white border-[#7C8F84] hover:border-brand-700 text-zinc-950 shadow-[0_1px_2px_rgba(15,61,34,0.04)]"
        }`}
      >
        <span className="truncate">{selectedOption?.label ?? ""}</span>
        <CaretDown
          size={14}
          weight="bold"
          className={`shrink-0 text-brand-800 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute top-[calc(100%+6px)] ${
              align === "right" ? "right-0" : "left-0"
            } z-50 min-w-full w-max max-w-[260px] max-h-[260px] overflow-y-auto rounded-2xl bg-white/95 backdrop-blur-2xl border border-emerald-950/12 shadow-[0_20px_44px_-12px_rgba(15,61,34,0.22),0_0_24px_-6px_rgba(46,158,91,0.16)] p-1.5 space-y-0.5`}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === activeIdx;
              return (
                <li key={String(opt.value)} role="none">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => selectByIndex(idx)}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-3 transition-colors ${
                      isSelected
                        ? "bg-brand-100/95 text-brand-900 font-bold"
                        : isHighlighted
                          ? "bg-brand-50/90 text-brand-900 font-semibold"
                          : "text-zinc-800 font-medium hover:bg-brand-50/80 hover:text-brand-900"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <Check size={14} weight="bold" className="shrink-0 text-brand-700" aria-hidden="true" />
                    )}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
