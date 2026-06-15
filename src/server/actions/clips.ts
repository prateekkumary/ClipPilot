"use server";

import { createClipGenerationJob } from "@/server/jobs/clip-generation";
import {
  ApiError,
  requireApiContext,
  requireWorkspacePermission,
} from "@/lib/api";
import { db } from "@/lib/db";
import type { GenerationPreferences } from "@/lib/generation-preferences";

export async function startClipGenerationAction(input: {
  videoId: string;
  requestedCount?: number;
  preferences?: GenerationPreferences;
}) {
  if (!input.videoId) {
    throw new Error("A video ID is required.");
  }

  const context = await requireApiContext();
  requireWorkspacePermission(context, "generation:start");
  return createClipGenerationJob(
    context.workspaceId,
    input.videoId,
    input.requestedCount ?? 6,
    input.preferences,
  );
}

export async function updateClipMetadataAction(input: {
  clipId: string;
  title?: string;
  description?: string;
  hashtags?: string[];
}) {
  if (!input.clipId) {
    throw new Error("A clip ID is required.");
  }

  const context = await requireApiContext();
  requireWorkspacePermission(context, "clips:update");
  if (context.demo) {
    return { ...input, updatedAt: new Date().toISOString() };
  }

  const clip = await db.clip.findFirst({
    where: {
      id: input.clipId,
      video: { workspaceId: context.workspaceId },
    },
    select: { id: true },
  });
  if (!clip) throw new ApiError(404, "Clip not found.", "CLIP_NOT_FOUND");

  return db.clip.update({
    where: { id: input.clipId },
    data: {
      title: input.title,
      description: input.description,
      hashtags: input.hashtags,
    },
  });
}
