"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Filter,
  Grid2X2,
  List,
  Play,
  Search,
  Sparkles,
  Youtube,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/dashboard/page-header";
import { VideoThumbnail } from "@/components/dashboard/video-thumbnail";
import { useRuntime } from "@/components/runtime-provider";
import { videos as demoVideos } from "@/lib/mock-data";
import type { Video, VideoStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const filters: Array<"All" | VideoStatus> = [
  "All",
  "Not processed",
  "Processing",
  "Clips ready",
  "Posted",
];

export default function VideosPage() {
  const { demo, canWorkspace } = useRuntime();
  const canGenerate = canWorkspace("generation:start");
  const canImport = canWorkspace("videos:import");
  const canManageConnections = canWorkspace("connections:manage");
  const [videos, setVideos] = useState<Video[]>(demo ? demoVideos : []);
  const [loading, setLoading] = useState(!demo);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [view, setView] = useState<"grid" | "list">("grid");

  useEffect(() => {
    if (demo) return;
    let cancelled = false;
    fetch("/api/youtube/videos", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Unable to load videos.");
        if (!cancelled) setVideos(payload.videos ?? []);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(
            error instanceof Error ? error.message : "Unable to load videos.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [demo]);

  const filteredVideos = useMemo(
    () =>
      videos.filter(
        (video) =>
          (filter === "All" || video.status === filter) &&
          video.title.toLowerCase().includes(query.toLowerCase()),
      ),
    [filter, query, videos],
  );

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        eyebrow="Content library"
        title="YouTube videos"
        description="Select any imported video to find its strongest moments and turn them into social-ready clips."
        actions={
          canImport ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/connections/youtube">
                <Youtube className="size-3.5 text-red-400" />
                Sync channel
              </Link>
            </Button>
          ) : null
        }
      />

      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-600" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your videos..."
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto">
          <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.025] p-1">
            <Filter className="ml-2 size-3 text-slate-600" />
            <select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as (typeof filters)[number])
              }
              className="h-8 cursor-pointer bg-transparent px-2 text-[11px] text-slate-400 outline-none"
            >
              {filters.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <ChevronDown className="mr-1 size-3 text-slate-700" />
          </div>
          <div className="flex rounded-xl border border-white/[0.08] bg-white/[0.025] p-1">
            <button
              onClick={() => setView("grid")}
              aria-label="Grid view"
              aria-pressed={view === "grid"}
              className={cn(
                "grid size-8 cursor-pointer place-items-center rounded-lg transition",
                view === "grid"
                  ? "bg-white/[0.08] text-white"
                  : "text-slate-600 hover:text-slate-300",
              )}
            >
              <Grid2X2 className="size-3.5" />
            </button>
            <button
              onClick={() => setView("list")}
              aria-label="List view"
              aria-pressed={view === "list"}
              className={cn(
                "grid size-8 cursor-pointer place-items-center rounded-lg transition",
                view === "list"
                  ? "bg-white/[0.08] text-white"
                  : "text-slate-600 hover:text-slate-300",
              )}
            >
              <List className="size-3.5" />
            </button>
          </div>
        </div>
      </Card>

      <div className="mb-4 flex items-center justify-between">
        <p className="text-[10px] text-slate-600">
          Showing {filteredVideos.length} of {videos.length} videos
        </p>
        <p className="flex items-center gap-1.5 text-[10px] text-slate-700">
          <CheckCircle2 className="size-3 text-emerald-400" />
          {loading ? "Syncing channel..." : "Channel library is current"}
        </p>
      </div>

      {!loading && filteredVideos.length === 0 ? (
        <Card className="p-10 text-center">
          <Youtube className="mx-auto size-8 text-slate-600" />
          <h2 className="mt-4 text-sm font-semibold">No videos available</h2>
          <p className="mx-auto mt-2 max-w-md text-[10px] leading-5 text-slate-600">
            Connect and sync a YouTube channel, or adjust the current search and
            status filters.
          </p>
          {canManageConnections && (
            <Button asChild size="sm" className="mt-5">
              <Link href="/connections/youtube">Connect YouTube</Link>
            </Button>
          )}
        </Card>
      ) : view === "grid" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredVideos.map((video) => (
            <Card
              key={video.id}
              className="group overflow-hidden transition duration-300 hover:-translate-y-0.5 hover:border-white/15"
            >
              <div className="relative p-2 pb-0">
                <VideoThumbnail
                  accent={video.accent}
                  duration={video.duration}
                  className="aspect-video w-full"
                />
                <div className="absolute left-4 top-4">
                  <StatusBadge status={video.status} />
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-slate-200">
                      {video.title}
                    </h2>
                    <p className="mt-2 text-[10px] text-slate-600">
                      {video.uploadedAt} · {video.views} views
                    </p>
                  </div>
                </div>

                {video.status === "Processing" && (
                  <div className="mt-4 rounded-xl bg-violet-500/[0.05] p-3">
                    <div className="mb-2 flex items-center justify-between text-[9px]">
                      <span className="text-violet-300">Detecting viral moments</span>
                      <span className="font-semibold text-violet-300">74%</span>
                    </div>
                    <Progress value={74} />
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-4">
                  <div>
                    <p className="text-[9px] text-slate-700">{video.category}</p>
                    <p className="mt-1 text-[10px] font-medium text-slate-400">
                      {video.clips > 0 ? `${video.clips} clips created` : "No clips yet"}
                    </p>
                  </div>
                  {video.clips > 0 ? (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/clips/${video.firstClipId ?? "c-1"}`}>
                        View clips
                        <ArrowRight className="size-3" />
                      </Link>
                    </Button>
                  ) : canGenerate ? (
                    video.status === "Processing" ? (
                      <Button size="sm" disabled>
                        <Sparkles className="size-3" />
                        Generate clips
                      </Button>
                    ) : (
                      <Button asChild size="sm">
                        <Link href={`/clips/generate?video=${video.id}`}>
                          <Sparkles className="size-3" />
                          Generate clips
                        </Link>
                      </Button>
                    )
                  ) : (
                    <Badge variant="neutral">Read only</Badge>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-white/[0.06]">
            {filteredVideos.map((video) => (
              <div
                key={video.id}
                className="grid grid-cols-[90px_1fr_auto] items-center gap-4 p-3 transition hover:bg-white/[0.02] sm:grid-cols-[120px_1fr_100px_100px_auto]"
              >
                <VideoThumbnail
                  accent={video.accent}
                  duration={video.duration}
                  className="aspect-video w-full"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-200">
                    {video.title}
                  </p>
                  <p className="mt-1 text-[9px] text-slate-600">
                    {video.uploadedAt} · {video.views} views
                  </p>
                </div>
                <div className="hidden sm:block">
                  <StatusBadge status={video.status} />
                </div>
                <div className="hidden text-[10px] text-slate-500 sm:block">
                  {video.clips} clips
                </div>
                {(video.clips > 0 || canGenerate) && (
                  <Button asChild variant="ghost" size="icon">
                    <Link
                      href={
                        video.clips > 0
                          ? `/clips/${video.firstClipId ?? "c-1"}`
                          : `/clips/generate?video=${video.id}`
                      }
                    >
                      {video.clips > 0 ? (
                        <Play className="size-3.5" />
                      ) : (
                        <Sparkles className="size-3.5" />
                      )}
                    </Link>
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {!loading && videos.length > 0 && filteredVideos.length === 0 && (
        <Card className="py-20 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-white/[0.04] text-slate-600">
            <Search className="size-5" />
          </span>
          <h2 className="mt-4 text-sm font-semibold">No videos found</h2>
          <p className="mt-2 text-xs text-slate-600">
            Try another search or clear the current filter.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-5"
            onClick={() => {
              setQuery("");
              setFilter("All");
            }}
          >
            Clear filters
          </Button>
        </Card>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: VideoStatus }) {
  if (status === "Processing") {
    return (
      <Badge variant="purple">
        <span className="size-1.5 animate-pulse rounded-full bg-violet-300" />
        Processing
      </Badge>
    );
  }
  if (status === "Clips ready") {
    return (
      <Badge variant="success">
        <CheckCircle2 className="size-3" />
        Clips ready
      </Badge>
    );
  }
  if (status === "Posted") {
    return (
      <Badge variant="blue">
        <CheckCircle2 className="size-3" />
        Posted
      </Badge>
    );
  }
  return (
    <Badge>
      <Clock3 className="size-3" />
      Not processed
    </Badge>
  );
}
