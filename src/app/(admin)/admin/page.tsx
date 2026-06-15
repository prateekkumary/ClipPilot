"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Ban,
  CircleDollarSign,
  CloudUpload,
  Database,
  HardDrive,
  Server,
  TrendingUp,
  Users,
  Warehouse,
  Zap,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Stats = {
  users: { total: number; active: number; banned: number; newThisWeek: number };
  workspaces: { total: number; active: number };
  clips: { total: number; thisWeek: number };
  videos: { total: number };
  storage: { usedBytes: number | null; limitBytes: number | null };
  jobs: { running: number; queued: number; failedToday: number };
  plans: { STARTER: number; CREATOR: number; PRO: number };
};

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/stats", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setStats(data))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", {
      notation: n >= 1000 ? "compact" : "standard",
      maximumFractionDigits: 1,
    }).format(n);

  const fmtBytes = (bytes: number | null) => {
    if (bytes === null) return "Not tracked";
    if (bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
  };

  const storagePercent = stats
    && stats.storage.usedBytes !== null
    && stats.storage.limitBytes
    ? Math.round((stats.storage.usedBytes / stats.storage.limitBytes) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">System Overview</h1>
        <p className="mt-1 text-xs text-slate-500">
          Real-time platform health and usage metrics
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/[0.04]" />
          ))}
        </div>
      ) : stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Total users",
                value: fmt(stats.users.total),
                sub: `+${fmt(stats.users.newThisWeek)} this week`,
                icon: Users,
                color: "text-violet-400",
                bg: "bg-violet-500/10",
              },
              {
                label: "Workspaces",
                value: fmt(stats.workspaces.total),
                sub: `${fmt(stats.workspaces.active)} active`,
                icon: Warehouse,
                color: "text-sky-400",
                bg: "bg-sky-500/10",
              },
              {
                label: "Clips generated",
                value: fmt(stats.clips.total),
                sub: `${fmt(stats.clips.thisWeek)} this week`,
                icon: Zap,
                color: "text-amber-400",
                bg: "bg-amber-500/10",
              },
              {
                label: "Active jobs",
                value: fmt(stats.jobs.running + stats.jobs.queued),
                sub: `${stats.jobs.failedToday} failed today`,
                icon: Activity,
                color: stats.jobs.failedToday > 0 ? "text-rose-400" : "text-emerald-400",
                bg: stats.jobs.failedToday > 0 ? "bg-rose-500/10" : "bg-emerald-500/10",
              },
              {
                label: "Banned users",
                value: fmt(stats.users.banned),
                sub: "Platform bans",
                icon: Ban,
                color: "text-rose-400",
                bg: "bg-rose-500/10",
              },
              {
                label: "Videos processed",
                value: fmt(stats.videos.total),
                sub: "All time",
                icon: TrendingUp,
                color: "text-cyan-400",
                bg: "bg-cyan-500/10",
              },
              {
                label: "Storage used",
                value: fmtBytes(stats.storage.usedBytes),
                sub:
                  stats.storage.limitBytes === null
                    ? "Provider usage not collected"
                    : `${storagePercent}% used`,
                icon: HardDrive,
                color: "text-indigo-400",
                bg: "bg-indigo-500/10",
              },
              {
                label: "Pro subscribers",
                value: fmt(stats.plans.PRO),
                sub: `${fmt(stats.plans.CREATOR)} Creator, ${fmt(stats.plans.STARTER)} Starter`,
                icon: CircleDollarSign,
                color: "text-emerald-400",
                bg: "bg-emerald-500/10",
              },
            ].map((stat) => (
              <Card key={stat.label} className="p-4">
                <div className="flex items-center gap-3">
                  <span className={`grid size-9 place-items-center rounded-xl ${stat.bg} ${stat.color}`}>
                    <stat.icon className="size-4" />
                  </span>
                  <div>
                    <p className="text-[10px] text-slate-600">{stat.label}</p>
                    <p className="text-xl font-bold tracking-tight">{stat.value}</p>
                    <p className="text-[9px] text-slate-700">{stat.sub}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="mb-4 text-sm font-semibold">Plan distribution</h2>
              <div className="space-y-3">
                {[
                  { label: "Starter", count: stats.plans.STARTER, color: "bg-slate-500" },
                  { label: "Creator", count: stats.plans.CREATOR, color: "bg-violet-500" },
                  { label: "Pro", count: stats.plans.PRO, color: "bg-emerald-500" },
                ].map((plan) => {
                  const pct =
                    stats.workspaces.total > 0
                      ? Math.round((plan.count / stats.workspaces.total) * 100)
                      : 0;
                  return (
                    <div key={plan.label} className="flex items-center gap-3">
                      <span className="w-14 text-[10px] text-slate-500">{plan.label}</span>
                      <div className="flex-1 overflow-hidden rounded-full bg-white/[0.06] h-2">
                        <div
                          className={`h-full rounded-full ${plan.color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-8 text-right text-[10px] text-slate-500">{pct}%</span>
                      <span className="w-10 text-right text-[10px] font-mono text-slate-400">
                        {fmt(plan.count)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="mb-4 text-sm font-semibold">Storage status</h2>
              <div className="flex items-center gap-3">
                <Database className="size-10 text-indigo-400 shrink-0" />
                <div className="flex-1">
                  <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                    <span>{fmtBytes(stats.storage.usedBytes)}</span>
                    <span>{fmtBytes(stats.storage.limitBytes)}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                      style={{
                        width:
                          stats.storage.limitBytes === null
                            ? "0%"
                            : `${Math.max(storagePercent, 0.5)}%`,
                      }}
                    />
                  </div>
                  <p className="mt-2 text-[9px] text-slate-600">
                    Google Cloud Storage configuration status
                  </p>
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/admin/storage">
                    <CloudUpload className="size-3.5" />
                    Storage settings
                  </Link>
                </Button>
              </div>
            </Card>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { href: "/admin/users", label: "Manage users", icon: Users, desc: "View, ban, and update all platform users" },
              { href: "/admin/workspaces", label: "Manage workspaces", icon: Warehouse, desc: "Inspect and manage workspace billing and data" },
              { href: "/admin/storage", label: "Storage config", icon: Server, desc: "Google Cloud Storage connection and usage" },
            ].map((action) => (
              <Link key={action.href} href={action.href}>
                <Card className="group flex items-start gap-4 p-4 transition hover:border-white/15 hover:bg-white/[0.03]">
                  <span className="grid size-9 place-items-center rounded-xl bg-violet-500/10 text-violet-400">
                    <action.icon className="size-4" />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-300 group-hover:text-white">
                      {action.label}
                    </p>
                    <p className="mt-1 text-[9px] text-slate-600">{action.desc}</p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <p className="text-xs text-slate-600">Failed to load stats.</p>
      )}
    </div>
  );
}
