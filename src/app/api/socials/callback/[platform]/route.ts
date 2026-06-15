import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ApiError,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { encryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { verifyOAuthState } from "@/lib/oauth-state";
import { exchangeSocialOAuthCode } from "@/lib/social-oauth";

const platformSchema = z.enum(["tiktok", "instagram"]);
const platformMap = {
  tiktok: "TIKTOK",
  instagram: "INSTAGRAM",
} as const;

export const GET = withApiHandler(
  async (
    request,
    { params }: { params: Promise<{ platform: string }> },
  ) => {
    const platformResult = platformSchema.safeParse((await params).platform);
    if (!platformResult.success) {
      throw new ApiError(404, "Unsupported social platform.", "PLATFORM_NOT_FOUND");
    }
    const platform = platformResult.data;
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const stateValue = url.searchParams.get("state");
    if (url.searchParams.get("error")) {
      throw new ApiError(400, "Social authorization was declined.", "OAUTH_DECLINED");
    }
    if (!code || !stateValue) {
      throw new ApiError(400, "OAuth callback is incomplete.", "INVALID_OAUTH_CALLBACK");
    }

    const context = await requireApiContext();
    requireWorkspacePermission(context, "connections:manage");
    const state = verifyOAuthState(stateValue, platform);
    if (
      state.userId !== context.userId ||
      state.workspaceId !== context.workspaceId
    ) {
      throw new ApiError(403, "OAuth state does not match this session.", "OAUTH_STATE_MISMATCH");
    }

    const tokens = await exchangeSocialOAuthCode(platform, code);
    await db.socialAccount.upsert({
      where: {
        workspaceId_platform_platformUserId: {
          workspaceId: context.workspaceId,
          platform: platformMap[platform],
          platformUserId: tokens.platformUserId,
        },
      },
      create: {
        workspaceId: context.workspaceId,
        platform: platformMap[platform],
        platformUserId: tokens.platformUserId,
        username: tokens.username,
        displayName: tokens.displayName,
        avatarUrl: tokens.avatarUrl,
        accessTokenEncrypted: encryptSecret(tokens.accessToken),
        refreshTokenEncrypted: tokens.refreshToken
          ? encryptSecret(tokens.refreshToken)
          : null,
        tokenExpiresAt: tokens.expiresAt,
        metadata: { refreshExpiresAt: tokens.refreshExpiresAt?.toISOString() },
      },
      update: {
        username: tokens.username,
        displayName: tokens.displayName,
        avatarUrl: tokens.avatarUrl,
        accessTokenEncrypted: encryptSecret(tokens.accessToken),
        refreshTokenEncrypted: tokens.refreshToken
          ? encryptSecret(tokens.refreshToken)
          : undefined,
        tokenExpiresAt: tokens.expiresAt,
        metadata: { refreshExpiresAt: tokens.refreshExpiresAt?.toISOString() },
      },
    });

    return NextResponse.redirect(
      new URL(`/connections/socials?connected=${platform}`, request.url),
    );
  },
);
