"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  CalendarClock,
  Check,
  ChevronRight,
  CircleDot,
  Clock3,
  Eye,
  Instagram,
  MoreHorizontal,
  Play,
  PlaySquare,
  Plus,
  Radio,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Youtube,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/dashboard/page-header";
import { VideoThumbnail } from "@/components/dashboard/video-thumbnail";
import { useRuntime } from "@/components/runtime-provider";
import {
  clips as demoClips,
  scheduledItems as demoScheduledItems,
} from "@/lib/mock-data";
import type { Clip, ScheduledItem } from "@/lib/types";
import { cn } from "@/lib/utils";

type DashboardData = {
  stats: {
    videos: number;
    clips: number;
    scheduled: number;
    views: number;
    engagementRate: number;
  };
  channel:
    | { connected: false }
    | {
        connected: true;
        title: string;
        handle?: string | null;
        subscriberCount: number;
        videoCount: number;
        monitoringEnabled: boolean;
        autoProcessEnabled: boolean;
        lastSyncedAt?: string;
        latestVideo?: string;
      };
  recentClips: Clip[];
  jobs: Array<{
    id: string;
    title: string;
    status: string;
    stage: string;
    progress: number;
  }>;
  scheduled: ScheduledItem[];
};

export default function DashboardPage() {
  const { demo, canWorkspace } = useRuntime();
  const canGenerate = canWorkspace("generation:start");
  const canManageConnections = canWorkspace("connections:manage");
  const [data, setData] = useState<DashboardData>({
    stats: {
      videos: demo ? 84 : 0,
      clips: demo ? 148 : 0,
      scheduled: demo ? 12 : 0,
      views: demo ? 2_438_290 : 0,
      engagementRate: demo ? 7.8 : 0,
    },
    channel: demo
      ? {
          connected: true,
          title: "Jordan Creates",
          handle: "@jordancreates",
          subscriberCount: 126000,
          videoCount: 84,
          monitoringEnabled: true,
          autoProcessEnabled: true,
          latestVideo: "I Built a $100K Product in 30 Days",
        }
      : { connected: false },
    recentClips: demo ? demoClips.slice(0, 4) : [],
    jobs: demo
      ? [
          {
            id: "demo-job",
            title: "The Creator Economy Is About to Change",
            status: "RUNNING",
            stage: "cutting_clips",
            progress: 74,
          },
        ]
      : [],
    scheduled: demo ? demoScheduledItems : [],
  });

  useEffect(() => {
    if (demo) return;
    let cancelled = false;
    fetch("/api/dashboard", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Unable to load dashboard.");
        if (!cancelled) setData(payload);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [demo]);

  const stats = [
    {
      label: "Videos monitored",
      value: formatMetric(data.stats.videos),
      detail: "Workspace total",
      icon: PlaySquare,
      trend: "up",
    },
    {
      label: "Clips generated",
      value: formatMetric(data.stats.clips),
      detail: "Workspace total",
      icon: Sparkles,
      trend: "up",
    },
    {
      label: "Scheduled posts",
      value: formatMetric(data.stats.scheduled),
      detail: "Awaiting publish",
      icon: CalendarClock,
      trend: "neutral",
    },
    {
      label: "Total views",
      value: formatMetric(data.stats.views),
      detail: "Synced analytics",
      icon: Eye,
      trend: "up",
    },
    {
      label: "Engagement rate",
      value: `${data.stats.engagementRate}%`,
      detail: "Synced analytics",
      icon: TrendingUp,
      trend: "up",
    },
  ];
  const clips = data.recentClips;
  const scheduledItems = data.scheduled;

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        eyebrow={new Date().toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
        title="Creator dashboard"
        description={`${data.recentClips.length} recent clips and ${data.stats.scheduled} scheduled posts are available.`}
        actions={
          <>
            {canManageConnections && (
              <Button asChild variant="outline" size="sm">
                <Link href="/connections/youtube">
                  <Youtube className="size-3.5" />
                  <span className="hidden sm:inline">Connect channel</span>
                </Link>
              </Button>
            )}
            {canGenerate && (
              <Button asChild size="sm">
                <Link href="/clips/generate">
                  <Sparkles className="size-3.5" />
                  Generate clips
                </Link>
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="grid size-8 place-items-center rounded-xl bg-white/[0.04] text-slate-500">
                  <stat.icon className="size-3.5" />
                </span>
                {stat.trend === "up" && (
                  <span className="flex items-center gap-1 text-[9px] font-semibold text-emerald-400">
                    <TrendingUp className="size-2.5" /> Live
                  </span>
                )}
              </div>
              <p className="mt-5 text-2xl font-semibold tracking-tight">{stat.value}</p>
              <p className="mt-1 text-[10px] font-medium text-slate-500">
                {stat.label}
              </p>
              <p
                className={cn(
                  "mt-3 text-[9px]",
                  stat.trend === "up" ? "text-emerald-400" : "text-slate-600",
                )}
              >
                {stat.detail}
              </p>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_.8fr]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            {data.channel.connected ? (
              <>
                <div className="flex flex-col gap-4 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="relative">
                      <div className="grid size-11 place-items-center rounded-xl bg-red-500/10 text-red-400">
                        <Youtube className="size-5" />
                      </div>
                      <span className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-emerald-400 text-[#08080d] ring-2 ring-[#101018]">
                        <Check className="size-2.5" strokeWidth={3} />
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold">
                          {data.channel.title}
                        </p>
                        <Badge variant="success">Connected</Badge>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-600">
                        {formatMetric(data.channel.subscriberCount)} subscribers ·{" "}
                        {data.channel.videoCount} videos
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        data.channel.monitoringEnabled ? "blue" : "neutral"
                      }
                    >
                      <Radio className="size-2.5" />
                      {data.channel.monitoringEnabled
                        ? "Monitoring active"
                        : "Monitoring paused"}
                    </Badge>
                    <Button asChild variant="ghost" size="icon">
                      <Link href="/connections/youtube">
                        <MoreHorizontal className="size-4" />
                      </Link>
                    </Button>
                  </div>
                </div>
                <div className="grid gap-4 p-5 sm:grid-cols-3">
                  <div>
                    <p className="text-[10px] text-slate-600">Latest upload</p>
                    <p className="mt-1 truncate text-xs font-medium text-slate-300">
                      {data.channel.latestVideo ?? "No imported videos"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-600">Auto-processing</p>
                    <p className="mt-1 text-xs font-medium text-slate-300">
                      {data.channel.autoProcessEnabled ? "Enabled" : "Disabled"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-600">Last channel sync</p>
                    <p className="mt-1 text-xs font-medium text-slate-300">
                      {data.channel.lastSyncedAt
                        ? new Date(data.channel.lastSyncedAt).toLocaleString()
                        : "Not synced yet"}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center p-8 text-center">
                <Youtube className="size-8 text-red-400" />
                <p className="mt-4 text-sm font-semibold">
                  Connect your YouTube channel
                </p>
                <p className="mt-2 max-w-md text-[10px] leading-5 text-slate-600">
                  Import your video library and enable upload monitoring.
                </p>
                {canManageConnections && (
                  <Button asChild size="sm" className="mt-4">
                    <Link href="/connections/youtube">Connect channel</Link>
                  </Button>
                )}
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold">Recent clips</h2>
                <p className="mt-1 text-[10px] text-slate-600">
                  Your latest AI-generated moments
                </p>
              </div>
              {canGenerate && (
                <Link
                  href="/clips/generate"
                  className="flex items-center gap-1 text-[10px] font-semibold text-violet-400 hover:text-violet-300"
                >
                  View all <ArrowRight className="size-3" />
                </Link>
              )}
            </div>
            <div className="divide-y divide-white/[0.055]">
              {clips.slice(0, 4).map((clip) => (
                <Link
                  key={clip.id}
                  href={`/clips/${clip.id}`}
                  className="group grid grid-cols-[56px_1fr_auto] items-center gap-3 px-4 py-3 transition hover:bg-white/[0.025] sm:grid-cols-[68px_1fr_95px_85px_auto]"
                >
                  <VideoThumbnail
                    accent={clip.accent}
                    duration={clip.duration}
                    className="aspect-video w-full"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-200 group-hover:text-white">
                      {clip.title}
                    </p>
                    <p className="mt-1 truncate text-[9px] text-slate-600">
                      {clip.source}
                    </p>
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-[9px] text-slate-600">Viral score</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <Zap className="size-3 fill-violet-400 text-violet-400" />
                      <span className="text-xs font-semibold text-violet-300">
                        {clip.viralScore}
                      </span>
                    </div>
                  </div>
                  <Badge
                    variant={
                      clip.status === "Posted"
                        ? "success"
                        : clip.status === "Scheduled"
                          ? "blue"
                          : "purple"
                    }
                    className="hidden justify-self-start sm:flex"
                  >
                    {clip.status}
                  </Badge>
                  <ChevronRight className="size-4 text-slate-700 transition group-hover:translate-x-0.5 group-hover:text-slate-400" />
                </Link>
              ))}
              {clips.length === 0 && (
                <p className="px-5 py-10 text-center text-[10px] text-slate-600">
                  No clips have been generated yet.
                </p>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="border-b border-white/[0.07] px-5 py-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">AI processing queue</h2>
                  <p className="mt-1 text-[10px] text-slate-600">
                    {data.jobs.length} active or queued
                  </p>
                </div>
                <Activity className="size-4 text-violet-400" />
              </div>
            </div>
            <div className="p-4">
              <div className="space-y-2">
                {data.jobs.map((job, index) => (
                  <div
                    key={job.id}
                    className={cn(
                      "flex items-center gap-3 rounded-xl p-3",
                      index === 0
                        ? "border border-violet-400/15 bg-violet-500/[0.05]"
                        : "bg-white/[0.02]",
                    )}
                  >
                    <span className="grid size-7 place-items-center rounded-lg bg-white/[0.04] text-slate-600">
                      {job.status === "RUNNING" ? (
                        <Activity className="size-3 text-violet-300" />
                      ) : (
                        <Clock3 className="size-3" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] text-slate-400">
                        {job.title}
                      </p>
                      <p className="mt-0.5 text-[8px] capitalize text-slate-700">
                        {job.stage.replaceAll("_", " ")}
                      </p>
                      <Progress value={job.progress} className="mt-2 h-1" />
                    </div>
                    <span className="text-[9px] text-slate-500">
                      {job.progress}%
                    </span>
                  </div>
                ))}
                {data.jobs.length === 0 && (
                  <p className="py-7 text-center text-[10px] text-slate-600">
                    No generation jobs are waiting.
                  </p>
                )}
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold">Coming up</h2>
                <p className="mt-1 text-[10px] text-slate-600">Scheduled posts</p>
              </div>
              <Button asChild variant="ghost" size="icon">
                <Link href="/scheduler">
                  <CalendarClock className="size-4" />
                </Link>
              </Button>
            </div>
            <div className="p-3">
              {scheduledItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl p-2.5 transition hover:bg-white/[0.025]"
                >
                  <div
                    className={cn(
                      "relative aspect-[4/5] w-9 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br",
                      item.accent,
                    )}
                  >
                    <Play className="absolute left-1/2 top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 fill-white text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] font-medium text-slate-300">
                      {item.title}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 text-[8px] text-slate-600">
                      {item.platform === "Instagram" ? (
                        <Instagram className="size-2.5" />
                      ) : item.platform === "YouTube" ? (
                        <Youtube className="size-2.5" />
                      ) : (
                        <CircleDot className="size-2.5" />
                      )}
                      {item.platform}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] font-medium text-slate-400">
                      {item.date}
                    </p>
                    <p className="mt-1 text-[8px] text-slate-700">{item.time}</p>
                  </div>
                </div>
              ))}
              {scheduledItems.length === 0 && (
                <p className="px-3 py-8 text-center text-[10px] text-slate-600">
                  No posts are scheduled.
                </p>
              )}
              <Link
                href="/scheduler"
                className="mt-2 flex items-center justify-center gap-1 border-t border-white/[0.06] pt-3 text-[10px] font-semibold text-slate-500 transition hover:text-violet-300"
              >
                Open content calendar <ArrowRight className="size-3" />
              </Link>
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Quick actions</h2>
          <p className="text-[10px] text-slate-700">Keep your workflow moving</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["/connections/youtube", "Connect YouTube", Youtube, "text-red-400"],
            ["/clips/generate", "Generate clips", Sparkles, "text-violet-300"],
            ["/connections/socials", "Connect TikTok", Activity, "text-cyan-300"],
            ["/connections/socials", "Connect Instagram", Instagram, "text-pink-300"],
            ["/connections/socials", "YouTube Shorts", PlaySquare, "text-red-300"],
          ].map(([href, label, Icon, color]) => (
            <Link key={label as string} href={href as string}>
              <Card className="group flex items-center gap-3 p-3.5 transition hover:-translate-y-0.5 hover:border-white/15 hover:bg-white/[0.04]">
                <span
                  className={cn(
                    "grid size-9 place-items-center rounded-xl bg-white/[0.04]",
                    color as string,
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <span className="text-[11px] font-medium text-slate-400 group-hover:text-white">
                  {label as string}
                </span>
                <Plus className="ml-auto size-3.5 text-slate-700 group-hover:text-slate-400" />
              </Card>
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
            <RefreshCw className="size-4" />
          </span>
          <div>
            <p className="text-xs font-medium">Workspace runtime active</p>
            <p className="mt-1 text-[9px] text-slate-600">
              Live status reflects this workspace&apos;s current connections and
              queued work.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-[9px] text-slate-600">
          <span className="flex items-center gap-1.5">
            <span
              className={cn(
                "size-1.5 rounded-full",
                data.channel.connected ? "bg-emerald-400" : "bg-slate-600",
              )}
            />{" "}
            YouTube
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-emerald-400" /> AI pipeline
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className={cn(
                "size-1.5 rounded-full",
                scheduledItems.length > 0 ? "bg-emerald-400" : "bg-slate-600",
              )}
            />{" "}
            Scheduler
          </span>
        </div>
      </div>
    </div>
  );
}

function formatMetric(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: value >= 1000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}
