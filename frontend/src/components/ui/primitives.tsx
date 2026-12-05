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
        "min-w-0 rounded-[22px] glass-card ring-1 ring-emerald-950/[0.05]",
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
        "min-w-0 rounded-[22px] glass-emerald-card text-white transition-all duration-200",
        interactive &&
          "hover:-translate-y-0.5 hover:shadow-[0_22px_48px_-14px_rgba(15,61,34,0.52),0_0_34px_-4px_rgba(76,195,125,0.42)]",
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
      className={cx(
        "min-w-0 rounded-[24px] glass-card ring-1 ring-emerald-950/[0.05]",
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

export function Separator({ className }: { className?: string }) {
  return <div role="separator" className={cx("h-px w-full bg-emerald-950/[0.08]", className)} />;
}

type BadgeVariant = "emerald" | "subtle" | "amber" | "rose" | "dark";

const BADGE_STYLES: Record<BadgeVariant, string> = {
  emerald:
    "bg-gradient-to-b from-[#EDFBF3]/95 to-[#D5F2E2]/88 text-[#0F3D22] border-[#2E9E5B]/35 shadow-[0_4px_14px_-6px_rgba(31,107,59,0.28),inset_0_1px_0_rgba(255,255,255,0.92)]",
  subtle:
    "bg-gradient-to-b from-white/95 to-[#EFF5F1]/88 text-zinc-800 border-emerald-950/12 shadow-[0_4px_12px_-6px_rgba(15,61,34,0.12),inset_0_1px_0_rgba(255,255,255,0.95)]",
  amber:
    "bg-gradient-to-b from-[#FFFDF2]/95 to-[#FDEEC8]/90 text-[#78350F] border-[#D97706]/35 shadow-[0_4px_14px_-6px_rgba(180,83,9,0.24),inset_0_1px_0_rgba(255,255,255,0.92)]",
  rose:
    "bg-gradient-to-b from-[#FFF5F6]/95 to-[#FFE0E4]/90 text-[#881337] border-[#DC2626]/32 shadow-[0_4px_14px_-6px_rgba(185,28,28,0.22),inset_0_1px_0_rgba(255,255,255,0.92)]",
  dark: "bg-white/14 text-[#E3F7EB] border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]",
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
        "inline-flex items-center gap-1.5 rounded-full backdrop-blur-md border px-3 py-1 text-xs font-bold tracking-[-0.01em] whitespace-nowrap",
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
    "bg-white/85 backdrop-blur-md hover:bg-white text-zinc-900 border border-[#7C8F84] shadow-[0_2px_8px_rgba(15,61,34,0.05)] hover:border-brand-700 hover:text-brand-900",
  ghost: "bg-transparent hover:bg-brand-100/75 text-zinc-700 hover:text-brand-900",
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
        "inline-flex items-center justify-center gap-2 rounded-full font-bold transition-all duration-200 disabled:opacity-50 active:scale-[0.98]",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
      {...props}
    />
  );
}
