import { Play } from "lucide-react";
import { cn } from "@/lib/utils";

export function VideoThumbnail({
  accent,
  duration,
  className,
  showPlay = true,
}: {
  accent: string;
  duration?: string;
  className?: string;
  showPlay?: boolean;
}) {
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl bg-gradient-to-br",
        accent,
        className,
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,.3),transparent_25%),linear-gradient(120deg,transparent_30%,rgba(0,0,0,.2))]" />
      <div className="absolute -bottom-[25%] -right-[5%] size-[75%] rounded-full border-[14px] border-white/15" />
      <div className="absolute -left-[10%] top-[18%] h-[18%] w-[60%] rotate-[-8deg] rounded-full bg-white/15 blur-sm" />
      {showPlay && (
        <span className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/35 text-white opacity-0 backdrop-blur transition group-hover:opacity-100">
          <Play className="ml-0.5 size-3.5 fill-white" />
        </span>
      )}
      {duration && (
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[8px] font-semibold text-white backdrop-blur">
          {duration}
        </span>
      )}
    </div>
  );
}
