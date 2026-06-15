"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type AuditLog = {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  workspaceId?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
};

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "50",
    });
    if (search) params.set("action", search);
    try {
      const response = await fetch(`/api/admin/audit?${params}`, {
        cache: "no-store",
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to load audit log.");
      setLogs(payload.logs ?? []);
      setPages(payload.pages ?? 1);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to load audit log.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Audit log</h1>
        <p className="mt-1 text-xs text-slate-500">
          Security-sensitive platform and workspace administration events
        </p>
      </div>

      <Card className="p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-600" />
          <Input
            className="pl-9"
            aria-label="Filter audit actions"
            placeholder="Filter by action..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-5 animate-spin text-slate-600" />
          </div>
        ) : logs.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-600">
            No audit events found.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {logs.map((log) => (
              <div
                key={log.id}
                className="grid gap-3 px-5 py-4 md:grid-cols-[180px_1fr_1fr_auto]"
              >
                <div>
                  <p className="text-[10px] text-slate-300">{log.actorEmail}</p>
                  <p className="mt-1 text-[9px] text-slate-700">
                    {new Date(log.createdAt).toLocaleString("en-US", {
                      timeZone: "UTC",
                    })}{" "}
                    UTC
                  </p>
                </div>
                <div>
                  <Badge variant="neutral">{log.action}</Badge>
                  <p className="mt-2 font-mono text-[9px] text-slate-600">
                    {log.targetType}:{log.targetId ?? "unknown"}
                  </p>
                </div>
                <pre className="overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[9px] text-slate-600">
                  {JSON.stringify(log.metadata ?? {})}
                </pre>
                {log.workspaceId && (
                  <span className="font-mono text-[9px] text-slate-700">
                    {log.workspaceId}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((value) => value - 1)}
          >
            <ChevronLeft className="size-3.5" />
            Previous
          </Button>
          <span className="text-xs text-slate-500">
            Page {page} of {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pages}
            onClick={() => setPage((value) => value + 1)}
          >
            Next
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
