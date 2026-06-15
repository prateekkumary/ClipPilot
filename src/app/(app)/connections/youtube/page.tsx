"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  KeyRound,
  PlaySquare,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Unlink,
  Users,
  Youtube,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/page-header";
import { VideoThumbnail } from "@/components/dashboard/video-thumbnail";
import { useRuntime } from "@/components/runtime-provider";
import { videos as demoVideos } from "@/lib/mock-data";
import type { Video } from "@/lib/types";

export default function YouTubeConnectionPage() {
  const { demo, canWorkspace } = useRuntime();
  const canManage = canWorkspace("connections:manage");
  const canGenerate = canWorkspace("generation:start");
  const canImport = canWorkspace("videos:import");
  const [connected, setConnected] = useState(demo);
  const [channel, setChannel] = useState({
    title: demo ? "Jordan Creates" : "",
    handle: demo ? "@jordancreates" : "",
    subscriberCount: demo ? 126000 : 0,
    videoCount: demo ? 84 : 0,
    lastSyncedAt: demo ? new Date().toISOString() : undefined,
  });
  const [videos, setVideos] = useState<Video[]>(demo ? demoVideos : []);
  const [autoImport, setAutoImport] = useState(true);
  const [autoProcess, setAutoProcess] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connectionBusy, setConnectionBusy] = useState(false);

  const loadVideos = useCallback(async () => {
    const response = await fetch("/api/youtube/videos", { cache: "no-store" });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error ?? "Sync failed");
    setVideos(payload.videos ?? []);
    setChannel((current) => ({
      ...current,
      videoCount: payload.videos?.length ?? current.videoCount,
      lastSyncedAt: payload.syncedAt,
    }));
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/connections", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Unable to load connection status");
        }
        return payload;
      })
      .then((payload) => {
        if (active && typeof payload.youtube?.connected === "boolean") {
          setConnected(payload.youtube.connected);
          if (payload.youtube.connected) {
            setChannel(payload.youtube);
            setAutoImport(payload.youtube.monitoringEnabled ?? true);
            setAutoProcess(payload.youtube.autoProcessEnabled ?? true);
            void loadVideos();
          }
        }
      })
      .catch(() => {
        if (active) toast.error("Unable to load connection status");
      });
    return () => {
      active = false;
    };
  }, [loadVideos]);

  function sync() {
    setSyncing(true);
    loadVideos()
      .then(() => {
        toast.success("Channel sync complete");
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Sync failed"),
      )
      .finally(() => setSyncing(false));
  }

  async function connect() {
    setConnectionBusy(true);
    try {
      const response = await fetch("/api/youtube/connect", { method: "POST" });
      const payload = (await response.json()) as {
        authorizationUrl?: string;
        error?: string;
      };
      if (!response.ok || !payload.authorizationUrl) {
        throw new Error(payload.error ?? "Unable to start YouTube connection");
      }
      if (payload.authorizationUrl.includes("mock=connected")) {
        setConnected(true);
        toast.success("Demo channel connected successfully");
      } else {
        window.location.assign(payload.authorizationUrl);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Connection failed");
    } finally {
      setConnectionBusy(false);
    }
  }

  async function updatePreferences(
    monitoringEnabled: boolean,
    autoProcessEnabled: boolean,
  ) {
    const previous = { autoImport, autoProcess };
    setAutoImport(monitoringEnabled);
    setAutoProcess(autoProcessEnabled);
    try {
      const response = await fetch("/api/youtube/connect", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ monitoringEnabled, autoProcessEnabled }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to update preferences.");
      }
      toast.success("YouTube monitoring preferences updated");
    } catch (error) {
      setAutoImport(previous.autoImport);
      setAutoProcess(previous.autoProcess);
      toast.error(
        error instanceof Error ? error.message : "Unable to update preferences.",
      );
    }
  }

  async function disconnect() {
    setConnectionBusy(true);
    try {
      const response = await fetch("/api/youtube/connect", { method: "DELETE" });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Disconnect failed");
      setConnected(false);
      toast.success("YouTube channel disconnected");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Disconnect failed");
    } finally {
      setConnectionBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="Integrations"
        title="YouTube channel"
        description="Connect once, then let ClipFlow monitor new uploads and prepare them for clipping automatically."
        actions={
          connected && canImport ? (
            <Button variant="outline" size="sm" onClick={sync}>
              <RefreshCw className={`size-3.5 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing..." : "Sync now"}
            </Button>
          ) : null
        }
      />

      {!connected ? (
        <Card className="overflow-hidden p-1">
          <div className="relative flex min-h-[480px] flex-col items-center justify-center overflow-hidden rounded-[14px] border border-white/[0.05] bg-[#0c0c13] p-8 text-center">
            <div className="page-grid absolute inset-0" />
            <div className="absolute left-1/2 top-1/2 size-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500/8 blur-[100px]" />
            <div className="relative">
              <span className="mx-auto grid size-16 place-items-center rounded-[22px] border border-red-400/15 bg-red-500/10 text-red-400 shadow-[0_0_50px_rgba(239,68,68,.1)]">
                <Youtube className="size-8" />
              </span>
              <h2 className="mt-6 text-2xl font-semibold tracking-tight">
                Connect your YouTube channel
              </h2>
              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">
                Import your existing library, detect new uploads, and start creating
                clips without downloading or re-uploading video files.
              </p>
              <Button
                size="lg"
                className="mt-7"
                onClick={connect}
                disabled={!canManage || connectionBusy}
              >
                <Youtube className="size-4 text-red-500" />
                {canManage ? "Continue with YouTube" : "Admin access required"}
              </Button>
              <div className="mt-6 flex flex-wrap justify-center gap-4 text-[9px] text-slate-700">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="size-3 text-emerald-400" />
                  Secure OAuth
                </span>
                <span className="flex items-center gap-1.5">
                  <Eye className="size-3 text-sky-400" />
                  Import & upload access
                </span>
                <span className="flex items-center gap-1.5">
                  <KeyRound className="size-3 text-violet-400" />
                  Revoke anytime
                </span>
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
          <div className="space-y-5">
            <Card className="overflow-hidden">
              <div className="relative h-32 overflow-hidden bg-gradient-to-r from-red-900/40 via-violet-900/30 to-sky-900/30">
                <div className="page-grid absolute inset-0 opacity-60" />
                <div className="absolute -bottom-16 right-12 size-48 rounded-full border-[25px] border-white/[0.035]" />
              </div>
              <div className="relative px-5 pb-5 sm:px-6">
                <div className="-mt-9 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="flex items-end gap-4">
                    <div className="grid size-20 shrink-0 place-items-center rounded-[22px] border-4 border-[#101018] bg-gradient-to-br from-violet-500 to-sky-400 text-xl font-bold shadow-xl">
                      {initials(channel.title)}
                    </div>
                    <div className="pb-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold">{channel.title}</h2>
                        <Badge variant="success">
                          <CheckCircle2 className="size-3" />
                          Connected
                        </Badge>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-600">
                        {channel.handle ?? "Connected YouTube channel"}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={disconnect}
                    disabled={!canManage || connectionBusy}
                  >
                    <Unlink className="size-3.5" />
                    Disconnect
                  </Button>
                </div>

                <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/[0.07] pt-5">
                  {[
                    [formatMetric(channel.subscriberCount), "Subscribers", Users],
                    [formatMetric(channel.videoCount), "Videos", PlaySquare],
                    [formatMetric(videos.length), "Imported", Eye],
                  ].map(([value, label, Icon]) => (
                    <div
                      key={label as string}
                      className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"
                    >
                      <Icon className="size-3.5 text-slate-600" />
                      <p className="mt-3 text-lg font-semibold">{value as string}</p>
                      <p className="mt-1 text-[9px] text-slate-600">
                        {label as string}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div className="border-b border-white/[0.07] px-5 py-4">
                <h2 className="text-sm font-semibold">Latest channel videos</h2>
                <p className="mt-1 text-[10px] text-slate-600">
                  Recently imported from your connected channel
                </p>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {videos.slice(0, 4).map((video) => (
                  <Link
                    key={video.id}
                    href={
                      canGenerate
                        ? `/clips/generate?video=${encodeURIComponent(video.id)}`
                        : "/videos"
                    }
                    className="flex items-center gap-3 p-3.5 transition hover:bg-white/[0.02]"
                  >
                    <VideoThumbnail
                      accent={video.accent}
                      duration={video.duration}
                      className="aspect-video w-24 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-medium text-slate-300">
                        {video.title}
                      </p>
                      <p className="mt-1 text-[9px] text-slate-600">
                        {video.uploadedAt} · {video.views} views
                      </p>
                    </div>
                    <ChevronRight className="size-4 text-slate-700" />
                  </Link>
                ))}
              </div>
            </Card>
          </div>

          <div className="space-y-5">
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
                  <Zap className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Upload monitoring</h2>
                  <p className="mt-1 text-[9px] text-slate-600">
                    Checked every 15 minutes
                  </p>
                </div>
                <Badge variant="success" className="ml-auto">
                  Active
                </Badge>
              </div>
              <div className="mt-5 space-y-1 border-t border-white/[0.07] pt-4">
                <Preference
                  title="Import new uploads"
                  description="Add every new public video to your library."
                  value={autoImport}
                  disabled={!canManage}
                  onChange={(value) =>
                    void updatePreferences(value, autoProcess)
                  }
                />
                <Preference
                  title="Generate clips automatically"
                  description="Start AI processing as soon as a video is imported."
                  value={autoProcess}
                  disabled={!canManage}
                  onChange={(value) => void updatePreferences(autoImport, value)}
                />
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-xl bg-violet-500/10 text-violet-300">
                  <Sparkles className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Default AI workflow</h2>
                  <p className="mt-1 text-[9px] text-slate-600">
                    Applied to new uploads
                  </p>
                </div>
              </div>
              <div className="mt-5 space-y-3">
                {[
                  ["Clips per video", "6 strongest moments"],
                  ["Target duration", "30–60 seconds"],
                  ["Caption style", "High impact"],
                  ["Auto reframing", "Smart face tracking"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between border-b border-white/[0.05] pb-3 text-[10px] last:border-0 last:pb-0"
                  >
                    <span className="text-slate-600">{label}</span>
                    <span className="font-medium text-slate-300">{value}</span>
                  </div>
                ))}
              </div>
              {canGenerate && (
                <Button asChild variant="outline" size="sm" className="mt-5 w-full">
                  <Link href="/clips/generate">Choose generation settings</Link>
                </Button>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold">Connection activity</h2>
              <div className="mt-4 space-y-4">
                {[
                  [
                    "Last channel sync",
                    channel.lastSyncedAt
                      ? new Date(channel.lastSyncedAt).toLocaleString()
                      : "Not synced yet",
                    Check,
                  ],
                  [
                    `${videos.length} videos imported`,
                    "Current workspace library",
                    PlaySquare,
                  ],
                ].map(([title, time, Icon], index) => (
                  <div key={title as string} className="flex gap-3">
                    <span className="relative grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.04] text-slate-500">
                      <Icon className="size-3" />
                      {index < 1 && (
                        <span className="absolute left-1/2 top-7 h-4 w-px bg-white/[0.07]" />
                      )}
                    </span>
                    <div>
                      <p className="text-[10px] text-slate-300">{title as string}</p>
                      <p className="mt-1 text-[8px] text-slate-700">
                        {time as string}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function formatMetric(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: value >= 1000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

function initials(value: string) {
  return value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function Preference({
  title,
  description,
  value,
  disabled = false,
  onChange,
}: {
  title: string;
  description: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl py-3">
      <div className="flex-1">
        <p className="text-[11px] font-medium text-slate-300">{title}</p>
        <p className="mt-1 text-[9px] leading-4 text-slate-600">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={title}
        disabled={disabled}
        onClick={() => onChange(!value)}
        className={`relative h-6 w-11 cursor-pointer rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
          value ? "bg-violet-500" : "bg-white/10"
        }`}
      >
        <span
          className={`absolute top-1 size-4 rounded-full bg-white shadow transition ${
            value ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}
