"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useRuntime } from "@/components/runtime-provider";

type User = {
  id: string;
  email: string;
  name?: string | null;
  systemRole: "SUPER_ADMIN" | "ADMIN" | "USER";
  isBanned: boolean;
  emailVerified?: string | null;
  createdAt: string;
  _count: { ownedWorkspaces: number };
};

export default function AdminUsersPage() {
  const { canSystem } = useRuntime();
  const canManageUsers = canSystem("users:setRole");
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [bannedFilter, setBannedFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [banReason, setBanReason] = useState("");
  const [banTarget, setBanTarget] = useState<User | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [createRole, setCreateRole] =
    useState<"SUPER_ADMIN" | "ADMIN" | "USER">("USER");

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (search) params.set("search", search);
    if (roleFilter) params.set("role", roleFilter);
    if (bannedFilter) params.set("banned", bannedFilter);

    try {
      const response = await fetch(`/api/admin/users?${params}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Failed to load users.");
      setUsers(data.users ?? []);
      setTotal(data.total ?? 0);
      setPages(data.pages ?? 1);
    } catch {
      toast.error("Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, bannedFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function patchUser(id: string, body: Record<string, unknown>) {
    setActionLoading(id);
    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Failed.");
      await load();
      toast.success("User updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setActionLoading(null);
    }
  }

  async function deleteUser(id: string) {
    if (!confirm("Permanently delete this user and all their data?")) return;
    setActionLoading(id);
    try {
      const response = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Failed.");
      await load();
      toast.success("User deleted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setActionLoading(null);
    }
  }

  async function banUser() {
    if (!banTarget || !banReason.trim()) return;
    await patchUser(banTarget.id, { action: "ban", reason: banReason.trim() });
    setBanTarget(null);
    setBanReason("");
  }

  async function createUser() {
    setActionLoading("create");
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: createName,
          email: createEmail,
          password: createPassword,
          systemRole: createRole,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to create user.");
      setCreateName("");
      setCreateEmail("");
      setCreatePassword("");
      setCreateRole("USER");
      setShowCreate(false);
      await load();
      toast.success("User and starter workspace created.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create user.");
    } finally {
      setActionLoading(null);
    }
  }

  const roleBadge = (role: string) => {
    if (role === "SUPER_ADMIN") return <Badge variant="purple">Super Admin</Badge>;
    if (role === "ADMIN") return <Badge variant="blue">Admin</Badge>;
    return <Badge variant="neutral">User</Badge>;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold">Users</h1>
          <p className="mt-1 text-xs text-slate-500">{total} total users</p>
        </div>
        {canSystem("users:create") && (
          <Button size="sm" onClick={() => setShowCreate((value) => !value)}>
            <UserPlus className="size-3.5" />
            Create user
          </Button>
        )}
      </div>

      {showCreate && (
        <Card className="p-4">
          <h2 className="text-sm font-semibold">Create sign-in account</h2>
          <p className="mt-1 text-[10px] text-slate-600">
            Creates the user with a starter workspace and temporary password.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            <Input
              aria-label="New user name"
              placeholder="Full name"
              value={createName}
              onChange={(event) => setCreateName(event.target.value)}
            />
            <Input
              aria-label="New user email"
              type="email"
              placeholder="user@example.com"
              value={createEmail}
              onChange={(event) => setCreateEmail(event.target.value)}
            />
            <Input
              aria-label="Temporary password"
              type="password"
              placeholder="Temporary password"
              value={createPassword}
              onChange={(event) => setCreatePassword(event.target.value)}
            />
            <select
              aria-label="New user system role"
              value={createRole}
              onChange={(event) =>
                setCreateRole(event.target.value as typeof createRole)
              }
              className="h-11 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-slate-300 outline-none"
            >
              <option value="USER">User</option>
              <option value="ADMIN">Admin</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={
                actionLoading === "create" ||
                createName.length < 2 ||
                !createEmail ||
                createPassword.length < 10
              }
              onClick={() => void createUser()}
            >
              {actionLoading === "create" && (
                <Loader2 className="size-3.5 animate-spin" />
              )}
              Create account
            </Button>
          </div>
        </Card>
      )}

      <Card className="p-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-600" />
            <Input
              className="pl-9"
              placeholder="Search by email or name..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
            className="h-11 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-slate-300 outline-none"
          >
            <option value="">All roles</option>
            <option value="SUPER_ADMIN">Super Admin</option>
            <option value="ADMIN">Admin</option>
            <option value="USER">User</option>
          </select>
          <select
            value={bannedFilter}
            onChange={(e) => { setBannedFilter(e.target.value); setPage(1); }}
            className="h-11 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-slate-300 outline-none"
          >
            <option value="">All status</option>
            <option value="false">Active</option>
            <option value="true">Banned</option>
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-5 animate-spin text-slate-600" />
          </div>
        ) : users.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-600">No users found.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.07] text-[9px] uppercase tracking-wider text-slate-600">
                <th className="px-5 py-3">User</th>
                <th className="hidden px-5 py-3 sm:table-cell">Role</th>
                <th className="hidden px-5 py-3 md:table-cell">Status</th>
                <th className="hidden px-5 py-3 lg:table-cell">Workspaces</th>
                <th className="hidden px-5 py-3 lg:table-cell">Joined</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {users.map((user) => (
                <tr
                  key={user.id}
                  className={cn("transition hover:bg-white/[0.02]", user.isBanned && "opacity-60")}
                >
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-slate-200">{user.name ?? "—"}</p>
                    <p className="mt-0.5 text-[10px] text-slate-600">{user.email}</p>
                  </td>
                  <td className="hidden px-5 py-3.5 sm:table-cell">
                    {roleBadge(user.systemRole)}
                  </td>
                  <td className="hidden px-5 py-3.5 md:table-cell">
                    {user.isBanned ? (
                      <Badge variant="danger">Banned</Badge>
                    ) : user.emailVerified ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="neutral">Unverified</Badge>
                    )}
                  </td>
                  <td className="hidden px-5 py-3.5 lg:table-cell text-slate-500">
                    {user._count.ownedWorkspaces}
                  </td>
                  <td className="hidden px-5 py-3.5 lg:table-cell text-slate-600">
                    {new Date(user.createdAt).toLocaleDateString("en-US", {
                      timeZone: "UTC",
                    })}
                  </td>
                  <td className="px-5 py-3.5">
                    {canManageUsers ? (
                    <div className="flex items-center justify-end gap-1">
                      {user.isBanned ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Unban user"
                          disabled={actionLoading === user.id}
                          onClick={() => void patchUser(user.id, { action: "unban" })}
                        >
                          {actionLoading === user.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="size-3.5 text-emerald-400" />
                          )}
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Ban user"
                          disabled={actionLoading === user.id}
                          onClick={() => setBanTarget(user)}
                        >
                          <Ban className="size-3.5 text-rose-400" />
                        </Button>
                      )}
                      <select
                        value={user.systemRole}
                        disabled={actionLoading === user.id}
                        onChange={(e) =>
                          void patchUser(user.id, { action: "setRole", systemRole: e.target.value })
                        }
                        className="h-7 rounded-lg border border-white/10 bg-white/[0.04] px-2 text-[10px] text-slate-400 outline-none"
                        title="Change system role"
                      >
                        <option value="USER">User</option>
                        <option value="ADMIN">Admin</option>
                        <option value="SUPER_ADMIN">Super Admin</option>
                      </select>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Delete user"
                        disabled={actionLoading === user.id}
                        onClick={() => void deleteUser(user.id)}
                      >
                        <Trash2 className="size-3.5 text-slate-600 hover:text-rose-400" />
                      </Button>
                    </div>
                    ) : (
                      <span className="block text-right text-[9px] text-slate-700">
                        Read only
                      </span>
                    )}
                  </td>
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

      {/* Ban modal */}
      {banTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <Card className="w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-rose-500/10 text-rose-400">
                <Ban className="size-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Ban user</h2>
                <p className="text-[10px] text-slate-600">{banTarget.email}</p>
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-[9px] font-medium text-slate-500 mb-2">
                Reason for ban *
              </label>
              <Input
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="e.g. Violating terms of service"
                autoFocus
              />
            </div>
            <div className="mt-4 flex gap-2 justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setBanTarget(null); setBanReason(""); }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={!banReason.trim()}
                onClick={() => void banUser()}
              >
                <Ban className="size-3.5" />
                Ban user
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
