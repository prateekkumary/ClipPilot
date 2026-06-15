"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  Command,
  CreditCard,
  LayoutDashboard,
  PlaySquare,
  Search,
  Settings,
  Sparkles,
  Unplug,
  Youtube,
} from "lucide-react";

const actions = [
  { label: "Go to dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Open video library", href: "/videos", icon: PlaySquare },
  { label: "Generate new clips", href: "/clips/generate", icon: Sparkles },
  { label: "Open scheduler", href: "/scheduler", icon: CalendarDays },
  { label: "View analytics", href: "/analytics", icon: BarChart3 },
  { label: "Connect YouTube", href: "/connections/youtube", icon: Youtube },
  { label: "Connect social accounts", href: "/connections/socials", icon: Unplug },
  { label: "Manage billing", href: "/billing", icon: CreditCard },
  { label: "Open settings", href: "/settings", icon: Settings },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  const filtered = actions.filter((action) =>
    action.label.toLowerCase().includes(query.toLowerCase()),
  );

  function select(href: string) {
    router.push(href);
    setQuery("");
    onClose();
  }

  function close() {
    setQuery("");
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/70 px-4 pt-[14vh] backdrop-blur-sm"
      onMouseDown={close}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/12 bg-[#12121a]/98 shadow-[0_40px_120px_rgba(0,0,0,.6)]"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4">
          <Search className="size-4 text-slate-500" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search pages and actions..."
            className="h-14 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-600"
          />
          <button
            onClick={close}
            className="cursor-pointer rounded-md border border-white/10 px-1.5 py-1 text-[9px] text-slate-600"
          >
            ESC
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          <p className="px-2.5 py-2 text-[9px] font-semibold uppercase tracking-wider text-slate-700">
            Quick actions
          </p>
          {filtered.map((action) => (
            <button
              key={action.href}
              onClick={() => select(action.href)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs text-slate-400 transition hover:bg-white/[0.05] hover:text-white"
            >
              <span className="grid size-8 place-items-center rounded-lg bg-white/[0.04] text-slate-500">
                <action.icon className="size-3.5" />
              </span>
              {action.label}
              <Command className="ml-auto size-3 text-slate-800" />
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-4 py-10 text-center text-xs text-slate-600">
              No actions match “{query}”
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
