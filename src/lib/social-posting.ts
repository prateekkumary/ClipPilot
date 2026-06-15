import "server-only";

import { ApiError } from "@/lib/api";
import { isDemoMode } from "@/lib/env";

export type PublishPlatform = "tiktok" | "instagram" | "youtube";

export interface PublishRequest {
  platform: PublishPlatform;
  videoUrl: string;
  title: string;
  description: string;
  hashtags: string[];
  accountId: string;
  accessToken: string;
  privacy?: "public" | "private";
}

export interface PublishResult {
  platformPostId: string;
  publishedAt: string;
  url: string;
  status: "publishing" | "published";
}

export interface PlatformAnalytics {
  views: number;
  likes: number;
  comments: number;
  shares: number;
}

export async function publishClip(
  request: PublishRequest,
): Promise<PublishResult> {
  validateMediaUrl(request.videoUrl);
  if (isDemoMode) return mockPublishResult(request.platform, request.accountId);

  switch (request.platform) {
    case "tiktok":
      return publishToTikTok(request);
    case "instagram":
      return publishToInstagram(request);
    case "youtube":
      return publishToYouTubeShorts(request);
  }
}

async function publishToTikTok(
  request: PublishRequest,
): Promise<PublishResult> {
  const creatorResponse = await fetch(
    "https://open.tiktokapis.com/v2/post/publish/creator_info/query/",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${request.accessToken}`,
        "content-type": "application/json; charset=UTF-8",
      },
      body: "{}",
      cache: "no-store",
    },
  );
  const creator = (await creatorResponse.json()) as {
    data?: { privacy_level_options?: string[] };
    error?: { code?: string; message?: string };
  };
  if (
    !creatorResponse.ok ||
    (creator.error?.code && creator.error.code !== "ok")
  ) {
    throw new ApiError(
      502,
      creator.error?.message ?? "Unable to query TikTok creator settings.",
      "TIKTOK_API_ERROR",
    );
  }
  const options = creator.data?.privacy_level_options ?? ["SELF_ONLY"];
  const privacy =
    request.privacy === "public" && options.includes("PUBLIC_TO_EVERYONE")
      ? "PUBLIC_TO_EVERYONE"
      : options[0] ?? "SELF_ONLY";

  const response = await fetch(
    "https://open.tiktokapis.com/v2/post/publish/video/init/",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${request.accessToken}`,
        "content-type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        post_info: {
          title: buildCaption(request),
          privacy_level: privacy,
          disable_duet: false,
          disable_comment: false,
          disable_stitch: false,
          video_cover_timestamp_ms: 1000,
          brand_content_toggle: false,
          brand_organic_toggle: false,
          is_aigc: true,
        },
        source_info: {
          source: "PULL_FROM_URL",
          video_url: request.videoUrl,
        },
      }),
      cache: "no-store",
    },
  );
  const payload = (await response.json()) as {
    data?: { publish_id?: string };
    error?: { code?: string; message?: string };
  };
  if (
    !response.ok ||
    !payload.data?.publish_id ||
    (payload.error?.code && payload.error.code !== "ok")
  ) {
    throw new ApiError(
      502,
      payload.error?.message ?? "TikTok publish initialization failed.",
      "TIKTOK_PUBLISH_FAILED",
    );
  }
  return {
    platformPostId: payload.data.publish_id,
    publishedAt: new Date().toISOString(),
    url: `https://www.tiktok.com/@${request.accountId}`,
    status: "publishing",
  };
}

async function publishToInstagram(
  request: PublishRequest,
): Promise<PublishResult> {
  const containerResponse = await fetch(
    `https://graph.instagram.com/${encodeURIComponent(request.accountId)}/media`,
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        media_type: "REELS",
        video_url: request.videoUrl,
        caption: buildCaption(request),
        share_to_feed: "true",
        access_token: request.accessToken,
      }),
      cache: "no-store",
    },
  );
  const container = (await containerResponse.json()) as {
    id?: string;
    error?: { message?: string };
  };
  if (!containerResponse.ok || !container.id) {
    throw new ApiError(
      502,
      container.error?.message ?? "Instagram media creation failed.",
      "INSTAGRAM_PUBLISH_FAILED",
    );
  }

  await waitForInstagramContainer(container.id, request.accessToken);
  const publishResponse = await fetch(
    `https://graph.instagram.com/${encodeURIComponent(request.accountId)}/media_publish`,
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        creation_id: container.id,
        access_token: request.accessToken,
      }),
      cache: "no-store",
    },
  );
  const published = (await publishResponse.json()) as {
    id?: string;
    error?: { message?: string };
  };
  if (!publishResponse.ok || !published.id) {
    throw new ApiError(
      502,
      published.error?.message ?? "Instagram publishing failed.",
      "INSTAGRAM_PUBLISH_FAILED",
    );
  }
  return {
    platformPostId: published.id,
    publishedAt: new Date().toISOString(),
    url: `https://www.instagram.com/${request.accountId}/`,
    status: "published",
  };
}

async function publishToYouTubeShorts(
  request: PublishRequest,
): Promise<PublishResult> {
  const source = await fetch(request.videoUrl, { cache: "no-store" });
  if (!source.ok || !source.body) {
    throw new ApiError(502, "Unable to read rendered video.", "MEDIA_UNAVAILABLE");
  }
  const contentLength = source.headers.get("content-length");
  const initiate = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${request.accessToken}`,
        "content-type": "application/json",
        "x-upload-content-type": source.headers.get("content-type") ?? "video/mp4",
        ...(contentLength
          ? { "x-upload-content-length": contentLength }
          : {}),
      },
      body: JSON.stringify({
        snippet: {
          title: request.title.slice(0, 100),
          description: buildCaption(request),
          tags: request.hashtags.map((tag) => tag.replace(/^#/, "")),
          categoryId: "22",
        },
        status: {
          privacyStatus: request.privacy === "private" ? "private" : "public",
          selfDeclaredMadeForKids: false,
          containsSyntheticMedia: true,
        },
      }),
      cache: "no-store",
    },
  );
  const uploadUrl = initiate.headers.get("location");
  if (!initiate.ok || !uploadUrl) {
    throw new ApiError(
      502,
      "YouTube resumable upload could not be initialized.",
      "YOUTUBE_PUBLISH_FAILED",
    );
  }

  const upload = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "content-type": source.headers.get("content-type") ?? "video/mp4",
      ...(contentLength ? { "content-length": contentLength } : {}),
    },
    body: source.body,
    duplex: "half",
  } as RequestInit & { duplex: "half" });
  const published = (await upload.json()) as {
    id?: string;
    error?: { message?: string };
  };
  if (!upload.ok || !published.id) {
    throw new ApiError(
      502,
      published.error?.message ?? "YouTube upload failed.",
      "YOUTUBE_PUBLISH_FAILED",
    );
  }
  return {
    platformPostId: published.id,
    publishedAt: new Date().toISOString(),
    url: `https://www.youtube.com/shorts/${published.id}`,
    status: "published",
  };
}

async function waitForInstagramContainer(
  containerId: string,
  accessToken: string,
) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await fetch(
      `https://graph.instagram.com/${encodeURIComponent(containerId)}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`,
      { cache: "no-store" },
    );
    const status = (await response.json()) as {
      status_code?: string;
      status?: string;
    };
    if (status.status_code === "FINISHED") return;
    if (status.status_code === "ERROR" || status.status_code === "EXPIRED") {
      throw new ApiError(
        502,
        status.status ?? "Instagram media processing failed.",
        "INSTAGRAM_PROCESSING_FAILED",
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  throw new ApiError(
    504,
    "Instagram media processing timed out.",
    "INSTAGRAM_PROCESSING_TIMEOUT",
  );
}

function buildCaption(request: PublishRequest) {
  return [request.description, request.hashtags.join(" ")]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 2200);
}

function validateMediaUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:") {
    throw new ApiError(400, "Media URL must use HTTPS.", "INVALID_MEDIA_URL");
  }
}

function mockPublishResult(
  platform: PublishPlatform,
  accountId: string,
): PublishResult {
  const id = `${platform}-${accountId}-${Date.now()}`;
  return {
    platformPostId: id,
    publishedAt: new Date().toISOString(),
    url: `https://example.com/${platform}/${id}`,
    status: "published",
  };
}

export async function fetchPlatformAnalytics(
  platform: PublishPlatform,
  postId: string,
  accessToken: string,
): Promise<PlatformAnalytics> {
  if (isDemoMode) {
    return {
      views: 120000,
      likes: 8400,
      comments: 420,
      shares: 1800,
    };
  }

  if (platform === "tiktok") {
    return fetchTikTokAnalytics(postId, accessToken);
  }
  if (platform === "instagram") {
    return fetchInstagramAnalytics(postId, accessToken);
  }
  return fetchYouTubeAnalytics(postId, accessToken);
}

export async function fetchTikTokPublishStatus(
  publishId: string,
  accessToken: string,
) {
  const response = await fetch(
    "https://open.tiktokapis.com/v2/post/publish/status/fetch/",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({ publish_id: publishId }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    },
  );
  const payload = (await response.json()) as {
    data?: {
      status?: string;
      fail_reason?: string;
      publicaly_available_post_id?: Array<string | number>;
    };
    error?: { code?: string; message?: string };
  };
  if (
    !response.ok ||
    (payload.error?.code && payload.error.code !== "ok")
  ) {
    throw new ApiError(
      502,
      payload.error?.message ?? "Unable to read TikTok publish status.",
      "TIKTOK_STATUS_FAILED",
    );
  }
  return {
    status: payload.data?.status ?? "PROCESSING_DOWNLOAD",
    failureReason: payload.data?.fail_reason,
    postId: payload.data?.publicaly_available_post_id?.[0]?.toString(),
  };
}

async function fetchTikTokAnalytics(
  postId: string,
  accessToken: string,
): Promise<PlatformAnalytics> {
  const fields = "id,view_count,like_count,comment_count,share_count";
  const response = await fetch(
    `https://open.tiktokapis.com/v2/video/query/?fields=${fields}`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ filters: { video_ids: [postId] } }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    },
  );
  const payload = (await response.json()) as {
    data?: {
      videos?: Array<{
        view_count?: number;
        like_count?: number;
        comment_count?: number;
        share_count?: number;
      }>;
    };
    error?: { code?: string; message?: string };
  };
  const video = payload.data?.videos?.[0];
  if (
    !response.ok ||
    !video ||
    (payload.error?.code && payload.error.code !== "ok")
  ) {
    throw new ApiError(
      502,
      payload.error?.message ?? "Unable to sync TikTok analytics.",
      "TIKTOK_ANALYTICS_FAILED",
    );
  }
  return {
    views: video.view_count ?? 0,
    likes: video.like_count ?? 0,
    comments: video.comment_count ?? 0,
    shares: video.share_count ?? 0,
  };
}

async function fetchInstagramAnalytics(
  postId: string,
  accessToken: string,
): Promise<PlatformAnalytics> {
  const url = new URL(
    `https://graph.instagram.com/${encodeURIComponent(postId)}/insights`,
  );
  url.searchParams.set("metric", "views,likes,comments,shares");
  url.searchParams.set("access_token", accessToken);
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const payload = (await response.json()) as {
    data?: Array<{
      name?: string;
      values?: Array<{ value?: number }>;
      total_value?: { value?: number };
    }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new ApiError(
      502,
      payload.error?.message ?? "Unable to sync Instagram analytics.",
      "INSTAGRAM_ANALYTICS_FAILED",
    );
  }
  const metrics = Object.fromEntries(
    (payload.data ?? []).map((metric) => [
      metric.name,
      metric.total_value?.value ?? metric.values?.[0]?.value ?? 0,
    ]),
  );
  return {
    views: metrics.views ?? 0,
    likes: metrics.likes ?? 0,
    comments: metrics.comments ?? 0,
    shares: metrics.shares ?? 0,
  };
}

async function fetchYouTubeAnalytics(
  postId: string,
  accessToken: string,
): Promise<PlatformAnalytics> {
  const url = new URL("https://www.googleapis.com/youtube/v3/videos");
  url.searchParams.set("part", "statistics");
  url.searchParams.set("id", postId);
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const payload = (await response.json()) as {
    items?: Array<{
      statistics?: {
        viewCount?: string;
        likeCount?: string;
        commentCount?: string;
      };
    }>;
    error?: { message?: string };
  };
  const statistics = payload.items?.[0]?.statistics;
  if (!response.ok || !statistics) {
    throw new ApiError(
      502,
      payload.error?.message ?? "Unable to sync YouTube analytics.",
      "YOUTUBE_ANALYTICS_FAILED",
    );
  }
  return {
    views: Number(statistics.viewCount ?? 0),
    likes: Number(statistics.likeCount ?? 0),
    comments: Number(statistics.commentCount ?? 0),
    shares: 0,
  };
}
