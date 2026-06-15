"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "next-auth/react";
import {
  ChevronDown,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Shield,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useRuntime } from "@/components/runtime-provider";
import type { SystemPermission } from "@/lib/abac";

const adminNav = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/workspaces", label: "Workspaces", icon: Warehouse },
  { href: "/admin/storage", label: "Storage", icon: HardDrive },
  {
    href: "/admin/audit",
    label: "Audit log",
    icon: ScrollText,
    permission: "system:logs" as SystemPermission,
  },
];

export function AdminShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user: { name: string; email: string; systemRole: string };
}) {
  const pathname = usePathname();
  const { canSystem } = useRuntime();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  function initials(value: string) {
    return value
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");
  }

  return (
    <div className="min-h-screen bg-[#08080d] text-white">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[240px] flex-col border-r border-white/[0.07] bg-[#0c0c12]/98 p-3 transition-transform duration-300 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 items-center justify-between px-2">
          <Logo href="/admin" />
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="mt-3 rounded-xl border border-rose-400/15 bg-rose-500/[0.04] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <Shield className="size-4 text-rose-400 shrink-0" />
            <div>
              <p className="text-[10px] font-semibold text-rose-300">Admin Panel</p>
              <p className="text-[8px] text-rose-500">
                {user.systemRole === "SUPER_ADMIN" ? "Super Admin" : "System Admin"}
              </p>
            </div>
          </div>
        </div>

        <nav className="mt-4 flex-1 space-y-0.5 px-1">
          {adminNav.filter((item) =>
            !item.permission || canSystem(item.permission),
          ).map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "group flex h-10 items-center gap-3 rounded-xl px-2.5 text-xs font-medium transition",
                  active
                    ? "bg-rose-500/10 text-rose-200"
                    : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-200",
                )}
              >
                <item.icon
                  className={cn(
                    "size-4",
                    active ? "text-rose-400" : "text-slate-600 group-hover:text-slate-400",
                  )}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/dashboard"
          className="mt-3 flex items-center gap-2 rounded-xl border border-white/[0.07] px-3 py-2.5 text-[11px] text-slate-500 transition hover:text-slate-300"
        >
          <LayoutDashboard className="size-3.5" />
          Back to app
        </Link>
      </aside>

      {sidebarOpen && (
        <button
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 cursor-default bg-black/70 backdrop-blur-sm lg:hidden"
        />
      )}

      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-white/[0.07] bg-[#08080d]/85 px-4 backdrop-blur-2xl sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu className="size-5" />
            </Button>
            <div className="flex items-center gap-2">
              <Shield className="size-4 text-rose-400" />
              <span className="text-sm font-semibold text-slate-300">Admin</span>
            </div>
          </div>
          <div className="relative">
            <button
              aria-label="Open profile menu"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex cursor-pointer items-center gap-2 rounded-xl p-1 transition hover:bg-white/[0.05]"
            >
              <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-rose-500 to-orange-400 text-[10px] font-bold">
                {initials(user.name)}
              </span>
              <ChevronDown className="hidden size-3 text-slate-600 sm:block" />
            </button>
            {profileOpen && (
              <div className="absolute right-0 top-12 w-52 rounded-2xl border border-white/10 bg-[#12121a]/98 p-2 shadow-2xl backdrop-blur-2xl">
                <div className="border-b border-white/[0.07] px-2.5 py-2">
                  <p className="text-xs font-semibold">{user.name}</p>
                  <p className="mt-1 truncate text-[10px] text-slate-600">{user.email}</p>
                  <Badge variant="danger" className="mt-1">
                    {user.systemRole === "SUPER_ADMIN" ? "Super Admin" : "Admin"}
                  </Badge>
                </div>
                <div className="py-1.5">
                  <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: "/" })}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[11px] text-rose-400 transition hover:bg-rose-500/[0.06]"
                  >
                    <LogOut className="size-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="min-h-[calc(100vh-4rem)] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
