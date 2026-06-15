import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "neutral" | "success" | "warning" | "purple" | "blue" | "danger";

const variants: Record<BadgeVariant, string> = {
  neutral: "border-white/10 bg-white/5 text-slate-400",
  success: "border-emerald-400/15 bg-emerald-400/10 text-emerald-300",
  warning: "border-amber-400/15 bg-amber-400/10 text-amber-300",
  purple: "border-violet-400/15 bg-violet-400/10 text-violet-300",
  blue: "border-sky-400/15 bg-sky-400/10 text-sky-300",
  danger: "border-rose-400/15 bg-rose-400/10 text-rose-300",
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
