"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Instagram,
  ListFilter,
  Plus,
  Sparkles,
  WandSparkles,
  Youtube,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/page-header";
import { VideoThumbnail } from "@/components/dashboard/video-thumbnail";
import { useRuntime } from "@/components/runtime-provider";
import type { Clip } from "@/lib/types";
import { cn } from "@/lib/utils";

type CalendarPost = {
  id: string;
  title: string;
  scheduledFor: string;
  platform: "TikTok" | "Instagram" | "YouTube";
  accent: string;
  status: string;
  failureReason?: string | null;
};

export default function SchedulerPage() {
  const { demo, canWorkspace } = useRuntime();
  const canCreate = canWorkspace("scheduler:create");
  const canUpdate = canWorkspace("scheduler:update");
  const searchParams = useSearchParams();
  const [posts, setPosts] = useState<CalendarPost[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [connectedCount, setConnectedCount] = useState(0);
  const [selectedClipId, setSelectedClipId] = useState(
    searchParams.get("clip") ?? "",
  );
  const [platform, setPlatform] = useState<"tiktok" | "instagram" | "youtube">(
    "instagram",
  );
  const [scheduledFor, setScheduledFor] = useState(() => {
    const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
    date.setSeconds(0, 0);
    return toDateTimeLocal(date);
  });
  const [scheduling, setScheduling] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "SCHEDULED" | "PUBLISHED" | "FAILED"
  >("ALL");
  const days = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() + weekOffset * 7);
    const todayKey = localDateKey(new Date());
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return {
        date,
        key: localDateKey(date),
        label: date.toLocaleDateString("en-US", { weekday: "short" }),
        day: date.getDate(),
        today: localDateKey(date) === todayKey,
      };
    });
  }, [weekOffset]);
  const visiblePosts = useMemo(
    () =>
      statusFilter === "ALL"
        ? posts
        : posts.filter((post) => post.status === statusFilter),
    [posts, statusFilter],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/schedule", { cache: "no-store" }).then(async (response) => {
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Unable to load the schedule.");
        }
        return payload;
      }),
      fetch("/api/connections", { cache: "no-store" }).then((response) =>
        response.json(),
      ),
    ])
      .then(([schedule, connections]) => {
        if (cancelled) return;
        setPosts(schedule.posts ?? []);
        setClips(schedule.clips ?? []);
        setSelectedClipId((current) => current || schedule.clips?.[0]?.id || "");
        setConnectedCount(
          [
            connections.socials?.tiktok,
            connections.socials?.instagram,
            connections.socials?.youtube,
          ].filter(Boolean).length,
        );
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(
            error instanceof Error ? error.message : "Unable to load schedule.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [demo]);

  async function scheduleClip() {
    const clip = clips.find((item) => item.id === selectedClipId);
    if (!clip) {
      toast.error("Select a clip to schedule.");
      return;
    }
    setScheduling(true);
    try {
      const target = new Date(scheduledFor);
      const response = await fetch("/api/schedule", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          clipId: clip.id,
          platform,
          scheduledFor: target.toISOString(),
          title: clip.title,
          hashtags: clip.hashtags ?? [],
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to schedule clip.");
      }
      setPosts((current) => [
        ...current,
        {
          id: payload.scheduledPost.id,
          title: clip.title,
          scheduledFor: target.toISOString(),
          platform: platformLabel(platform),
          accent: clip.accent,
          status: "SCHEDULED",
        },
      ]);
      setClips((current) => current.filter((item) => item.id !== clip.id));
      setSelectedClipId("");
      toast.success("Clip scheduled");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to schedule clip.",
      );
    } finally {
      setScheduling(false);
    }
  }

  async function drop(targetDate: Date) {
    if (!draggedId) return;
    const post = posts.find((item) => item.id === draggedId);
    if (!post) return;
    const original = post.scheduledFor;
    const current = new Date(post.scheduledFor);
    const scheduledFor = new Date(targetDate);
    scheduledFor.setHours(current.getHours(), current.getMinutes(), 0, 0);
    setPosts((items) =>
      items.map((item) =>
        item.id === draggedId
          ? { ...item, scheduledFor: scheduledFor.toISOString() }
          : item,
      ),
    );
    setDraggedId(null);
    try {
      const response = await fetch(`/api/schedule?id=${post.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scheduledFor: scheduledFor.toISOString() }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to move post.");
      toast.success(
        `${post.title} moved to ${scheduledFor.toLocaleDateString()}`,
      );
    } catch (error) {
      setPosts((items) =>
        items.map((item) =>
          item.id === post.id ? { ...item, scheduledFor: original } : item,
        ),
      );
      toast.error(error instanceof Error ? error.message : "Unable to move post.");
    }
  }

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        eyebrow="Publishing"
        title="Content scheduler"
        description="Plan your week, drag clips between days, and keep every platform consistently active."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                document
                  .getElementById("timing-guidance")
                  ?.scrollIntoView({ behavior: "smooth", block: "center" })
              }
            >
              <WandSparkles className="size-3.5 text-violet-300" />
              Timing guide
            </Button>
            {canCreate && (
              <Button asChild size="sm">
                <a href="#schedule-form">
                  <Plus className="size-3.5" />
                  Schedule clip
                </a>
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-white/[0.07] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Previous week"
                onClick={() => setWeekOffset((current) => current - 1)}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <div className="text-center">
                <p className="text-sm font-semibold">
                  {days[0].date.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                  {" – "}
                  {days[6].date.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
                <p className="mt-0.5 text-[8px] text-slate-700">
                  {Intl.DateTimeFormat().resolvedOptions().timeZone}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next week"
                onClick={() => setWeekOffset((current) => current + 1)}
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="ml-1"
                onClick={() => setWeekOffset(0)}
                disabled={weekOffset === 0}
              >
                Today
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="success">
                <span className="size-1.5 rounded-full bg-emerald-300" />
                {visiblePosts.length} shown
              </Badge>
              <label className="relative">
                <ListFilter className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-600" />
                <select
                  aria-label="Filter scheduled posts"
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(
                      event.target.value as typeof statusFilter,
                    )
                  }
                  className="h-8 appearance-none rounded-lg border border-white/[0.08] bg-white/[0.03] pl-8 pr-3 text-[9px] text-slate-400 outline-none"
                >
                  <option value="ALL">All statuses</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="FAILED">Failed</option>
                </select>
              </label>
            </div>
          </div>

          <div className="grid min-w-[760px] grid-cols-7 overflow-x-auto">
            {days.map((day) => (
              <div
                key={day.key}
                onDragOver={(event) => {
                  if (canUpdate) event.preventDefault();
                }}
                onDrop={() => {
                  if (canUpdate) void drop(day.date);
                }}
                className={cn(
                  "min-h-[580px] border-r border-white/[0.06] last:border-r-0",
                  day.today && "bg-violet-500/[0.025]",
                  draggedId && "hover:bg-violet-500/[0.055]",
                )}
              >
                <div className="border-b border-white/[0.06] px-2 py-4 text-center">
                  <p className="text-[9px] font-medium uppercase tracking-wider text-slate-600">
                    {day.label}
                  </p>
                  <span
                    className={cn(
                      "mx-auto mt-2 grid size-8 place-items-center rounded-full text-xs font-semibold",
                      day.today
                        ? "bg-violet-500 text-white shadow-[0_0_20px_rgba(139,92,246,.3)]"
                        : "text-slate-400",
                    )}
                  >
                    {day.day}
                  </span>
                </div>
                <div className="space-y-2 p-2">
                  {visiblePosts
                    .filter(
                      (post) =>
                        localDateKey(new Date(post.scheduledFor)) === day.key,
                    )
                    .map((post) => (
                      <div
                        key={post.id}
                        draggable={canUpdate}
                        onDragStart={() => setDraggedId(post.id)}
                        onDragEnd={() => setDraggedId(null)}
                        className={cn(
                          "group rounded-xl border border-white/[0.08] bg-[#12121a] p-2 shadow-lg transition",
                          canUpdate && "cursor-grab active:cursor-grabbing",
                          draggedId === post.id && "scale-95 opacity-50",
                        )}
                      >
                        <VideoThumbnail
                          accent={post.accent}
                          className="aspect-video w-full"
                        />
                        <p className="mt-2 line-clamp-2 text-[9px] font-medium leading-4 text-slate-300">
                          {post.title}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="flex items-center gap-1 text-[8px] text-slate-600">
                            <PlatformIcon platform={post.platform} />
                            {new Date(post.scheduledFor).toLocaleTimeString(
                              "en-US",
                              { hour: "numeric", minute: "2-digit" },
                            )}
                          </span>
                          <Badge
                            variant={
                              post.status === "FAILED" ? "warning" : "neutral"
                            }
                          >
                            {post.status.toLowerCase()}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  {canCreate && (
                    <Link
                      href="/clips/generate"
                      className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-white/[0.07] py-3 text-[8px] text-slate-700 transition hover:border-violet-400/20 hover:text-violet-400"
                    >
                      <Plus className="size-3" />
                      Add post
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-5">
          {canCreate && (
          <Card id="schedule-form" className="p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-violet-500/10 text-violet-300">
                <CalendarDaysIcon />
              </span>
              <div>
                <h2 className="text-xs font-semibold">Schedule a ready clip</h2>
                <p className="mt-1 text-[8px] text-slate-600">
                  Choose a destination and future publish time.
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-[9px] text-slate-600">Clip</span>
                <select
                  value={selectedClipId}
                  onChange={(event) => setSelectedClipId(event.target.value)}
                  className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-[10px] text-slate-300"
                >
                  <option value="">Select a clip</option>
                  {clips.map((clip) => (
                    <option key={clip.id} value={clip.id}>
                      {clip.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="mb-1.5 block text-[9px] text-slate-600">
                    Platform
                  </span>
                  <select
                    value={platform}
                    onChange={(event) =>
                      setPlatform(
                        event.target.value as
                          | "tiktok"
                          | "instagram"
                          | "youtube",
                      )
                    }
                    className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-[10px] text-slate-300"
                  >
                    <option value="instagram">Instagram</option>
                    <option value="tiktok">TikTok</option>
                    <option value="youtube">YouTube</option>
                  </select>
                </label>
                <label>
                  <span className="mb-1.5 block text-[9px] text-slate-600">
                    Publish at
                  </span>
                  <input
                    type="datetime-local"
                    value={scheduledFor}
                    onChange={(event) => setScheduledFor(event.target.value)}
                    className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-2 text-[9px] text-slate-300"
                  />
                </label>
              </div>
              <Button
                size="sm"
                className="w-full"
                onClick={() => void scheduleClip()}
                disabled={scheduling || !selectedClipId}
              >
                <CalendarClockIcon />
                {scheduling ? "Scheduling..." : "Schedule clip"}
              </Button>
            </div>
          </Card>
          )}

          {canCreate && (
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-4">
              <div>
                <h2 className="text-sm font-semibold">Ready to schedule</h2>
                <p className="mt-1 text-[9px] text-slate-600">
                  Select a clip to populate the scheduling form
                </p>
              </div>
              <Sparkles className="size-4 text-violet-400" />
            </div>
            <div className="space-y-1 p-2">
              {clips
                .filter((clip) => clip.status === "Ready" || clip.status === "Draft")
                .map((clip) => (
                  <button
                    type="button"
                    key={clip.id}
                    onClick={() => {
                      setSelectedClipId(clip.id);
                      document
                        .getElementById("schedule-form")
                        ?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                    className="group flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/[0.025]"
                  >
                    <VideoThumbnail
                      accent={clip.accent}
                      className="aspect-[4/5] w-10 shrink-0"
                      showPlay={false}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] font-medium text-slate-300">
                        {clip.title}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[8px] text-slate-700">
                        <span>{clip.duration}</span>
                        <span className="flex items-center gap-1 text-violet-400">
                          <Sparkles className="size-2.5" />
                          {clip.viralScore}
                        </span>
                      </div>
                    </div>
                    <Plus className="size-3.5 text-slate-700 group-hover:text-violet-400" />
                  </button>
                ))}
            </div>
          </Card>
          )}

          <Card id="timing-guidance" className="p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-violet-500/10 text-violet-300">
                <WandSparkles className="size-4" />
              </span>
              <div>
                <h2 className="text-xs font-semibold">Timing guide</h2>
                <p className="mt-1 text-[8px] text-slate-600">
                  Starter defaults until enough audience history is available
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {[
                ["Instagram", "9:30 AM", "High engagement"],
                ["TikTok", "6:00 PM", "Peak activity"],
                ["YouTube", "11:00 AM", "Strong retention"],
              ].map(([platform, time, insight]) => (
                <div
                  key={platform}
                  className="flex items-center gap-3 rounded-xl bg-white/[0.025] p-2.5"
                >
                  <PlatformIcon platform={platform as CalendarPost["platform"]} />
                  <div className="flex-1">
                    <p className="text-[9px] font-medium text-slate-400">{platform}</p>
                    <p className="mt-1 text-[8px] text-slate-700">{insight}</p>
                  </div>
                  <span className="text-[9px] font-semibold text-violet-300">
                    {time}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-medium text-slate-300">
                  {connectedCount > 0
                    ? "Auto-posting is available"
                    : "Connect a publishing destination"}
                </p>
                <p className="mt-1 text-[8px] text-slate-700">
                  {connectedCount} connected destinations
                </p>
              </div>
              <Badge variant={connectedCount > 0 ? "success" : "neutral"}>
                {connectedCount > 0 ? "Ready" : "Not connected"}
              </Badge>
            </div>
            <div className="mt-3 flex items-center gap-2 border-t border-white/[0.06] pt-3 text-[8px] text-slate-600">
              <Instagram className="size-3" />
              <span className="font-black">♪</span>
              <span>
                Scheduled posts are claimed by the authenticated publishing worker
              </span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toDateTimeLocal(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function platformLabel(
  platform: "tiktok" | "instagram" | "youtube",
): CalendarPost["platform"] {
  if (platform === "youtube") return "YouTube";
  return platform === "instagram" ? "Instagram" : "TikTok";
}

function CalendarDaysIcon() {
  return <Sparkles className="size-4" />;
}

function CalendarClockIcon() {
  return <Plus className="size-3.5" />;
}

function PlatformIcon({ platform }: { platform: CalendarPost["platform"] }) {
  if (platform === "Instagram") {
    return <Instagram className="size-3 text-pink-400" />;
  }
  if (platform === "YouTube") {
    return <Youtube className="size-3 text-red-400" />;
  }
  return <CircleDot className="size-3 text-cyan-300" />;
}
