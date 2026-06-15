"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  Brush,
  Check,
  ChevronRight,
  Globe2,
  KeyRound,
  LockKeyhole,
  Mail,
  Palette,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
  Building2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/dashboard/page-header";
import { cn } from "@/lib/utils";

const tabs = [
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "workspace", label: "Workspace", icon: Building2 },
  { id: "brand", label: "Brand presets", icon: Palette },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: ShieldCheck },
] as const;

type TabId = (typeof tabs)[number]["id"];

type SettingsData = {
  user: {
    name?: string | null;
    email: string;
    preferences?: {
      notifications?: NotificationValues;
    } | null;
  };
  workspace: {
    name: string;
    slug: string;
    timezone: string;
    brandPreset?: {
      creatorHandle?: string;
      brandColor?: string;
      captionStyle?: "Impact" | "Minimal" | "Karaoke";
    } | null;
  };
  members: Array<{
    id: string;
    name?: string | null;
    email: string;
    role: string;
  }>;
  role: string;
};

type NotificationValues = {
  clips: boolean;
  posts: boolean;
  reports: boolean;
  product: boolean;
  failures: boolean;
};

export default function SettingsPage() {
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const [tab, setTab] = useState<TabId>(
    tabs.some((item) => item.id === requestedTab)
      ? (requestedTab as TabId)
      : "profile",
  );
  const [data, setData] = useState<SettingsData | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Unable to load settings.");
        if (!cancelled) setData(payload);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(
            error instanceof Error ? error.message : "Unable to load settings.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        description="Manage your account, workspace defaults, brand system, and notification preferences."
      />

      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <Card className="h-fit p-2">
          <nav className="space-y-1">
            {tabs.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "flex h-10 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-[11px] font-medium transition",
                  tab === item.id
                    ? "bg-violet-500/10 text-violet-200"
                    : "text-slate-600 hover:bg-white/[0.035] hover:text-slate-300",
                )}
              >
                <item.icon
                  className={cn(
                    "size-3.5",
                    tab === item.id ? "text-violet-400" : "text-slate-700",
                  )}
                />
                {item.label}
                {tab === item.id && (
                  <ChevronRight className="ml-auto size-3.5 text-violet-500" />
                )}
              </button>
            ))}
          </nav>
        </Card>

        <div>
          {!data ? (
            <Card className="p-10 text-center text-xs text-slate-600">
              Loading workspace settings...
            </Card>
          ) : (
            <>
              {tab === "profile" && <ProfileSettings data={data} />}
              {tab === "workspace" && <WorkspaceSettings data={data} />}
              {tab === "brand" && <BrandSettings data={data} />}
              {tab === "notifications" && (
                <NotificationSettings data={data} />
              )}
              {tab === "security" && <SecuritySettings />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-white/[0.07] px-5 py-4">
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="mt-1 text-[9px] text-slate-600">{description}</p>
      </div>
      <div className="p-5">{children}</div>
    </Card>
  );
}

function SaveButton({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button size="sm" onClick={onClick} disabled={disabled}>
      <Save className="size-3.5" />
      Save changes
    </Button>
  );
}

function ProfileSettings({ data }: { data: SettingsData }) {
  const [name, setName] = useState(data.user.name ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await updateSettings({ section: "profile", name });
      toast.success("Profile updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <SettingsSection
        title="Personal information"
        description="Update the name and email associated with your account."
      >
        <div className="flex flex-col gap-6 sm:flex-row">
          <div>
            <div className="grid size-20 place-items-center rounded-[22px] bg-gradient-to-br from-violet-500 to-sky-400 text-xl font-bold">
              {initials(name || data.user.email)}
            </div>
          </div>
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            <Field
              label="Full name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Field label="Email address" value={data.user.email} disabled />
          </div>
        </div>
        <div className="mt-5 flex justify-end border-t border-white/[0.06] pt-4">
          <SaveButton onClick={() => void save()} disabled={saving} />
        </div>
      </SettingsSection>

    </div>
  );
}

function WorkspaceSettings({ data }: { data: SettingsData }) {
  const [name, setName] = useState(data.workspace.name);
  const [timezone, setTimezone] = useState(data.workspace.timezone);
  const [saving, setSaving] = useState(false);
  const [members, setMembers] = useState(data.members);
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<"ADMIN" | "EDITOR" | "VIEWER">(
    "EDITOR",
  );
  const [inviting, setInviting] = useState(false);
  const [memberBusy, setMemberBusy] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const canAdmin = data.role === "OWNER" || data.role === "ADMIN";

  async function save() {
    setSaving(true);
    try {
      await updateSettings({ section: "workspace", name, timezone });
      toast.success("Workspace updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to save workspace.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function inviteMember() {
    setInviting(true);
    try {
      const result = await updateSettings({
        section: "member",
        email: memberEmail,
        role: memberRole,
      });
      if (result.member) {
        setMembers((current) => [
          ...current.filter((member) => member.id !== result.member.id),
          result.member,
        ]);
      }
      setMemberEmail("");
      toast.success("Team member added");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to add team member.",
      );
    } finally {
      setInviting(false);
    }
  }

  async function updateMemberRole(
    member: SettingsData["members"][number],
    role: "ADMIN" | "EDITOR" | "VIEWER",
  ) {
    setMemberBusy(member.id);
    try {
      const result = await updateSettings({
        section: "member",
        email: member.email,
        role,
      });
      if (result.member) {
        setMembers((current) =>
          current.map((item) =>
            item.id === member.id ? result.member : item,
          ),
        );
      }
      toast.success("Member role updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update member.",
      );
    } finally {
      setMemberBusy(null);
    }
  }

  async function removeMember(member: SettingsData["members"][number]) {
    if (!confirm(`Remove ${member.email} from this workspace?`)) return;
    setMemberBusy(member.id);
    try {
      await updateSettings({ section: "removeMember", userId: member.id });
      setMembers((current) =>
        current.filter((item) => item.id !== member.id),
      );
      toast.success("Member removed");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to remove member.",
      );
    } finally {
      setMemberBusy(null);
    }
  }

  async function deleteWorkspace() {
    setDeleting(true);
    try {
      const response = await fetch("/api/settings", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirmation }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Unable to delete workspace.");
      }
      await signOut({ callbackUrl: "/" });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete workspace.",
      );
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <SettingsSection
        title="Workspace details"
        description="Manage the identity and default behavior of your workspace."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Workspace name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={!canAdmin}
          />
          <Field label="Workspace slug" value={data.workspace.slug} disabled />
          <label className="block sm:col-span-2">
            <span className="mb-2 block text-[9px] font-medium text-slate-500">
              Timezone
            </span>
            <select
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              disabled={!canAdmin}
              className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-sm text-slate-300 outline-none disabled:opacity-50"
            >
              {[
                "UTC",
                "Asia/Kolkata",
                "America/New_York",
                "America/Los_Angeles",
                "Europe/London",
              ].map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-5 flex justify-end">
          <SaveButton
            onClick={() => void save()}
            disabled={saving || !canAdmin}
          />
        </div>
      </SettingsSection>

      <SettingsSection
        title="Team members"
        description="Invite collaborators and control what they can manage."
      >
        <div className="space-y-2">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
            >
              <span className="grid size-9 place-items-center rounded-full bg-violet-500/12 text-[10px] font-bold text-violet-300">
                {initials(member.name ?? member.email)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium text-slate-300">
                  {member.name ?? member.email}
                </p>
                <p className="mt-1 truncate text-[8px] text-slate-700">
                  {member.email}
                </p>
              </div>
              {canAdmin && member.role !== "OWNER" ? (
                <>
                  <select
                    value={member.role}
                    aria-label={`Role for ${member.email}`}
                    disabled={memberBusy === member.id}
                    onChange={(event) =>
                      void updateMemberRole(
                        member,
                        event.target.value as "ADMIN" | "EDITOR" | "VIEWER",
                      )
                    }
                    className="h-8 rounded-lg border border-white/10 bg-white/[0.04] px-2 text-[10px] text-slate-400 outline-none"
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="EDITOR">Editor</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${member.email}`}
                    disabled={memberBusy === member.id}
                    onClick={() => void removeMember(member)}
                  >
                    <Trash2 className="size-3.5 text-rose-400" />
                  </Button>
                </>
              ) : (
                <Badge
                  variant={member.role === "OWNER" ? "purple" : "neutral"}
                >
                  {titleCase(member.role)}
                </Badge>
              )}
            </div>
          ))}
        </div>
        {canAdmin && (
          <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_130px_auto]">
            <Input
              type="email"
              value={memberEmail}
              onChange={(event) => setMemberEmail(event.target.value)}
              placeholder="registered@email.com"
              aria-label="Team member email"
            />
            <select
              value={memberRole}
              onChange={(event) =>
                setMemberRole(event.target.value as typeof memberRole)
              }
              aria-label="Team member role"
              className="h-11 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-slate-300 outline-none"
            >
              <option value="ADMIN">Admin</option>
              <option value="EDITOR">Editor</option>
              <option value="VIEWER">Viewer</option>
            </select>
            <Button
              variant="outline"
              size="sm"
              className="h-11"
              onClick={() => void inviteMember()}
              disabled={inviting || !memberEmail}
            >
              <Plus className="size-3.5" />
              {inviting ? "Adding..." : "Add member"}
            </Button>
          </div>
        )}
        <p className="mt-2 text-[8px] text-slate-700">
          Team access is available on Pro. The user must already have a ClipFlow
          account.
        </p>
      </SettingsSection>

      <SettingsSection
        title="Danger zone"
        description="Permanent actions that affect your entire workspace."
      >
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-[11px] font-medium text-slate-300">
              Delete this workspace
            </p>
            <p className="mt-1 text-[9px] text-slate-600">
              All videos, clips, analytics, and connections will be removed.
            </p>
          </div>
          {data.role === "OWNER" && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                placeholder={`Type "${data.workspace.name}"`}
                aria-label="Workspace deletion confirmation"
              />
              <Button
                variant="danger"
                size="sm"
                className="shrink-0"
                onClick={() => void deleteWorkspace()}
                disabled={
                  deleting || confirmation !== data.workspace.name
                }
              >
                <Trash2 className="size-3.5" />
                {deleting ? "Deleting..." : "Delete workspace"}
              </Button>
            </div>
          )}
        </div>
      </SettingsSection>
    </div>
  );
}

function BrandSettings({ data }: { data: SettingsData }) {
  const canAdmin = data.role === "OWNER" || data.role === "ADMIN";
  const [color, setColor] = useState(
    data.workspace.brandPreset?.brandColor ?? "#8B5CF6",
  );
  const [caption, setCaption] = useState<"Impact" | "Minimal" | "Karaoke">(
    data.workspace.brandPreset?.captionStyle ?? "Impact",
  );
  const [creatorHandle, setCreatorHandle] = useState(
    data.workspace.brandPreset?.creatorHandle ?? "",
  );
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await updateSettings({
        section: "brand",
        creatorHandle,
        brandColor: color,
        captionStyle: caption,
      });
      toast.success("Brand preset updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to save brand preset.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <SettingsSection
        title="Brand identity"
        description="Applied to new clips generated in this workspace."
      >
        <div className="grid gap-6 md:grid-cols-[1fr_220px]">
          <div className="space-y-4">
            <Field
              label="Creator handle"
              value={creatorHandle}
              onChange={(event) => setCreatorHandle(event.target.value)}
              disabled={!canAdmin}
            />
            <div>
              <label className="mb-2 block text-[9px] font-medium text-slate-500">
                Brand color
              </label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  disabled={!canAdmin}
                  className="h-11 w-12 cursor-pointer rounded-xl border border-white/10 bg-transparent p-1"
                />
                <Input
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  disabled={!canAdmin}
                />
              </div>
            </div>
            <div>
              <label className="mb-2 block text-[9px] font-medium text-slate-500">
                Logo / watermark
              </label>
              <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 py-5 text-[10px] text-slate-600">
                <Plus className="size-3.5" />
                Watermark uploads require configured object storage
              </div>
            </div>
          </div>
          <div
            className="relative aspect-[9/16] overflow-hidden rounded-[20px] bg-gradient-to-br from-violet-700 via-fuchsia-600 to-orange-500"
            style={{ boxShadow: `0 20px 60px ${color}20` }}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/45" />
            <span className="absolute left-3 top-3 rounded-full bg-black/30 px-2 py-1 text-[7px] font-semibold backdrop-blur">
              {creatorHandle || "@creator"}
            </span>
            <div className="absolute inset-x-4 bottom-16 text-center">
              <span
                className="bg-black/80 px-1.5 py-1 text-[11px] font-black uppercase leading-6 text-white"
                style={{ boxShadow: `3px 3px 0 ${color}` }}
              >
                BUILD THE SYSTEM
                <br />
                <span style={{ color }}>NOT JUST THE IDEA</span>
              </span>
            </div>
          </div>
        </div>
        <div className="mt-5 flex justify-end border-t border-white/[0.06] pt-4">
          <SaveButton
            onClick={() => void save()}
            disabled={saving || !canAdmin}
          />
        </div>
      </SettingsSection>

      <SettingsSection
        title="Default caption preset"
        description="Choose the starting style for every newly generated clip."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {["Impact", "Minimal", "Karaoke"].map((style) => (
            <button
              key={style}
              onClick={() =>
                setCaption(style as "Impact" | "Minimal" | "Karaoke")
              }
              disabled={!canAdmin}
              className={cn(
                "cursor-pointer rounded-2xl border p-3 transition",
                caption === style
                  ? "border-violet-400/35 bg-violet-500/[0.06]"
                  : "border-white/[0.07] hover:border-white/15",
              )}
            >
              <div className="grid h-24 place-items-center rounded-xl bg-slate-900">
                <span
                  className={cn(
                    "text-xs uppercase",
                    style === "Impact" &&
                      "bg-black px-1 font-black text-amber-300 shadow-[2px_2px_0_#8b5cf6]",
                    style === "Minimal" && "font-medium text-white",
                    style === "Karaoke" && "font-bold text-sky-300",
                  )}
                >
                  Your captions
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[10px] font-medium text-slate-400">
                  {style}
                </span>
                {caption === style && <Check className="size-3.5 text-emerald-400" />}
              </div>
            </button>
          ))}
        </div>
      </SettingsSection>
    </div>
  );
}

function NotificationSettings({ data }: { data: SettingsData }) {
  const [settings, setSettings] = useState<NotificationValues>(
    data.user.preferences?.notifications ?? {
      clips: true,
      posts: true,
      reports: true,
      product: false,
      failures: true,
    },
  );
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await updateSettings({
        section: "notifications",
        notifications: settings,
      });
      toast.success("Notification preferences updated");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to save notification preferences.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsSection
      title="Notification preferences"
      description="Stored for use by your configured notification delivery service."
    >
      <div className="divide-y divide-white/[0.06]">
        {[
          ["clips", "Clips are ready", "When AI finishes processing a video.", SparklesIcon],
          ["posts", "Publishing updates", "Success and failure notices for scheduled posts.", Globe2],
          ["reports", "Weekly performance report", "A concise summary of growth and top clips.", Mail],
          ["failures", "Connection issues", "When a social or YouTube connection needs attention.", Bell],
          ["product", "Product updates", "New features, workflow tips, and platform support.", Brush],
        ].map(([id, title, description, Icon]) => (
          <div key={id as string} className="flex items-center gap-4 py-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/[0.04] text-slate-600">
              <Icon className="size-3.5" />
            </span>
            <div className="flex-1">
              <p className="text-[11px] font-medium text-slate-300">
                {title as string}
              </p>
              <p className="mt-1 text-[9px] text-slate-600">
                {description as string}
              </p>
            </div>
            <Toggle
              value={settings[id as keyof typeof settings]}
              onChange={(value) =>
                setSettings((current) => ({
                  ...current,
                  [id as string]: value,
                }))
              }
            />
          </div>
        ))}
      </div>
      <div className="mt-5 flex justify-end">
        <SaveButton onClick={() => void save()} disabled={saving} />
      </div>
    </SettingsSection>
  );
}

function SecuritySettings() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function savePassword() {
    if (newPassword !== confirmPassword) {
      toast.error("New password confirmation does not match.");
      return;
    }
    setSaving(true);
    try {
      await updateSettings({
        section: "password",
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update password.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <SettingsSection
        title="Password & authentication"
        description="Keep your account protected with a strong password."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Current password"
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          <div />
          <Field
            label="New password"
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <Field
            label="Confirm new password"
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </div>
        <div className="mt-5 flex justify-end">
          <Button
            size="sm"
            onClick={() => void savePassword()}
            disabled={saving || !currentPassword || !newPassword}
          >
            <KeyRound className="size-3.5" />
            Update password
          </Button>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Two-factor authentication"
        description="Add a second layer of security to your account."
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-amber-400/10 text-amber-300">
              <LockKeyhole className="size-4" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-slate-300">
                Two-factor authentication is not enabled
              </p>
              <p className="mt-1 text-[9px] text-slate-600">
                Use an authenticator app to generate secure login codes.
              </p>
            </div>
          </div>
          <Badge variant="neutral">Not configured</Badge>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Active sessions"
        description="Devices currently signed in to your ClipFlow account."
      >
        <div className="space-y-2">
          {[["Current browser", "Current authenticated session"]].map(
            ([device, detail]) => (
            <div
              key={device}
              className="flex items-center gap-3 rounded-xl border border-white/[0.06] p-3"
            >
              <span className="grid size-9 place-items-center rounded-xl bg-white/[0.04] text-slate-600">
                <Globe2 className="size-3.5" />
              </span>
              <div className="flex-1">
                <p className="text-[10px] font-medium text-slate-300">{device}</p>
                <p className="mt-1 text-[8px] text-slate-700">{detail}</p>
              </div>
              <Badge variant="success">Current</Badge>
            </div>
            ),
          )}
        </div>
      </SettingsSection>
    </div>
  );
}

function Field({
  label,
  ...props
}: React.ComponentProps<typeof Input> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[9px] font-medium text-slate-500">
        {label}
      </span>
      <Input {...props} />
    </label>
  );
}

function Toggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
      className={cn(
        "relative h-6 w-11 cursor-pointer rounded-full transition",
        value ? "bg-violet-500" : "bg-white/10",
      )}
    >
      <span
        className={cn(
          "absolute top-1 size-4 rounded-full bg-white shadow transition",
          value ? "left-6" : "left-1",
        )}
      />
    </button>
  );
}

function SparklesIcon({ className }: { className?: string }) {
  return <Palette className={className} />;
}

async function updateSettings(payload: Record<string, unknown>) {
  const response = await fetch("/api/settings", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error ?? "Unable to update settings.");
  }
  return result;
}

function initials(value: string) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function titleCase(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}
