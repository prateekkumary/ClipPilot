import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ApiError,
  assertSameOrigin,
  enforceRateLimit,
  parseJson,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";
import { clips } from "@/lib/mock-data";

const updateClipSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2200).optional(),
    hashtags: z
      .array(z.string().trim().regex(/^#[A-Za-z0-9_]+$/).max(80))
      .max(30)
      .optional(),
    captionStyle: z.enum(["impact", "minimal", "karaoke"]).optional(),
    captions: z
      .array(
        z
          .object({
            text: z.string().trim().min(1).max(500),
            startTime: z.number().min(0),
            endTime: z.number().positive(),
          })
          .refine(
            (caption) => caption.endTime > caption.startTime,
            "Caption end time must be after its start time.",
          ),
      )
      .max(500)
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "No changes supplied.");

export const GET = withApiHandler(
  async (
    request,
    { params }: { params: Promise<{ id: string }> },
  ) => {
    const context = await requireApiContext();
    requireWorkspacePermission(context, "clips:read");
    await enforceRateLimit(request, "api", context.userId);
    const { id } = await params;
    if (!id || id.length > 128) {
      throw new ApiError(400, "Invalid clip ID.", "VALIDATION_ERROR");
    }

    if (context.demo) {
      const clip = clips.find((item) => item.id === id) ?? clips[0];
      return NextResponse.json({
        clip: {
          ...clip,
          description:
            "Most people obsess over finding the perfect idea. The real advantage is building a system that consistently gets good ideas in front of the right people.",
          hashtags: ["#creatoreconomy", "#buildinpublic", "#startups", "#growth"],
          captionStyle: "impact",
          videoId: "v-1",
          videoUrl: null,
          captions: [
            {
              text: "The idea is not the hard part. Building the system that gets it to people is.",
              startTime: 0,
              endTime: 8,
            },
          ],
        },
      });
    }

    const clip = await db.clip.findFirst({
      where: { id, video: { workspaceId: context.workspaceId } },
      include: {
        video: { select: { title: true } },
        captions: { orderBy: { startTime: "asc" } },
      },
    });
    if (!clip) {
      throw new ApiError(404, "Clip not found.", "CLIP_NOT_FOUND");
    }

    return NextResponse.json({
      clip: {
        id: clip.id,
        videoId: clip.videoId,
        title: clip.title,
        description: clip.description ?? "",
        source: clip.video.title,
        duration: formatDuration(clip.duration),
        durationSeconds: clip.duration,
        viralScore: clip.viralScore,
        hookScore: clip.hookScore,
        retentionScore: clip.retentionScore,
        status: clip.status,
        captionStyle: clip.captionStyle,
        videoUrl: clip.videoUrl,
        thumbnailUrl: clip.thumbnailUrl,
        hashtags: clip.hashtags,
        platformTargets: clip.platformTargets,
        captions: clip.captions,
        accent: "from-violet-700 via-fuchsia-600 to-orange-500",
      },
    });
  },
);

export const PATCH = withApiHandler(
  async (
    request,
    { params }: { params: Promise<{ id: string }> },
  ) => {
    assertSameOrigin(request);
    const context = await requireApiContext();
    requireWorkspacePermission(context, "clips:update");
    await enforceRateLimit(request, "api", context.userId);
    const { id } = await params;
    if (!id || id.length > 128) {
      throw new ApiError(400, "Invalid clip ID.", "VALIDATION_ERROR");
    }
    const input = await parseJson(request, updateClipSchema);

    if (context.demo) {
      return NextResponse.json({
        clip: { id, ...input, updatedAt: new Date().toISOString() },
      });
    }

    const clip = await db.clip.findFirst({
      where: { id, video: { workspaceId: context.workspaceId } },
      select: { id: true },
    });
    if (!clip) {
      throw new ApiError(404, "Clip not found.", "CLIP_NOT_FOUND");
    }

    const { captions, ...clipChanges } = input;
    const updated = await db.$transaction(async (transaction) => {
      if (captions) {
        await transaction.caption.deleteMany({ where: { clipId: id } });
        if (captions.length > 0) {
          await transaction.caption.createMany({
            data: captions.map((caption) => ({ clipId: id, ...caption })),
          });
        }
      }
      return transaction.clip.update({
        where: { id },
        data: clipChanges,
      });
    });
    return NextResponse.json({ clip: updated });
  },
);

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}
