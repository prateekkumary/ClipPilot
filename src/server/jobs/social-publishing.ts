import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import { refreshSocialAccessToken } from "@/lib/social-oauth";
import {
  fetchTikTokPublishStatus,
  publishClip,
  type PublishPlatform,
} from "@/lib/social-posting";
import { refreshYouTubeAccessToken } from "@/lib/youtube";

const platformMap = {
  TIKTOK: "tiktok",
  INSTAGRAM: "instagram",
  YOUTUBE: "youtube",
} as const;

export async function processNextScheduledPost() {
  if (isDemoMode) return null;

  const scheduled = await db.scheduledPost.findFirst({
    where: {
      status: "SCHEDULED",
      scheduledFor: { lte: new Date() },
    },
    orderBy: { scheduledFor: "asc" },
    select: { id: true },
  });
  const candidate =
    scheduled ??
    (await db.scheduledPost.findFirst({
      where: { status: "PUBLISHING", platform: "TIKTOK" },
      orderBy: { updatedAt: "asc" },
      select: { id: true },
    }));
  if (!candidate) return null;

  if (scheduled) {
    const claimed = await db.scheduledPost.updateMany({
      where: { id: candidate.id, status: "SCHEDULED" },
      data: { status: "PUBLISHING" },
    });
    if (claimed.count !== 1) return null;
  }

  try {
    const post = await db.scheduledPost.findUniqueOrThrow({
      where: { id: candidate.id },
      include: {
        clip: true,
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
    });
    if (post.status !== "PUBLISHING" || !post.clip.videoUrl) {
      throw new Error("The scheduled clip has no rendered media URL.");
    }

    const platform = platformMap[post.platform] as PublishPlatform;
    let accountId: string;
    let accessToken = "";

    if (post.platform === "YOUTUBE") {
      const channel = post.workspace.youtubeChannels[0];
      if (!channel?.accessTokenEncrypted) {
        throw new Error("No connected YouTube channel is available.");
      }
      accountId = channel.youtubeChannelId;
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
      accountId = post.socialAccount.platformUserId;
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

    const existingMetadata = asRecord(post.metadata);
    const pendingPublishId =
      typeof existingMetadata.providerPublishId === "string"
        ? existingMetadata.providerPublishId
        : null;
    if (post.platform === "TIKTOK" && pendingPublishId) {
      const status = await fetchTikTokPublishStatus(
        pendingPublishId,
        accessToken,
      );
      if (status.status === "FAILED") {
        throw new Error(status.failureReason ?? "TikTok publishing failed.");
      }
      if (status.status !== "PUBLISH_COMPLETE") {
        await db.scheduledPost.update({
          where: { id: post.id },
          data: { metadata: { ...existingMetadata, lastStatus: status.status } },
        });
        return post.id;
      }
      const platformPostId = status.postId ?? pendingPublishId;
      await markPublished(
        post.id,
        post.clipId,
        platformPostId,
        `https://www.tiktok.com/@${accountId}/video/${platformPostId}`,
        existingMetadata,
      );
      return post.id;
    }

    const result = await publishClip({
      platform,
      videoUrl: post.clip.videoUrl,
      title: post.title ?? post.clip.title,
      description: post.description ?? post.clip.description ?? "",
      hashtags: post.hashtags.length ? post.hashtags : post.clip.hashtags,
      accountId,
      accessToken,
      privacy: "public",
    });

    if (result.status === "publishing") {
      await db.scheduledPost.update({
        where: { id: post.id },
        data: {
          platformPostId: null,
          failureReason: null,
          metadata: {
            ...existingMetadata,
            providerPublishId: result.platformPostId,
            lastStatus: "PROCESSING_DOWNLOAD",
            url: result.url,
          },
        },
      });
      return post.id;
    }

    await markPublished(
      post.id,
      post.clipId,
      result.platformPostId,
      result.url,
      existingMetadata,
      new Date(result.publishedAt),
    );
    return post.id;
  } catch (error) {
    await db.scheduledPost.update({
      where: { id: candidate.id },
      data: {
        status: "FAILED",
        failureReason:
          error instanceof Error
            ? error.message.slice(0, 2000)
            : "Unknown publishing error",
      },
    });
    throw error;
  }
}

async function markPublished(
  scheduledPostId: string,
  clipId: string,
  platformPostId: string,
  url: string,
  metadata: Record<string, unknown>,
  publishedAt = new Date(),
) {
  await db.$transaction([
    db.scheduledPost.update({
      where: { id: scheduledPostId },
      data: {
        status: "PUBLISHED",
        publishedAt,
        platformPostId,
        failureReason: null,
        metadata: { ...metadata, url, lastStatus: "PUBLISH_COMPLETE" },
      },
    }),
    db.clip.update({
      where: { id: clipId },
      data: { status: "POSTED" },
    }),
  ]);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
