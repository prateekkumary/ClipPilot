"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  Bell,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  Clapperboard,
  Command,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  PlaySquare,
  Search,
  Settings,
  Shield,
  Sparkles,
  Unplug,
  UserRound,
  Users,
  X,
  Youtube,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { useRuntime } from "@/components/runtime-provider";
import { cn } from "@/lib/utils";
import type { WorkspacePermission, WorkspaceRole } from "@/lib/abac";

const navigation = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/videos", label: "Video library", icon: PlaySquare },
  {
    href: "/clips/generate",
    label: "AI clip studio",
    icon: Sparkles,
    permission: "generation:start" as WorkspacePermission,
  },
  { href: "/scheduler", label: "Scheduler", icon: CalendarDays },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
];

const manage = [
  { href: "/connections/youtube", label: "YouTube channel", icon: Youtube },
  { href: "/connections/socials", label: "Social accounts", icon: Unplug },
  {
    href: "/billing",
    label: "Billing",
    icon: CreditCard,
    permission: "billing:read" as WorkspacePermission,
  },
  { href: "/settings", label: "Settings", icon: Settings },
];

export interface AppShellData {
  userName: string;
  email: string;
  workspaceName: string;
  plan: string;
  clipsUsed: number;
  clipLimit: number;
  systemRole?: string;
  workspaceRole: WorkspaceRole;
}

export function AppShell({
  children,
  shell,
}: {
  children: React.ReactNode;
  shell: AppShellData;
}) {
  const pathname = usePathname();
  const { demo, canSystem, canWorkspace } = useRuntime();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-[#08080d] text-white">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col border-r border-white/[0.07] bg-[#0c0c12]/98 p-3 transition-transform duration-300 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 items-center justify-between px-2">
          <Logo href="/dashboard" />
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5">
          <div className="flex items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-sky-400 text-[10px] font-bold">
              {initials(shell.workspaceName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{shell.workspaceName}</p>
              <p className="mt-0.5 truncate text-[10px] text-slate-600">
                {shell.plan} plan
              </p>
            </div>
          </div>
        </div>

        <nav className="mt-5 flex-1 overflow-y-auto px-1">
          <p className="mb-2 px-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-700">
            Workspace
          </p>
          <div className="space-y-0.5">
            {navigation.filter((item) =>
              !item.permission || canWorkspace(item.permission),
            ).map((item) => (
              <NavItem
                key={item.href}
                item={item}
                pathname={pathname}
                onNavigate={() => setSidebarOpen(false)}
              />
            ))}
          </div>

          <p className="mb-2 mt-6 px-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-700">
            Manage
          </p>
          <div className="space-y-0.5">
            {manage.filter((item) =>
              !item.permission || canWorkspace(item.permission),
            ).map((item) => (
              <NavItem
                key={item.href}
                item={item}
                pathname={pathname}
                onNavigate={() => setSidebarOpen(false)}
              />
            ))}
          </div>

          {canSystem("system:stats") && (
            <>
              <p className="mb-2 mt-6 px-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-rose-800">
                System
              </p>
              <div className="space-y-0.5">
                <Link
                  href="/admin"
                  onClick={() => setSidebarOpen(false)}
                  className={`group flex h-10 items-center gap-3 rounded-xl px-2.5 text-xs font-medium transition ${pathname.startsWith("/admin") ? "bg-rose-500/10 text-rose-200" : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-200"}`}
                >
                  <Shield className={`size-4 transition ${pathname.startsWith("/admin") ? "text-rose-400" : "text-slate-600 group-hover:text-slate-400"}`} />
                  Admin panel
                  <span className="ml-auto rounded bg-rose-500/15 px-1.5 py-0.5 text-[8px] font-bold text-rose-400">
                    {shell.systemRole === "SUPER_ADMIN" ? "SUPER" : "ADMIN"}
                  </span>
                </Link>
              </div>
            </>
          )}
        </nav>

        <div className="mt-3 rounded-xl border border-violet-400/15 bg-gradient-to-br from-violet-500/10 to-sky-500/[0.04] p-3.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-semibold text-slate-300">Monthly clips</span>
            <span className="text-slate-500">
              {shell.clipsUsed} / {shell.clipLimit}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400"
              style={{
                width: `${Math.min(
                  100,
                  shell.clipLimit > 0
                    ? (shell.clipsUsed / shell.clipLimit) * 100
                    : 0,
                )}%`,
              }}
            />
          </div>
          {canWorkspace("billing:read") && (
            <Link
              href="/billing"
              className="mt-3 flex items-center gap-1.5 text-[10px] font-semibold text-violet-300 transition hover:text-violet-200"
            >
              <Zap className="size-3" />
              Upgrade for more
            </Link>
          )}
        </div>
      </aside>

      {sidebarOpen && (
        <button
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 cursor-default bg-black/70 backdrop-blur-sm lg:hidden"
        />
      )}

      <div className="lg:pl-[250px]">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-white/[0.07] bg-[#08080d]/85 px-4 backdrop-blur-2xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open sidebar"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="size-5" />
            </Button>
            <button
              onClick={() => setCommandOpen(true)}
              className="hidden h-9 w-64 cursor-pointer items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 text-xs text-slate-600 transition hover:border-white/15 hover:bg-white/[0.045] sm:flex"
            >
              <Search className="size-3.5" />
              Search or jump to...
              <span className="ml-auto flex items-center gap-0.5 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9px] text-slate-500">
                <Command className="size-2.5" /> K
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              className="sm:hidden"
              aria-label="Open search"
              onClick={() => setCommandOpen(true)}
            >
              <Search className="size-4" />
            </Button>
            {canWorkspace("generation:start") && (
              <Button
                asChild
                variant="secondary"
                size="sm"
                className="hidden sm:flex"
              >
                <Link href="/clips/generate">
                  <Sparkles className="size-3.5" />
                  Generate clips
                </Link>
              </Button>
            )}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setNotificationsOpen((value) => !value);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
              >
                <Bell className="size-4" />
                {demo && !notificationsRead && (
                  <span className="absolute right-2.5 top-2 size-1.5 rounded-full bg-violet-400 ring-2 ring-[#08080d]" />
                )}
              </Button>
              {notificationsOpen && (
                <Notifications
                  demo={demo}
                  read={notificationsRead}
                  onMarkAllRead={() => setNotificationsRead(true)}
                />
              )}
            </div>
            <div className="relative">
              <button
                aria-label="Open profile menu"
                onClick={() => {
                  setProfileOpen((value) => !value);
                  setNotificationsOpen(false);
                }}
                className="ml-1 flex cursor-pointer items-center gap-2 rounded-xl p-1 transition hover:bg-white/[0.05]"
              >
                <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-sky-400 text-[10px] font-bold">
                  {initials(shell.userName)}
                </span>
                <ChevronDown className="hidden size-3 text-slate-600 sm:block" />
              </button>
              {profileOpen && (
                <ProfileMenu
                  shell={shell}
                  canSystem={canSystem}
                  canWorkspace={canWorkspace}
                />
              )}
            </div>
          </div>
        </header>

        <main className="min-h-[calc(100vh-4rem)] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}

function NavItem({
  item,
  pathname,
  onNavigate,
}: {
  item: {
    href: string;
    label: string;
    icon: React.ElementType;
    permission?: WorkspacePermission;
  };
  pathname: string;
  onNavigate: () => void;
}) {
  const active =
    pathname === item.href ||
    (item.href !== "/dashboard" && pathname.startsWith(item.href));
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "group flex h-10 items-center gap-3 rounded-xl px-2.5 text-xs font-medium transition",
        active
          ? "bg-violet-500/10 text-violet-200"
          : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-200",
      )}
    >
      <item.icon
        className={cn(
          "size-4 transition",
          active ? "text-violet-400" : "text-slate-600 group-hover:text-slate-400",
        )}
      />
      {item.label}
      {item.label === "AI clip studio" && (
        <span className="ml-auto rounded bg-violet-500/15 px-1.5 py-0.5 text-[8px] font-bold text-violet-300">
          AI
        </span>
      )}
    </Link>
  );
}

function Notifications({
  demo,
  read,
  onMarkAllRead,
}: {
  demo: boolean;
  read: boolean;
  onMarkAllRead: () => void;
}) {
  const notifications = demo && !read
    ? [
        ["6 new clips are ready", "I Built a $100K Product...", Sparkles],
        ["Post published successfully", "Instagram · 12 min ago", InstagramIcon],
        ["Channel sync complete", "4 new videos imported", Youtube],
      ]
    : [];

  return (
    <div className="absolute right-0 top-12 w-[310px] rounded-2xl border border-white/10 bg-[#12121a]/98 p-2 shadow-2xl backdrop-blur-2xl">
      <div className="flex items-center justify-between px-2.5 py-2">
        <p className="text-xs font-semibold">Notifications</p>
        <button
          type="button"
          onClick={onMarkAllRead}
          disabled={notifications.length === 0}
          className="cursor-pointer text-[10px] text-violet-400 disabled:cursor-default disabled:text-slate-700"
        >
          Mark all read
        </button>
      </div>
      <div className="space-y-1">
        {notifications.map(([title, detail, Icon]) => (
          <div
            key={title as string}
            className="flex gap-3 rounded-xl p-2.5 transition hover:bg-white/[0.04]"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-violet-500/10 text-violet-300">
              <Icon className="size-3.5" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-slate-200">
                {title as string}
              </p>
              <p className="mt-1 text-[9px] text-slate-600">{detail as string}</p>
            </div>
          </div>
        ))}
        {notifications.length === 0 && (
          <p className="px-2.5 py-6 text-center text-[10px] text-slate-600">
            No unread notifications.
          </p>
        )}
      </div>
    </div>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return <Clapperboard className={className} />;
}

function ProfileMenu({
  shell,
  canSystem,
  canWorkspace,
}: {
  shell: AppShellData;
  canSystem: ReturnType<typeof useRuntime>["canSystem"];
  canWorkspace: ReturnType<typeof useRuntime>["canWorkspace"];
}) {
  const isAdmin = canSystem("system:stats");
  const profileLinks = [
    ["/settings", "Profile settings", UserRound, true],
    ["/billing", "Plan & billing", CircleDollarSign, canWorkspace("billing:read")],
    [
      "/settings?tab=workspace",
      "Invite team members",
      Users,
      canWorkspace("settings:members"),
    ],
  ] as const;
  return (
    <div className="absolute right-0 top-12 w-56 rounded-2xl border border-white/10 bg-[#12121a]/98 p-2 shadow-2xl backdrop-blur-2xl">
      <div className="border-b border-white/[0.07] px-2.5 py-2">
        <p className="text-xs font-semibold">{shell.userName}</p>
        <p className="mt-1 truncate text-[10px] text-slate-600">
          {shell.email}
        </p>
        {isAdmin && (
          <span className="mt-1 inline-block rounded bg-rose-500/15 px-1.5 py-0.5 text-[8px] font-bold text-rose-400">
            {shell.systemRole === "SUPER_ADMIN" ? "Super Admin" : "Admin"}
          </span>
        )}
      </div>
      <div className="py-1.5">
        {profileLinks.filter(([, , , allowed]) => allowed).map(
          ([href, label, Icon]) => (
          <Link
            key={label}
            href={href}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[11px] text-slate-400 transition hover:bg-white/[0.04] hover:text-white"
          >
            <Icon className="size-3.5" />
            {label}
          </Link>
          ),
        )}
        {isAdmin && (
          <Link
            href="/admin"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[11px] text-rose-400 transition hover:bg-rose-500/[0.06]"
          >
            <Shield className="size-3.5" />
            Admin panel
          </Link>
        )}
      </div>
      <div className="border-t border-white/[0.07] pt-1.5">
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/" })}
          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[11px] text-rose-400 transition hover:bg-rose-500/[0.06]"
        >
          <LogOut className="size-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );
}

function initials(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}
