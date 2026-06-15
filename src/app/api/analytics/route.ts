import { NextResponse } from "next/server";
import {
  enforceRateLimit,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";
import {
  analyticsData,
  clips,
  performanceData,
  platformData,
} from "@/lib/mock-data";

export const GET = withApiHandler(async (request) => {
  const context = await requireApiContext();
  requireWorkspacePermission(context, "analytics:read");
  await enforceRateLimit(request, "api", context.userId);

  if (context.demo) {
    return NextResponse.json({
      summary: {
        generatedClips: 148,
        publishedClips: 96,
        views: 2438290,
        likes: 184000,
        comments: 12800,
        shares: 38600,
      },
      timeSeries: analyticsData,
      platformBreakdown: platformData,
      scorePerformance: performanceData,
      engagementByPlatform: [
        { date: "May 18", TikTok: 5.2, Instagram: 4.8, YouTube: 3.9 },
        { date: "May 30", TikTok: 7.3, Instagram: 6.2, YouTube: 4.9 },
        { date: "Jun 13", TikTok: 8.4, Instagram: 7.5, YouTube: 5.8 },
      ],
      bestClips: clips.filter((clip) => clip.status === "Posted"),
    });
  }

  const range = Number(new URL(request.url).searchParams.get("days") ?? "30");
  const days = [7, 30, 90].includes(range) ? range : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [generatedClips, publishedClips, events, postedClips] = await Promise.all([
    db.clip.count({
      where: { video: { workspaceId: context.workspaceId } },
    }),
    db.clip.count({
      where: {
        video: { workspaceId: context.workspaceId },
        status: "POSTED",
      },
    }),
    db.analyticsEvent.findMany({
      where: {
        workspaceId: context.workspaceId,
        occurredAt: { gte: since },
      },
      orderBy: { occurredAt: "asc" },
      take: 50_000,
    }),
    db.clip.findMany({
      where: {
        video: { workspaceId: context.workspaceId },
        status: "POSTED",
      },
      include: {
        analyticsEvents: {
          where: { occurredAt: { gte: since } },
        },
      },
      orderBy: { viralScore: "desc" },
      take: 20,
    }),
  ]);

  const totalFor = (eventType: string) =>
    events
      .filter((event) => event.eventType === eventType)
      .reduce((sum, event) => sum + event.value, 0);
  const views = totalFor("views");
  const likes = totalFor("likes");
  const comments = totalFor("comments");
  const shares = totalFor("shares");

  return NextResponse.json({
    summary: {
      generatedClips,
      publishedClips,
      views,
      likes,
      comments,
      shares,
    },
    timeSeries: buildTimeSeries(events),
    platformBreakdown: buildPlatformBreakdown(events),
    scorePerformance: postedClips.map((clip) => ({
      score: clip.viralScore,
      views: sumEvents(clip.analyticsEvents, "views"),
    })),
    engagementByPlatform: buildEngagementSeries(events),
    bestClips: postedClips
      .map((clip, index) => ({
        id: clip.id,
        title: clip.title,
        duration: formatDuration(clip.duration),
        viralScore: clip.viralScore,
        hookScore: clip.hookScore,
        retentionScore: clip.retentionScore,
        status: "Posted",
        createdAt: clip.createdAt.toISOString(),
        views: new Intl.NumberFormat("en-US", { notation: "compact" }).format(
          sumEvents(clip.analyticsEvents, "views"),
        ),
        accent: accent(index),
        platform: platformLabel(clip.analyticsEvents[0]?.platform),
      }))
      .sort(
        (a, b) =>
          parseCompactNumber(b.views) - parseCompactNumber(a.views),
      )
      .slice(0, 8),
  });
});

type AnalyticsRecord = {
  eventType: string;
  value: number;
  occurredAt: Date;
  platform: "TIKTOK" | "INSTAGRAM" | "YOUTUBE";
};

function buildTimeSeries(events: AnalyticsRecord[]) {
  const buckets = new Map<string, { views: number; interactions: number }>();
  for (const event of events) {
    const date = event.occurredAt.toISOString().slice(0, 10);
    const bucket = buckets.get(date) ?? { views: 0, interactions: 0 };
    if (event.eventType === "views") bucket.views += event.value;
    if (["likes", "comments", "shares"].includes(event.eventType)) {
      bucket.interactions += event.value;
    }
    buckets.set(date, bucket);
  }
  return [...buckets.entries()].map(([date, value]) => ({
    date: formatDate(date),
    views: value.views,
    engagement:
      value.views > 0
        ? Number(((value.interactions / value.views) * 100).toFixed(2))
        : 0,
  }));
}

function buildPlatformBreakdown(events: AnalyticsRecord[]) {
  const views = new Map<string, number>();
  for (const event of events) {
    if (event.eventType !== "views") continue;
    views.set(event.platform, (views.get(event.platform) ?? 0) + event.value);
  }
  const total = [...views.values()].reduce((sum, value) => sum + value, 0);
  const colors = {
    TIKTOK: "#8b5cf6",
    INSTAGRAM: "#ec4899",
    YOUTUBE: "#38bdf8",
  };
  return [...views.entries()].map(([platform, value]) => ({
    name: platformLabel(platform as AnalyticsRecord["platform"]),
    value: total > 0 ? Math.round((value / total) * 100) : 0,
    color: colors[platform as keyof typeof colors],
  }));
}

function buildEngagementSeries(events: AnalyticsRecord[]) {
  const dates = new Map<
    string,
    Record<string, { views: number; interactions: number }>
  >();
  for (const event of events) {
    const date = event.occurredAt.toISOString().slice(0, 10);
    const byPlatform = dates.get(date) ?? {};
    const bucket = byPlatform[event.platform] ?? {
      views: 0,
      interactions: 0,
    };
    if (event.eventType === "views") bucket.views += event.value;
    if (["likes", "comments", "shares"].includes(event.eventType)) {
      bucket.interactions += event.value;
    }
    byPlatform[event.platform] = bucket;
    dates.set(date, byPlatform);
  }
  return [...dates.entries()].map(([date, platforms]) => ({
    date: formatDate(date),
    TikTok: rate(platforms.TIKTOK),
    Instagram: rate(platforms.INSTAGRAM),
    YouTube: rate(platforms.YOUTUBE),
  }));
}

function rate(value?: { views: number; interactions: number }) {
  return value?.views
    ? Number(((value.interactions / value.views) * 100).toFixed(2))
    : 0;
}

function sumEvents(
  events: Array<{ eventType: string; value: number }>,
  type: string,
) {
  return events
    .filter((event) => event.eventType === type)
    .reduce((sum, event) => sum + event.value, 0);
}

function platformLabel(value?: string) {
  if (value === "YOUTUBE") return "YouTube";
  if (value === "INSTAGRAM") return "Instagram";
  if (value === "TIKTOK") return "TikTok";
  return "Multi";
}

function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function accent(index: number) {
  const accents = [
    "from-violet-700 via-fuchsia-600 to-orange-500",
    "from-blue-700 via-cyan-600 to-emerald-500",
    "from-amber-600 via-orange-500 to-rose-500",
  ];
  return accents[index % accents.length];
}

function parseCompactNumber(value: string) {
  const numeric = Number.parseFloat(value);
  if (value.endsWith("M")) return numeric * 1_000_000;
  if (value.endsWith("K")) return numeric * 1_000;
  return numeric || 0;
}
