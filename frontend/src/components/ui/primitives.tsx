import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx(
        "rounded-[22px] bg-white border border-zinc-200/90 shadow-[0_1px_2px_rgba(15,61,34,0.03),0_12px_32px_-16px_rgba(15,61,34,0.1)]",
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
      className={cx("text-xl sm:text-[1.4rem] font-extrabold tracking-[-0.02em] text-zinc-950", className)}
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

type BadgeVariant = "emerald" | "subtle" | "amber" | "rose" | "dark";

const BADGE_STYLES: Record<BadgeVariant, string> = {
  emerald: "bg-[#E6F5EC] text-[#0F3D22] border-[#2E9E5B]/30",
  subtle: "bg-zinc-100 text-zinc-700 border-zinc-200",
  amber: "bg-amber-50 text-amber-900 border-amber-200/80",
  rose: "bg-rose-50 text-rose-900 border-rose-200/80",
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
    "bg-[#0F3D22] hover:bg-[#17552E] text-white shadow-[0_8px_20px_-6px_rgba(15,61,34,0.42)] hover:shadow-[0_12px_26px_-6px_rgba(15,61,34,0.5)]",
  secondary:
    "bg-white hover:bg-zinc-50 text-zinc-900 border border-zinc-300 shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
  ghost: "bg-transparent hover:bg-zinc-100 text-zinc-700 hover:text-zinc-950",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "min-h-[38px] px-3.5 text-xs",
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
        "inline-flex items-center justify-center gap-2 rounded-full font-bold transition-all duration-200 disabled:opacity-55 active:scale-[0.98]",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className
      )}
      {...props}
    />
  );
}
