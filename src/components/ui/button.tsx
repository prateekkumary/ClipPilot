import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger";
type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-white text-slate-950 shadow-[0_8px_30px_rgba(255,255,255,0.12)] hover:bg-violet-50",
  secondary:
    "bg-violet-500 text-white shadow-[0_8px_30px_rgba(124,58,237,0.28)] hover:bg-violet-400",
  ghost: "bg-transparent text-slate-300 hover:bg-white/7 hover:text-white",
  outline:
    "border border-white/12 bg-white/[0.03] text-slate-200 hover:border-white/20 hover:bg-white/[0.07]",
  danger:
    "border border-rose-500/20 bg-rose-500/10 text-rose-300 hover:bg-rose-500/15",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 rounded-xl px-3.5 text-xs",
  md: "h-11 rounded-xl px-4 text-sm",
  lg: "h-12 rounded-2xl px-5 text-sm",
  icon: "size-10 rounded-xl p-0",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      asChild = false,
      type = "button",
      ...props
    },
    ref,
  ) => {
    const Component = asChild ? Slot : "button";
    return (
      <Component
        ref={ref}
        {...(!asChild ? { type } : {})}
        className={cn(
          "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 font-semibold transition-all duration-200 outline-none disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
          variants[variant],
          sizes[size],
          className,
        )}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";
