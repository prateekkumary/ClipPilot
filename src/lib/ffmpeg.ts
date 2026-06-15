import "server-only";

import { z } from "zod";
import { ApiError } from "@/lib/api";
import { env, isDemoMode } from "@/lib/env";

export interface RenderClipInput {
  sourceUrl: string;
  startTime: number;
  endTime: number;
  aspectRatio: "9:16";
  captionStyle: string;
  faceTracking: boolean;
  transcript: Array<{ start: number; end: number; text: string }>;
}

export interface RenderClipResult {
  videoUrl: string;
  thumbnailUrl: string;
  duration: number;
}

const renderSchema = z.object({
  videoUrl: z.url(),
  thumbnailUrl: z.url(),
  duration: z.number().positive(),
});

export async function renderVerticalClip(
  input: RenderClipInput,
): Promise<RenderClipResult> {
  if (isDemoMode) {
    return {
      videoUrl: `/mock/renders/${crypto.randomUUID()}.mp4`,
      thumbnailUrl: `/mock/renders/${crypto.randomUUID()}.jpg`,
      duration: input.endTime - input.startTime,
    };
  }
  if (!env.MEDIA_WORKER_URL || !env.MEDIA_WORKER_SECRET) {
    throw new ApiError(
      503,
      "Media worker is not configured.",
      "MEDIA_WORKER_NOT_CONFIGURED",
    );
  }

  const response = await fetch(new URL("/v1/render", env.MEDIA_WORKER_URL), {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.MEDIA_WORKER_SECRET}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(input),
    cache: "no-store",
    signal: AbortSignal.timeout(240_000),
  });
  const payload: unknown = await response.json();
  if (!response.ok) {
    throw new ApiError(
      502,
      "Media worker could not render the clip.",
      "MEDIA_WORKER_ERROR",
    );
  }
  const parsed = renderSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError(
      502,
      "Media worker returned an invalid render response.",
      "MEDIA_WORKER_INVALID_RESPONSE",
    );
  }
  return parsed.data;
}

export async function generateCaptionTrack(
  transcript: RenderClipInput["transcript"],
  captionStyle = "impact",
) {
  return transcript.map((segment) => ({
    ...segment,
    style: captionStyle,
  }));
}
