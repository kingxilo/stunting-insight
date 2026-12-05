import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx(
        "rounded-[24px] bg-white border border-zinc-200/85 ring-1 ring-inset ring-black/[0.02] shadow-card",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("flex flex-col space-y-1.5", className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cx(
        "text-xl sm:text-[1.45rem] font-extrabold tracking-[-0.025em] text-zinc-950 leading-snug",
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cx("text-sm text-zinc-600 leading-relaxed", className)} {...props} />;
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("pt-0", className)} {...props} />;
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("flex items-center", className)} {...props} />;
}

export function SectionKicker({ index, label }: { index: string; label: string }) {
  return (
    <div className="inline-flex items-center gap-2 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-brand-700 mb-1.5">
      <span className="font-mono-num text-brand-900">{index}</span>
      <span className="w-4 h-px bg-brand-500/50" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function Separator({ className }: { className?: string }) {
  return <div role="separator" className={cx("h-px w-full bg-zinc-200/80", className)} />;
}

type BadgeVariant = "emerald" | "subtle" | "amber" | "rose" | "dark";

const BADGE_STYLES: Record<BadgeVariant, string> = {
  emerald: "bg-brand-100 text-brand-900 border-brand-500/30",
  subtle: "bg-zinc-100 text-zinc-700 border-zinc-200/90",
  amber: "bg-amber-50 text-amber-900 border-amber-200/90",
  rose: "bg-rose-50 text-rose-900 border-rose-200/90",
  dark: "bg-white/12 text-[#C7F0D6] border-white/15",
};

export function Badge({
  variant = "subtle",
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.72rem] font-semibold tracking-tight whitespace-nowrap",
        BADGE_STYLES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-b from-brand-800 to-brand-900 hover:from-brand-700 hover:to-brand-900 text-white ring-1 ring-inset ring-white/15 shadow-[0_8px_20px_-6px_rgba(15,61,34,0.45)] hover:shadow-[0_12px_26px_-6px_rgba(15,61,34,0.55)]",
  secondary:
    "bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-200/95 shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-zinc-300",
  ghost: "bg-transparent hover:bg-brand-100/70 text-zinc-700 hover:text-brand-900",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "min-h-[40px] px-4 text-xs",
  md: "min-h-[44px] px-5 text-sm",
  lg: "min-h-[48px] px-6 text-sm",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-full font-bold transition-all duration-200 disabled:opacity-50 active:scale-[0.98]",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
      {...props}
    />
  );
}
