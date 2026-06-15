import "server-only";

import { ApiError } from "@/lib/api";
import { env, integrationConfigured, isDemoMode } from "@/lib/env";
import { createOAuthState } from "@/lib/oauth-state";
import type { PublishPlatform } from "@/lib/social-posting";

export interface SocialOAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  refreshExpiresAt?: Date;
  platformUserId: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
}

function redirectUri(platform: PublishPlatform) {
  if (!env.APP_URL) throw new Error("APP_URL is required.");
  return new URL(`/api/socials/callback/${platform}`, env.APP_URL).toString();
}

export function createSocialAuthorizationUrl(
  platform: PublishPlatform,
  workspaceId: string,
  userId: string,
) {
  if (isDemoMode) {
    return `/connections/socials?mock=${platform}&workspace=${workspaceId}`;
  }

  if (platform === "youtube") {
    throw new ApiError(
      400,
      "Connect YouTube Shorts through the YouTube channel integration.",
      "USE_YOUTUBE_CONNECTION",
    );
  }

  if (!integrationConfigured(platform)) {
    throw new ApiError(
      503,
      `${platform} integration is not configured.`,
      "INTEGRATION_NOT_CONFIGURED",
    );
  }

  const state = createOAuthState({ provider: platform, workspaceId, userId });
  if (platform === "tiktok") {
    const url = new URL("https://www.tiktok.com/v2/auth/authorize/");
    url.searchParams.set("client_key", env.TIKTOK_CLIENT_ID!);
    url.searchParams.set(
      "scope",
      "user.info.basic,video.publish,video.upload,video.list",
    );
    url.searchParams.set("response_type", "code");
    url.searchParams.set("redirect_uri", redirectUri(platform));
    url.searchParams.set("state", state);
    return url.toString();
  }

  const url = new URL("https://www.instagram.com/oauth/authorize");
  url.searchParams.set("client_id", env.INSTAGRAM_CLIENT_ID!);
  url.searchParams.set("redirect_uri", redirectUri(platform));
  url.searchParams.set("response_type", "code");
  url.searchParams.set(
    "scope",
    "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights",
  );
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeSocialOAuthCode(
  platform: Exclude<PublishPlatform, "youtube">,
  code: string,
): Promise<SocialOAuthTokens> {
  if (platform === "tiktok") return exchangeTikTokCode(code);
  return exchangeInstagramCode(code);
}

export async function refreshSocialAccessToken(
  platform: Exclude<PublishPlatform, "youtube">,
  token: string,
) {
  if (platform === "tiktok") {
    const response = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: env.TIKTOK_CLIENT_ID!,
        client_secret: env.TIKTOK_CLIENT_SECRET!,
        grant_type: "refresh_token",
        refresh_token: token,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    const payload = (await response.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error_description?: string;
    };
    if (!response.ok || !payload.access_token) {
      throw new ApiError(
        502,
        payload.error_description ?? "TikTok token refresh failed.",
        "TIKTOK_REFRESH_FAILED",
      );
    }
    return {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
      expiresAt: new Date(Date.now() + (payload.expires_in ?? 86400) * 1000),
    };
  }

  const url = new URL("https://graph.instagram.com/refresh_access_token");
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", token);
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const payload = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: { message?: string };
  };
  if (!response.ok || !payload.access_token) {
    throw new ApiError(
      502,
      payload.error?.message ?? "Instagram token refresh failed.",
      "INSTAGRAM_REFRESH_FAILED",
    );
  }
  return {
    accessToken: payload.access_token,
    expiresAt: new Date(
      Date.now() + (payload.expires_in ?? 60 * 24 * 60 * 60) * 1000,
    ),
  };
}

async function exchangeTikTokCode(code: string): Promise<SocialOAuthTokens> {
  const tokenResponse = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: env.TIKTOK_CLIENT_ID!,
      client_secret: env.TIKTOK_CLIENT_SECRET!,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri("tiktok"),
    }),
    cache: "no-store",
  });
  const token = (await tokenResponse.json()) as {
    access_token?: string;
    refresh_token?: string;
    open_id?: string;
    expires_in?: number;
    refresh_expires_in?: number;
    error_description?: string;
  };
  if (!tokenResponse.ok || !token.access_token || !token.open_id) {
    throw new ApiError(
      502,
      token.error_description ?? "TikTok token exchange failed.",
      "TIKTOK_OAUTH_FAILED",
    );
  }

  const profileResponse = await fetch(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,avatar_url,display_name,username",
    {
      headers: { authorization: `Bearer ${token.access_token}` },
      cache: "no-store",
    },
  );
  const profile = (await profileResponse.json()) as {
    data?: {
      user?: {
        open_id: string;
        avatar_url?: string;
        display_name?: string;
        username?: string;
      };
    };
  };
  const user = profile.data?.user;
  return {
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresAt: new Date(Date.now() + (token.expires_in ?? 86400) * 1000),
    refreshExpiresAt: token.refresh_expires_in
      ? new Date(Date.now() + token.refresh_expires_in * 1000)
      : undefined,
    platformUserId: user?.open_id ?? token.open_id,
    username: user?.username ?? user?.display_name ?? token.open_id,
    displayName: user?.display_name,
    avatarUrl: user?.avatar_url,
  };
}

async function exchangeInstagramCode(code: string): Promise<SocialOAuthTokens> {
  const tokenResponse = await fetch(
    "https://api.instagram.com/oauth/access_token",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.INSTAGRAM_CLIENT_ID!,
        client_secret: env.INSTAGRAM_CLIENT_SECRET!,
        grant_type: "authorization_code",
        redirect_uri: redirectUri("instagram"),
        code,
      }),
      cache: "no-store",
    },
  );
  const token = (await tokenResponse.json()) as {
    access_token?: string;
    user_id?: string | number;
    error_message?: string;
  };
  if (!tokenResponse.ok || !token.access_token || !token.user_id) {
    throw new ApiError(
      502,
      token.error_message ?? "Instagram token exchange failed.",
      "INSTAGRAM_OAUTH_FAILED",
    );
  }

  const longLivedResponse = await fetch(
    `https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(env.INSTAGRAM_CLIENT_SECRET!)}&access_token=${encodeURIComponent(token.access_token)}`,
    { cache: "no-store" },
  );
  const longLived = (await longLivedResponse.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  const accessToken = longLived.access_token ?? token.access_token;
  const profileResponse = await fetch(
    `https://graph.instagram.com/me?fields=user_id,username,name,profile_picture_url&access_token=${encodeURIComponent(accessToken)}`,
    { cache: "no-store" },
  );
  const profile = (await profileResponse.json()) as {
    user_id?: string;
    id?: string;
    username?: string;
    name?: string;
    profile_picture_url?: string;
  };

  return {
    accessToken,
    expiresAt: longLived.expires_in
      ? new Date(Date.now() + longLived.expires_in * 1000)
      : undefined,
    platformUserId:
      profile.user_id ?? profile.id ?? String(token.user_id),
    username: profile.username ?? String(token.user_id),
    displayName: profile.name,
    avatarUrl: profile.profile_picture_url,
  };
}
