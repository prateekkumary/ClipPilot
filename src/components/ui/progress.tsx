import { cn } from "@/lib/utils";

export function Progress({
  value,
  className,
  indicatorClassName,
}: {
  value: number;
  className?: string;
  indicatorClassName?: string;
}) {
  return (
    <div
      className={cn("h-1.5 overflow-hidden rounded-full bg-white/7", className)}
    >
      <div
        className={cn(
          "h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400 transition-all duration-700",
          indicatorClassName,
        )}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
