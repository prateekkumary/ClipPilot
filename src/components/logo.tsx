import Link from "next/link";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({
  href = "/",
  compact = false,
  className,
}: {
  href?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-2.5 font-bold tracking-tight text-white",
        className,
      )}
    >
      <span className="relative grid size-8 place-items-center overflow-hidden rounded-[10px] bg-gradient-to-br from-violet-500 via-indigo-500 to-sky-400 shadow-[0_0_24px_rgba(139,92,246,0.35)]">
        <Sparkles className="size-4 text-white" strokeWidth={2.4} />
        <span className="absolute inset-0 bg-gradient-to-tr from-transparent to-white/25 opacity-0 transition group-hover:opacity-100" />
      </span>
      {!compact && (
        <span className="text-[17px]">
          ClipFlow <span className="text-violet-400">AI</span>
        </span>
      )}
    </Link>
  );
}
