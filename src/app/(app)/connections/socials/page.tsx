"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CircleDot,
  ExternalLink,
  Instagram,
  LockKeyhole,
  Plus,
  RefreshCw,
  ShieldCheck,
  Unlink,
  Youtube,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/page-header";
import { useRuntime } from "@/components/runtime-provider";
import { cn } from "@/lib/utils";

const platformDetails = [
  {
    id: "tiktok",
    name: "TikTok",
    description: "Publish videos and track views, likes, shares, and comments.",
    icon: TikTokMark,
    color: "from-cyan-400/15 to-pink-500/15",
    iconColor: "text-cyan-300",
  },
  {
    id: "instagram",
    name: "Instagram",
    description: "Publish Reels and sync performance from your professional account.",
    icon: Instagram,
    color: "from-pink-500/15 to-orange-400/15",
    iconColor: "text-pink-300",
  },
  {
    id: "youtube",
    name: "YouTube Shorts",
    description: "Upload Shorts with optimized titles, descriptions, and tags.",
    icon: Youtube,
    color: "from-red-500/15 to-orange-400/10",
    iconColor: "text-red-400",
  },
];

export default function SocialConnectionsPage() {
  const { demo, canWorkspace } = useRuntime();
  const canManage = canWorkspace("connections:manage");
  const [connections, setConnections] = useState<Record<string, boolean>>({
    tiktok: demo,
    instagram: demo,
    youtube: false,
  });
  const [accounts, setAccounts] = useState<
    Record<string, { username: string; displayName?: string | null } | null>
  >({
    tiktok: demo
      ? { username: "@jordan.builds", displayName: "Jordan Builds" }
      : null,
    instagram: demo
      ? { username: "@jordancreates", displayName: "Jordan Creates" }
      : null,
    youtube: null,
  });
  const [busyPlatform, setBusyPlatform] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/connections", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Unable to load social connections");
        }
        return payload;
      })
      .then(
        (payload: {
          socials?: Record<"tiktok" | "instagram" | "youtube", boolean>;
          socialAccounts?: Record<
            "tiktok" | "instagram" | "youtube",
            { username: string; displayName?: string | null } | null
          >;
        }) => {
          if (active && payload.socials) setConnections(payload.socials);
          if (active && payload.socialAccounts) {
            setAccounts(payload.socialAccounts);
          }
        },
      )
      .catch(() => {
        if (active) toast.error("Unable to load social connections");
      });
    return () => {
      active = false;
    };
  }, []);

  async function toggle(id: string, name: string) {
    if (id === "youtube") {
      window.location.assign("/connections/youtube");
      return;
    }

    const connected = connections[id];
    setBusyPlatform(id);
    try {
      const response = await fetch("/api/socials/connect", {
        method: connected ? "DELETE" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ platform: id }),
      });
      const payload = (await response.json()) as {
        authorizationUrl?: string;
        error?: string;
        demo?: boolean;
      };
      if (!response.ok) throw new Error(payload.error ?? "Connection failed");

      if (connected || payload.demo || payload.authorizationUrl?.includes("mock=")) {
        setConnections((value) => ({ ...value, [id]: !connected }));
        toast.success(
          connected ? `${name} disconnected` : `${name} connected`,
        );
      } else if (payload.authorizationUrl) {
        window.location.assign(payload.authorizationUrl);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Connection failed");
    } finally {
      setBusyPlatform(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="Distribution"
        title="Social accounts"
        description="Connect your publishing destinations once, then schedule or auto-post every approved clip."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {platformDetails.map((platform) => {
          const connected = connections[platform.id];
          const account = accounts[platform.id];
          return (
            <Card
              key={platform.id}
              className={cn(
                "overflow-hidden transition",
                connected && "border-white/12",
              )}
            >
              <div
                className={cn(
                  "relative h-28 overflow-hidden bg-gradient-to-br",
                  platform.color,
                )}
              >
                <div className="page-grid absolute inset-0" />
                <span
                  className={cn(
                    "absolute bottom-4 left-5 grid size-12 place-items-center rounded-2xl border border-white/10 bg-[#111119]/80 backdrop-blur",
                    platform.iconColor,
                  )}
                >
                  <platform.icon className="size-6" />
                </span>
                {connected && (
                  <Badge variant="success" className="absolute right-4 top-4">
                    <span className="size-1.5 rounded-full bg-emerald-300" />
                    Connected
                  </Badge>
                )}
              </div>
              <div className="p-5">
                <h2 className="text-base font-semibold">{platform.name}</h2>
                <p className="mt-2 min-h-10 text-[10px] leading-5 text-slate-600">
                  {platform.description}
                </p>

                {connected ? (
                  <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "grid size-9 place-items-center rounded-full bg-gradient-to-br text-[10px] font-bold",
                          platform.color,
                          platform.iconColor,
                        )}
                      >
                        {(account?.displayName ?? account?.username ?? platform.name)
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-medium text-slate-300">
                          {account?.username ?? platform.name}
                        </p>
                        <p className="mt-1 text-[8px] text-slate-700">
                          OAuth account connected
                        </p>
                      </div>
                      <Check className="size-4 text-emerald-400" />
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 rounded-xl border border-dashed border-white/[0.09] bg-white/[0.015] p-3 text-center text-[9px] text-slate-700">
                    No account connected
                  </div>
                )}

                <Button
                  variant={connected ? "outline" : "primary"}
                  size="sm"
                  className="mt-4 w-full"
                  onClick={() => toggle(platform.id, platform.name)}
                  disabled={!canManage || busyPlatform === platform.id}
                >
                  {!canManage ? (
                    "Admin access required"
                  ) : connected ? (
                    <>
                      <Unlink className="size-3.5" />
                      Disconnect
                    </>
                  ) : (
                    <>
                      <Plus className="size-3.5" />
                      Connect {platform.name}
                    </>
                  )}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-violet-500/10 text-violet-300">
              <CircleDot className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold">Publishing defaults</h2>
              <p className="mt-1 text-[9px] text-slate-600">
                Applied when you schedule a new clip
              </p>
            </div>
          </div>
          <div className="mt-5 divide-y divide-white/[0.06] border-y border-white/[0.06]">
            {[
              ["Instagram Reels", "Share to feed", "On"],
              ["TikTok", "Allow comments", "On"],
              ["YouTube Shorts", "Visibility", "Public"],
              ["All platforms", "AI-generated disclosure", "On"],
            ].map(([platform, setting, value]) => (
              <div
                key={platform}
                className="flex w-full items-center gap-3 py-3.5 text-left"
              >
                <div className="flex-1">
                  <p className="text-[10px] font-medium text-slate-300">{platform}</p>
                  <p className="mt-1 text-[8px] text-slate-700">{setting}</p>
                </div>
                <span className="text-[9px] text-slate-500">{value}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
              <ShieldCheck className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold">Your accounts are secure</h2>
              <p className="mt-1 text-[9px] text-slate-600">
                OAuth connections with encrypted tokens
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {[
              [LockKeyhole, "ClipFlow never stores your platform password."],
              [RefreshCw, "Expired provider tokens are surfaced for reconnection."],
              [ExternalLink, "Access can be revoked from either platform."],
            ].map(([Icon, text]) => (
              <div
                key={text as string}
                className="flex gap-3 rounded-xl bg-white/[0.025] p-3"
              >
                <Icon className="mt-0.5 size-3.5 shrink-0 text-slate-500" />
                <p className="text-[9px] leading-4 text-slate-500">
                  {text as string}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function TikTokMark({ className }: { className?: string }) {
  return <span className={cn("text-2xl font-black", className)}>♪</span>;
}
