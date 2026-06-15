import { ApiError } from "@/lib/api";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import { logger } from "@/lib/logger";
import {
  fetchChannelVideos,
  refreshYouTubeAccessToken,
} from "@/lib/youtube";
import { createClipGenerationJob } from "@/server/jobs/clip-generation";

const SYNC_INTERVAL_MS = 15 * 60 * 1000;

export async function processNextYouTubeMonitoringJob() {
  if (isDemoMode) return null;

  const channel = await db.youTubeChannel.findFirst({
    where: {
      monitoringEnabled: true,
      OR: [
        { lastSyncedAt: null },
        { lastSyncedAt: { lte: new Date(Date.now() - SYNC_INTERVAL_MS) } },
      ],
    },
    orderBy: [{ lastSyncedAt: "asc" }, { createdAt: "asc" }],
  });
  if (!channel?.accessTokenEncrypted) return null;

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
  const remoteVideos = await fetchChannelVideos(
    accessToken,
    metadata?.uploadsPlaylistId,
  );
  const existing = await db.video.findMany({
    where: {
      workspaceId: channel.workspaceId,
      youtubeVideoId: { in: remoteVideos.map((video) => video.id) },
    },
    select: { youtubeVideoId: true },
  });
  const existingIds = new Set(existing.map((video) => video.youtubeVideoId));

  const storedVideos = await db.$transaction(
    remoteVideos.map((video) =>
      db.video.upsert({
        where: {
          workspaceId_youtubeVideoId: {
            workspaceId: channel.workspaceId,
            youtubeVideoId: video.id,
          },
        },
        create: {
          workspaceId: channel.workspaceId,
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
          sourceUrl: `https://www.youtube.com/watch?v=${video.id}`,
        },
      }),
    ),
  );
  await db.youTubeChannel.update({
    where: { id: channel.id },
    data: { lastSyncedAt: new Date() },
  });

  let queued = 0;
  if (channel.autoProcessEnabled) {
    for (const video of storedVideos) {
      if (
        existingIds.has(video.youtubeVideoId) ||
        !channel.lastSyncedAt ||
        video.publishedAt <= channel.lastSyncedAt
      ) {
        continue;
      }
      try {
        await createClipGenerationJob(channel.workspaceId, video.id, 6);
        queued += 1;
      } catch (error) {
        if (
          error instanceof ApiError &&
          ["CLIP_LIMIT_EXCEEDED", "GENERATION_ALREADY_RUNNING"].includes(
            error.code,
          )
        ) {
          logger.warn("Automatic YouTube clip generation skipped", {
            workspaceId: channel.workspaceId,
            videoId: video.id,
            code: error.code,
          });
          continue;
        }
        throw error;
      }
    }
  }

  return {
    channelId: channel.id,
    imported: remoteVideos.filter((video) => !existingIds.has(video.id)).length,
    queued,
  };
}
