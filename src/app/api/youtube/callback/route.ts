import { NextResponse } from "next/server";
import {
  ApiError,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { encryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { verifyOAuthState } from "@/lib/oauth-state";
import {
  exchangeYouTubeOAuthCode,
  fetchYouTubeChannel,
} from "@/lib/youtube";

export const GET = withApiHandler(async (request) => {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const stateValue = url.searchParams.get("state");
  const providerError = url.searchParams.get("error");
  if (providerError) {
    throw new ApiError(400, "YouTube authorization was declined.", "OAUTH_DECLINED");
  }
  if (!code || !stateValue) {
    throw new ApiError(400, "OAuth callback is incomplete.", "INVALID_OAUTH_CALLBACK");
  }

  const context = await requireApiContext();
  requireWorkspacePermission(context, "connections:manage");
  const state = verifyOAuthState(stateValue, "youtube");
  if (
    state.userId !== context.userId ||
    state.workspaceId !== context.workspaceId
  ) {
    throw new ApiError(403, "OAuth state does not match this session.", "OAUTH_STATE_MISMATCH");
  }

  const tokens = await exchangeYouTubeOAuthCode(code);
  const channel = await fetchYouTubeChannel(tokens.accessToken);
  await db.youTubeChannel.upsert({
    where: {
      workspaceId_youtubeChannelId: {
        workspaceId: context.workspaceId,
        youtubeChannelId: channel.id,
      },
    },
    create: {
      workspaceId: context.workspaceId,
      youtubeChannelId: channel.id,
      title: channel.title,
      handle: channel.handle,
      thumbnailUrl: channel.thumbnailUrl,
      subscriberCount: channel.subscriberCount,
      videoCount: channel.videoCount,
      accessTokenEncrypted: encryptSecret(tokens.accessToken),
      refreshTokenEncrypted: tokens.refreshToken
        ? encryptSecret(tokens.refreshToken)
        : null,
      tokenExpiresAt: tokens.expiresAt,
      metadata: { uploadsPlaylistId: channel.uploadsPlaylistId },
      lastSyncedAt: new Date(),
    },
    update: {
      workspaceId: context.workspaceId,
      title: channel.title,
      handle: channel.handle,
      thumbnailUrl: channel.thumbnailUrl,
      subscriberCount: channel.subscriberCount,
      videoCount: channel.videoCount,
      accessTokenEncrypted: encryptSecret(tokens.accessToken),
      refreshTokenEncrypted: tokens.refreshToken
        ? encryptSecret(tokens.refreshToken)
        : undefined,
      tokenExpiresAt: tokens.expiresAt,
      metadata: { uploadsPlaylistId: channel.uploadsPlaylistId },
      lastSyncedAt: new Date(),
    },
  });

  return NextResponse.redirect(
    new URL("/connections/youtube?connected=true", request.url),
  );
});
