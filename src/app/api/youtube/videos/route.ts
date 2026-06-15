import { NextResponse } from "next/server";
import {
  ApiError,
  enforceRateLimit,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import {
  fetchChannelVideos,
  refreshYouTubeAccessToken,
} from "@/lib/youtube";
import { videos as demoVideos } from "@/lib/mock-data";
import { canWorkspace } from "@/lib/abac";

export const GET = withApiHandler(async (request) => {
  const context = await requireApiContext();
  requireWorkspacePermission(context, "videos:read");
  await enforceRateLimit(request, "api", context.userId);

  if (isDemoMode) {
    return NextResponse.json({
      videos: demoVideos,
      syncedAt: new Date().toISOString(),
    });
  }

  const channel = await db.youTubeChannel.findFirst({
    where: { workspaceId: context.workspaceId },
  });
  if (!channel?.accessTokenEncrypted) {
    throw new ApiError(
      409,
      "Connect a YouTube channel first.",
      "YOUTUBE_NOT_CONNECTED",
    );
  }

  if (canWorkspace(context.role, "videos:import")) {
    let accessToken = decryptSecret(channel.accessTokenEncrypted);
    if (
      channel.tokenExpiresAt &&
      channel.tokenExpiresAt.getTime() < Date.now() + 60_000
    ) {
      if (!channel.refreshTokenEncrypted) {
        throw new ApiError(
          401,
          "YouTube authorization has expired. Reconnect the channel.",
          "YOUTUBE_REAUTH_REQUIRED",
        );
      }
      const refreshed = await refreshYouTubeAccessToken(
        decryptSecret(channel.refreshTokenEncrypted),
      );
      accessToken = refreshed.accessToken;
      await db.youTubeChannel.update({
        where: { id: channel.id },
        data: {
          accessTokenEncrypted: encryptSecret(accessToken),
          tokenExpiresAt: refreshed.expiresAt,
        },
      });
    }

    const metadata = channel.metadata as { uploadsPlaylistId?: string } | null;
    const videos = await fetchChannelVideos(
      accessToken,
      metadata?.uploadsPlaylistId,
    );

    await db.$transaction(
      videos.map((video) =>
        db.video.upsert({
          where: {
            workspaceId_youtubeVideoId: {
              workspaceId: context.workspaceId,
              youtubeVideoId: video.id,
            },
          },
          create: {
            workspaceId: context.workspaceId,
            youtubeChannelId: channel.id,
            youtubeVideoId: video.id,
            title: video.title,
            description: video.description,
            duration: video.durationSeconds,
            publishedAt: new Date(video.publishedAt),
            thumbnailUrl: video.thumbnailUrl,
            sourceUrl: `https://www.youtube.com/watch?v=${video.id}`,
          },
          update: {
            title: video.title,
            description: video.description,
            duration: video.durationSeconds,
            publishedAt: new Date(video.publishedAt),
            thumbnailUrl: video.thumbnailUrl,
          },
        }),
      ),
    );
    await db.youTubeChannel.update({
      where: { id: channel.id },
      data: { lastSyncedAt: new Date() },
    });
  }

  const storedVideos = await db.video.findMany({
    where: { workspaceId: context.workspaceId },
    include: {
      clips: {
        select: { id: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      _count: { select: { clips: true, generationJobs: true } },
    },
    orderBy: { publishedAt: "desc" },
  });

  return NextResponse.json({
    videos: storedVideos.map((video, index) => ({
      id: video.id,
      youtubeVideoId: video.youtubeVideoId,
      title: video.title,
      duration: formatDuration(video.duration),
      durationSeconds: video.duration,
      uploadedAt: video.publishedAt.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      publishedAt: video.publishedAt.toISOString(),
      views: getViews(video.metadata),
      status: statusLabel(video.status),
      clips: video._count.clips,
      accent: accent(index),
      category: "YouTube",
      thumbnailUrl: video.thumbnailUrl,
      firstClipId: video.clips[0]?.id,
    })),
    syncedAt: new Date().toISOString(),
  });
});

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`
    : `${minutes}:${String(remaining).padStart(2, "0")}`;
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    NOT_PROCESSED: "Not processed",
    PROCESSING: "Processing",
    CLIPS_READY: "Clips ready",
    POSTED: "Posted",
    FAILED: "Not processed",
  };
  return labels[status] ?? "Not processed";
}

function getViews(metadata: unknown) {
  if (
    metadata &&
    typeof metadata === "object" &&
    !Array.isArray(metadata) &&
    typeof (metadata as { viewCount?: unknown }).viewCount === "number"
  ) {
    return new Intl.NumberFormat("en-US", { notation: "compact" }).format(
      (metadata as { viewCount: number }).viewCount,
    );
  }
  return "—";
}

function accent(index: number) {
  const accents = [
    "from-violet-600 via-fuchsia-500 to-orange-400",
    "from-blue-600 via-cyan-500 to-emerald-400",
    "from-amber-500 via-orange-500 to-rose-500",
    "from-indigo-600 via-blue-500 to-cyan-400",
  ];
  return accents[index % accents.length];
}
