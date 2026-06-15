import "server-only";

import { ApiError } from "@/lib/api";
import { env, integrationConfigured, isDemoMode } from "@/lib/env";
import { createOAuthState } from "@/lib/oauth-state";

export interface YouTubeChannelSummary {
  id: string;
  title: string;
  handle: string;
  subscriberCount: number;
  videoCount: number;
  thumbnailUrl?: string;
  uploadsPlaylistId?: string;
}

export interface YouTubeVideoSummary {
  id: string;
  title: string;
  description: string;
  durationSeconds: number;
  publishedAt: string;
  thumbnailUrl?: string;
}

export interface YouTubeTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
}

function requireYouTubeConfiguration() {
  if (!integrationConfigured("youtube") || !env.APP_URL) {
    throw new ApiError(
      503,
      "YouTube integration is not configured.",
      "INTEGRATION_NOT_CONFIGURED",
    );
  }
}

export function getYouTubeRedirectUri() {
  if (!env.APP_URL) throw new Error("APP_URL is required.");
  return new URL("/api/youtube/callback", env.APP_URL).toString();
}

export async function createYouTubeAuthorizationUrl(
  workspaceId: string,
  userId: string,
) {
  if (isDemoMode) {
    return `/connections/youtube?mock=connected&workspace=${workspaceId}`;
  }
  requireYouTubeConfiguration();

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", env.YOUTUBE_CLIENT_ID!);
  url.searchParams.set("redirect_uri", getYouTubeRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set(
    "scope",
    [
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/youtube.upload",
    ].join(" "),
  );
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set(
    "state",
    createOAuthState({ provider: "youtube", workspaceId, userId }),
  );
  return url.toString();
}

export async function exchangeYouTubeOAuthCode(
  code: string,
): Promise<YouTubeTokens> {
  requireYouTubeConfiguration();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.YOUTUBE_CLIENT_ID!,
      client_secret: env.YOUTUBE_CLIENT_SECRET!,
      redirect_uri: getYouTubeRedirectUri(),
      grant_type: "authorization_code",
    }),
    cache: "no-store",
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
      payload.error_description ?? "YouTube token exchange failed.",
      "YOUTUBE_OAUTH_FAILED",
    );
  }
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresAt: new Date(Date.now() + (payload.expires_in ?? 3600) * 1000),
  };
}

export async function refreshYouTubeAccessToken(refreshToken: string) {
  requireYouTubeConfiguration();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: env.YOUTUBE_CLIENT_ID!,
      client_secret: env.YOUTUBE_CLIENT_SECRET!,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const payload = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
  };
  if (!response.ok || !payload.access_token) {
    throw new ApiError(
      502,
      payload.error_description ?? "YouTube token refresh failed.",
      "YOUTUBE_REFRESH_FAILED",
    );
  }
  return {
    accessToken: payload.access_token,
    expiresAt: new Date(Date.now() + (payload.expires_in ?? 3600) * 1000),
  };
}

export async function fetchYouTubeChannel(
  accessToken?: string,
): Promise<YouTubeChannelSummary> {
  if (isDemoMode && !accessToken) {
    return {
      id: "UC_CLIPFLOW_DEMO",
      title: "Jordan Creates",
      handle: "@jordancreates",
      subscriberCount: 126000,
      videoCount: 84,
      uploadsPlaylistId: "UU_CLIPFLOW_DEMO",
    };
  }
  if (!accessToken) {
    throw new ApiError(401, "YouTube access token is missing.", "TOKEN_MISSING");
  }

  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true",
    {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );
  const payload = (await response.json()) as {
    items?: Array<{
      id: string;
      snippet: {
        title: string;
        customUrl?: string;
        thumbnails?: { high?: { url: string }; default?: { url: string } };
      };
      statistics: { subscriberCount?: string; videoCount?: string };
      contentDetails?: { relatedPlaylists?: { uploads?: string } };
    }>;
    error?: { message?: string };
  };
  const channel = payload.items?.[0];
  if (!response.ok || !channel) {
    throw new ApiError(
      502,
      payload.error?.message ?? "Unable to fetch YouTube channel.",
      "YOUTUBE_API_ERROR",
    );
  }
  return {
    id: channel.id,
    title: channel.snippet.title,
    handle: channel.snippet.customUrl ?? channel.snippet.title,
    subscriberCount: Number(channel.statistics.subscriberCount ?? 0),
    videoCount: Number(channel.statistics.videoCount ?? 0),
    thumbnailUrl:
      channel.snippet.thumbnails?.high?.url ??
      channel.snippet.thumbnails?.default?.url,
    uploadsPlaylistId: channel.contentDetails?.relatedPlaylists?.uploads,
  };
}

export async function fetchChannelVideos(
  accessToken?: string,
  uploadsPlaylistId?: string,
): Promise<YouTubeVideoSummary[]> {
  if (isDemoMode && !accessToken) {
    return [
      {
        id: "yt-demo-1",
        title: "I Built a $100K Product in 30 Days",
        description: "The complete build-in-public breakdown.",
        durationSeconds: 1722,
        publishedAt: "2026-06-12T10:00:00.000Z",
      },
    ];
  }
  if (!accessToken || !uploadsPlaylistId) {
    throw new ApiError(
      400,
      "YouTube channel token or uploads playlist is missing.",
      "YOUTUBE_CHANNEL_INCOMPLETE",
    );
  }

  const playlistResponse = await fetch(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${encodeURIComponent(uploadsPlaylistId)}`,
    {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );
  const playlistPayload = (await playlistResponse.json()) as {
    items?: Array<{
      contentDetails: { videoId: string; videoPublishedAt?: string };
      snippet: {
        title: string;
        description: string;
        publishedAt: string;
        thumbnails?: { high?: { url: string }; medium?: { url: string } };
      };
    }>;
    error?: { message?: string };
  };
  if (!playlistResponse.ok) {
    throw new ApiError(
      502,
      playlistPayload.error?.message ?? "Unable to fetch YouTube videos.",
      "YOUTUBE_API_ERROR",
    );
  }

  const items = playlistPayload.items ?? [];
  const ids = items.map((item) => item.contentDetails.videoId);
  if (ids.length === 0) return [];

  const detailsResponse = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(ids.join(","))}`,
    {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    },
  );
  const detailsPayload = (await detailsResponse.json()) as {
    items?: Array<{ id: string; contentDetails: { duration: string } }>;
  };
  if (!detailsResponse.ok) {
    throw new ApiError(
      502,
      "Unable to fetch YouTube video durations.",
      "YOUTUBE_API_ERROR",
    );
  }
  const durations = new Map(
    (detailsPayload.items ?? []).map((item) => [
      item.id,
      parseIsoDuration(item.contentDetails.duration),
    ]),
  );

  return items.map((item) => ({
    id: item.contentDetails.videoId,
    title: item.snippet.title,
    description: item.snippet.description,
    durationSeconds: durations.get(item.contentDetails.videoId) ?? 0,
    publishedAt:
      item.contentDetails.videoPublishedAt ?? item.snippet.publishedAt,
    thumbnailUrl:
      item.snippet.thumbnails?.high?.url ??
      item.snippet.thumbnails?.medium?.url,
  }));
}

function parseIsoDuration(value: string) {
  const match = value.match(
    /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/,
  );
  if (!match) return 0;
  return (
    Number(match[1] ?? 0) * 86400 +
    Number(match[2] ?? 0) * 3600 +
    Number(match[3] ?? 0) * 60 +
    Number(match[4] ?? 0)
  );
}
