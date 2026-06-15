import { NextResponse } from "next/server";
import {
  enforceRateLimit,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";
import { clips, scheduledItems, videos } from "@/lib/mock-data";

export const GET = withApiHandler(async (request) => {
  const context = await requireApiContext();
  requireWorkspacePermission(context, "dashboard:read");
  await enforceRateLimit(request, "api", context.userId);

  if (context.demo) {
    return NextResponse.json({
      stats: {
        videos: 84,
        clips: 148,
        scheduled: 12,
        views: 2_438_290,
        engagementRate: 7.8,
      },
      channel: {
        connected: true,
        title: "Jordan Creates",
        handle: "@jordancreates",
        subscriberCount: 126000,
        videoCount: 84,
        monitoringEnabled: true,
        autoProcessEnabled: true,
        lastSyncedAt: new Date().toISOString(),
        latestVideo: videos[0]?.title,
      },
      recentClips: clips.slice(0, 4),
      jobs: [
        {
          id: "demo-job",
          title: videos[1]?.title ?? "Processing video",
          status: "RUNNING",
          stage: "cutting_clips",
          progress: 74,
        },
      ],
      scheduled: scheduledItems,
    });
  }

  const [
    videoCount,
    clipCount,
    scheduledCount,
    channel,
    recentClips,
    jobs,
    scheduled,
    analytics,
  ] = await Promise.all([
    db.video.count({ where: { workspaceId: context.workspaceId } }),
    db.clip.count({
      where: { video: { workspaceId: context.workspaceId } },
    }),
    db.scheduledPost.count({
      where: {
        workspaceId: context.workspaceId,
        status: { in: ["SCHEDULED", "PUBLISHING"] },
      },
    }),
    db.youTubeChannel.findFirst({
      where: { workspaceId: context.workspaceId },
      orderBy: { createdAt: "asc" },
    }),
    db.clip.findMany({
      where: { video: { workspaceId: context.workspaceId } },
      include: { video: { select: { title: true } } },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
    db.generationJob.findMany({
      where: {
        workspaceId: context.workspaceId,
        status: { in: ["QUEUED", "RUNNING"] },
      },
      include: { video: { select: { title: true } } },
      orderBy: { createdAt: "asc" },
      take: 3,
    }),
    db.scheduledPost.findMany({
      where: {
        workspaceId: context.workspaceId,
        status: { in: ["SCHEDULED", "PUBLISHING"] },
      },
      include: { clip: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
      take: 3,
    }),
    db.analyticsEvent.groupBy({
      by: ["eventType"],
      where: { workspaceId: context.workspaceId },
      _sum: { value: true },
    }),
  ]);

  const totals = Object.fromEntries(
    analytics.map((item) => [item.eventType, item._sum.value ?? 0]),
  );
  const interactions =
    (totals.likes ?? 0) + (totals.comments ?? 0) + (totals.shares ?? 0);
  const viewsTotal = totals.views ?? 0;

  return NextResponse.json({
    stats: {
      videos: videoCount,
      clips: clipCount,
      scheduled: scheduledCount,
      views: viewsTotal,
      engagementRate:
        viewsTotal > 0 ? Number(((interactions / viewsTotal) * 100).toFixed(1)) : 0,
    },
    channel: channel
      ? {
          connected: true,
          title: channel.title,
          handle: channel.handle,
          subscriberCount: channel.subscriberCount ?? 0,
          videoCount: channel.videoCount ?? videoCount,
          monitoringEnabled: channel.monitoringEnabled,
          autoProcessEnabled: channel.autoProcessEnabled,
          lastSyncedAt: channel.lastSyncedAt?.toISOString(),
          latestVideo: (
            await db.video.findFirst({
              where: { workspaceId: context.workspaceId },
              orderBy: { publishedAt: "desc" },
              select: { title: true },
            })
          )?.title,
        }
      : { connected: false },
    recentClips: recentClips.map((clip, index) => ({
      id: clip.id,
      title: clip.title,
      source: clip.video.title,
      duration: formatDuration(clip.duration),
      viralScore: clip.viralScore,
      hookScore: clip.hookScore,
      retentionScore: clip.retentionScore,
      status: titleCase(clip.status),
      createdAt: clip.createdAt.toISOString(),
      views: "—",
      accent: accent(index),
      platform: "Multi",
    })),
    jobs: jobs.map((job) => ({
      id: job.id,
      title: job.video.title,
      status: job.status,
      stage: job.stage,
      progress: job.progress,
    })),
    scheduled: scheduled.map((post, index) => ({
      id: post.id,
      title: post.title ?? post.clip.title,
      date: post.scheduledFor.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      time: post.scheduledFor.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }),
      platform: titleCase(post.platform),
      accent: accent(index + 2),
    })),
  });
});

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function titleCase(value: string) {
  if (value === "YOUTUBE") return "YouTube";
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function accent(index: number) {
  const accents = [
    "from-violet-700 via-fuchsia-600 to-orange-500",
    "from-blue-700 via-cyan-600 to-emerald-500",
    "from-amber-600 via-orange-500 to-rose-500",
    "from-indigo-700 via-blue-600 to-cyan-500",
  ];
  return accents[index % accents.length];
}
