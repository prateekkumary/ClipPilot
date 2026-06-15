"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useRuntime } from "@/components/runtime-provider";

type Workspace = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  owner: { id: string; name?: string | null; email: string };
  billingPlan?: { tier: string; clipsUsed: number; clipLimit: number } | null;
  _count: { members: number; videos: number; clips: number };
};

export default function AdminWorkspacesPage() {
  const { canSystem } = useRuntime();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (search) params.set("search", search);
    if (planFilter) params.set("plan", planFilter);

    try {
      const response = await fetch(`/api/admin/workspaces?${params}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Failed to load workspaces.");
      setWorkspaces(data.workspaces ?? []);
      setTotal(data.total ?? 0);
      setPages(data.pages ?? 1);
    } catch {
      toast.error("Failed to load workspaces.");
    } finally {
      setLoading(false);
    }
  }, [page, search, planFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function updatePlan(id: string, tier: string) {
    setActionLoading(id);
    try {
      const response = await fetch(`/api/admin/workspaces/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to update plan.");
      await load();
      toast.success("Workspace plan updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update plan.");
    } finally {
      setActionLoading(null);
    }
  }

  async function deleteWorkspace(workspace: Workspace) {
    if (!confirm(`Permanently delete "${workspace.name}" and all workspace data?`)) {
      return;
    }
    setActionLoading(workspace.id);
    try {
      const response = await fetch(`/api/admin/workspaces/${workspace.id}`, {
        method: "DELETE",
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to delete workspace.");
      await load();
      toast.success("Workspace deleted.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete workspace.",
      );
    } finally {
      setActionLoading(null);
    }
  }

  const planBadge = (tier?: string) => {
    if (tier === "PRO") return <Badge variant="purple">Pro</Badge>;
    if (tier === "CREATOR") return <Badge variant="blue">Creator</Badge>;
    return <Badge variant="neutral">Starter</Badge>;
  };

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", {
      notation: n >= 1000 ? "compact" : "standard",
      maximumFractionDigits: 1,
    }).format(n);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Workspaces</h1>
        <p className="mt-1 text-xs text-slate-500">{total} total workspaces</p>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-600" />
            <Input
              className="pl-9"
              placeholder="Search by name or slug..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <select
            value={planFilter}
            onChange={(e) => { setPlanFilter(e.target.value); setPage(1); }}
            className="h-11 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-slate-300 outline-none"
          >
            <option value="">All plans</option>
            <option value="STARTER">Starter</option>
            <option value="CREATOR">Creator</option>
            <option value="PRO">Pro</option>
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-5 animate-spin text-slate-600" />
          </div>
        ) : workspaces.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-600">No workspaces found.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.07] text-[9px] uppercase tracking-wider text-slate-600">
                <th className="px-5 py-3">Workspace</th>
                <th className="hidden px-5 py-3 sm:table-cell">Owner</th>
                <th className="hidden px-5 py-3 md:table-cell">Plan</th>
                <th className="hidden px-5 py-3 lg:table-cell">Clips used</th>
                <th className="hidden px-5 py-3 lg:table-cell">Videos</th>
                <th className="hidden px-5 py-3 xl:table-cell">Members</th>
                <th className="px-5 py-3">Created</th>
                {canSystem("workspaces:updatePlan") && (
                  <th className="px-5 py-3 text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {workspaces.map((ws) => (
                <tr key={ws.id} className="transition hover:bg-white/[0.02]">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-slate-200">{ws.name}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-600">{ws.slug}</p>
                  </td>
                  <td className="hidden px-5 py-3.5 sm:table-cell">
                    <p className="text-slate-300">{ws.owner.name ?? ws.owner.email}</p>
                    <p className="mt-0.5 text-[10px] text-slate-600">{ws.owner.email}</p>
                  </td>
                  <td className="hidden px-5 py-3.5 md:table-cell">
                    {planBadge(ws.billingPlan?.tier)}
                  </td>
                  <td className="hidden px-5 py-3.5 lg:table-cell text-slate-500">
                    {ws.billingPlan
                      ? `${ws.billingPlan.clipsUsed} / ${ws.billingPlan.clipLimit}`
                      : "—"}
                  </td>
                  <td className="hidden px-5 py-3.5 lg:table-cell text-slate-500">
                    {fmt(ws._count.videos)}
                  </td>
                  <td className="hidden px-5 py-3.5 xl:table-cell text-slate-500">
                    {ws._count.members}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">
                    {new Date(ws.createdAt).toLocaleDateString("en-US", {
                      timeZone: "UTC",
                    })}
                  </td>
                  {canSystem("workspaces:updatePlan") && (
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <select
                          value={ws.billingPlan?.tier ?? "STARTER"}
                          aria-label={`Plan for ${ws.name}`}
                          disabled={actionLoading === ws.id}
                          onChange={(event) =>
                            void updatePlan(ws.id, event.target.value)
                          }
                          className="h-8 rounded-lg border border-white/10 bg-white/[0.04] px-2 text-[10px] text-slate-400 outline-none"
                        >
                          <option value="STARTER">Starter</option>
                          <option value="CREATOR">Creator</option>
                          <option value="PRO">Pro</option>
                        </select>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${ws.name}`}
                          disabled={actionLoading === ws.id}
                          onClick={() => void deleteWorkspace(ws)}
                        >
                          <Trash2 className="size-3.5 text-rose-400" />
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            <ChevronLeft className="size-3.5" /> Previous
          </Button>
          <span className="text-xs text-slate-500">
            Page {page} of {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next <ChevronRight className="size-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
