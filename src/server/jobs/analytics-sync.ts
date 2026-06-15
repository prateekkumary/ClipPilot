import type { Prisma } from "@prisma/client";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import {
  fetchPlatformAnalytics,
  type PlatformAnalytics,
  type PublishPlatform,
} from "@/lib/social-posting";
import { refreshSocialAccessToken } from "@/lib/social-oauth";
import { refreshYouTubeAccessToken } from "@/lib/youtube";

const SYNC_INTERVAL_MS = 60 * 60 * 1000;

const platformMap = {
  TIKTOK: "tiktok",
  INSTAGRAM: "instagram",
  YOUTUBE: "youtube",
} as const;

export async function processNextAnalyticsSync() {
  if (isDemoMode) return null;

  const posts = await db.scheduledPost.findMany({
    where: {
      status: "PUBLISHED",
      platformPostId: { not: null },
    },
    include: {
      socialAccount: true,
      workspace: {
        include: {
          youtubeChannels: {
            take: 1,
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
    orderBy: { updatedAt: "asc" },
    take: 100,
  });
  const post = posts.find((item) => {
    const metadata = asRecord(item.metadata);
    const syncedAt =
      typeof metadata.analyticsSyncedAt === "string"
        ? Date.parse(metadata.analyticsSyncedAt)
        : 0;
    return !Number.isFinite(syncedAt) || syncedAt < Date.now() - SYNC_INTERVAL_MS;
  });
  if (!post?.platformPostId) return null;

  const platform = platformMap[post.platform] as PublishPlatform;
  let accessToken = "";
  if (post.platform === "YOUTUBE") {
    const channel = post.workspace.youtubeChannels[0];
    if (!channel?.accessTokenEncrypted) {
      throw new Error("No connected YouTube channel is available.");
    }
    accessToken = decryptSecret(channel.accessTokenEncrypted);
    if (
      channel.tokenExpiresAt &&
      channel.tokenExpiresAt.getTime() < Date.now() + 60_000
    ) {
      if (!channel.refreshTokenEncrypted) {
        throw new Error("YouTube authorization must be renewed.");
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
  } else {
    const socialPlatform =
      post.platform === "TIKTOK" ? "tiktok" : "instagram";
    if (
      !post.socialAccount?.accessTokenEncrypted ||
      post.socialAccount.platform !== post.platform
    ) {
      throw new Error(`No connected ${socialPlatform} account is available.`);
    }
    accessToken = decryptSecret(post.socialAccount.accessTokenEncrypted);
    if (
      post.socialAccount.tokenExpiresAt &&
      post.socialAccount.tokenExpiresAt.getTime() < Date.now() + 60_000
    ) {
      const refreshToken =
        post.platform === "TIKTOK"
          ? post.socialAccount.refreshTokenEncrypted
            ? decryptSecret(post.socialAccount.refreshTokenEncrypted)
            : null
          : accessToken;
      if (!refreshToken) {
        throw new Error(`${socialPlatform} authorization has expired.`);
      }
      const refreshed = await refreshSocialAccessToken(
        socialPlatform,
        refreshToken,
      );
      accessToken = refreshed.accessToken;
      await db.socialAccount.update({
        where: { id: post.socialAccount.id },
        data: {
          accessTokenEncrypted: encryptSecret(accessToken),
          refreshTokenEncrypted: refreshed.refreshToken
            ? encryptSecret(refreshed.refreshToken)
            : undefined,
          tokenExpiresAt: refreshed.expiresAt,
        },
      });
    }
  }

  const totals = await fetchPlatformAnalytics(
    platform,
    post.platformPostId,
    accessToken,
  );
  const metadata = asRecord(post.metadata);
  const previous = normalizeTotals(metadata.analyticsTotals);
  const now = new Date();
  const events = (Object.keys(totals) as Array<keyof PlatformAnalytics>)
    .map((eventType) => ({
      eventType,
      value: Math.max(0, totals[eventType] - previous[eventType]),
    }))
    .filter((event) => event.value > 0);

  await db.$transaction([
    ...(events.length > 0
      ? [
          db.analyticsEvent.createMany({
            data: events.map((event) => ({
              workspaceId: post.workspaceId,
              clipId: post.clipId,
              platform: post.platform,
              eventType: event.eventType,
              value: event.value,
              occurredAt: now,
              dimensions: {
                scheduledPostId: post.id,
                platformPostId: post.platformPostId,
              } as Prisma.InputJsonValue,
            })),
          }),
        ]
      : []),
    db.scheduledPost.update({
      where: { id: post.id },
      data: {
        metadata: {
          ...metadata,
          analyticsTotals: totals,
          analyticsSyncedAt: now.toISOString(),
        } as unknown as Prisma.InputJsonValue,
      },
    }),
  ]);

  return { scheduledPostId: post.id, events: events.length };
}

function normalizeTotals(value: unknown): PlatformAnalytics {
  const totals = asRecord(value);
  return {
    views: finiteNumber(totals.views),
    likes: finiteNumber(totals.likes),
    comments: finiteNumber(totals.comments),
    shares: finiteNumber(totals.shares),
  };
}

function finiteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
