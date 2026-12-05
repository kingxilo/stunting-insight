import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function GlassCard({
  interactive = false,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cx(
        "min-w-0 rounded-2xl glass-card",
        interactive && "glass-card-hover",
        className
      )}
      {...props}
    />
  );
}

export function GlassEmeraldCard({
  interactive = false,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cx(
        "min-w-0 rounded-2xl glass-emerald-card text-white transition-all duration-200",
        interactive && "hover:-translate-y-0.5",
        className
      )}
      {...props}
    />
  );
}

export function FeaturePageHeader({
  title,
  badge,
  action,
}: {
  title: string;
  badge?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
        <h1 className="text-[1.45rem] sm:text-[1.75rem] font-extrabold tracking-[-0.025em] text-zinc-950 leading-tight">
          {title}
        </h1>
        {badge}
      </div>
      {action && <div className="shrink-0 w-full sm:w-auto">{action}</div>}
    </div>
  );
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx("min-w-0 rounded-2xl glass-card", className)}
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
        "text-xl sm:text-[1.4rem] font-extrabold tracking-[-0.025em] text-zinc-950 leading-snug",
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
    <div className="inline-flex items-center gap-2 text-[0.72rem] font-bold tracking-[0.06em] text-brand-700 mb-1.5">
      <span className="font-mono-num text-brand-900">{index}</span>
      <span className="w-4 h-px bg-brand-700/40" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function Separator({ className }: { className?: string }) {
  return <div role="separator" className={cx("h-px w-full bg-[#D5E2DA]", className)} />;
}

type BadgeVariant = "emerald" | "subtle" | "amber" | "rose" | "dark";

const BADGE_STYLES: Record<BadgeVariant, string> = {
  emerald: "bg-brand-100 text-brand-900 border-brand-700/30",
  subtle: "bg-[#F1F6F3] text-zinc-800 border-[#B8CAC0]",
  amber: "bg-amber-50 text-amber-900 border-amber-300",
  rose: "bg-rose-50 text-rose-900 border-rose-300",
  dark: "bg-white/15 text-[#E3F7EB] border-white/25",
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
        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[0.74rem] font-semibold tracking-tight whitespace-nowrap",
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
  primary: "emerald-btn-glow text-white",
  secondary:
    "bg-white hover:bg-brand-50 text-zinc-900 border border-[#7C8F84] hover:border-brand-700 hover:text-brand-900",
  ghost: "bg-transparent hover:bg-brand-100 text-zinc-700 hover:text-brand-900",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "min-h-[44px] sm:min-h-[40px] px-4 text-xs",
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
        "inline-flex items-center justify-center gap-2 rounded-[10px] font-bold transition-all duration-150 disabled:opacity-50 active:scale-[0.98]",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
      {...props}
    />
  );
}
