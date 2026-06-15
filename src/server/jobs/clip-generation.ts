import {
  detectHighlights,
  extractTranscript,
  generateSocialMetadata,
} from "@/lib/ai";
import type { Prisma } from "@prisma/client";
import { generateCaptionTrack, renderVerticalClip } from "@/lib/ffmpeg";
import { ApiError } from "@/lib/api";
import { db } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import {
  defaultGenerationPreferences,
  parseGenerationPreferences,
  type GenerationPreferences,
} from "@/lib/generation-preferences";

export type ClipJobStage =
  | "fetching_metadata"
  | "extracting_transcript"
  | "detecting_hooks"
  | "scoring_moments"
  | "cutting_clips"
  | "adding_captions"
  | "rendering"
  | "complete"
  | "failed";

export interface ClipGenerationJob {
  id: string;
  workspaceId: string;
  videoId: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  stage: ClipJobStage;
  progress: number;
  requestedCount: number;
  preferences: GenerationPreferences;
  createdAt: string;
  clipIds?: string[];
  error?: string;
}

const mockJobs = new Map<string, ClipGenerationJob>();

export async function createClipGenerationJob(
  workspaceId: string,
  videoId: string,
  requestedCount = 6,
  preferences: GenerationPreferences = defaultGenerationPreferences,
): Promise<ClipGenerationJob> {
  if (!isDemoMode) {
    const job = await runSerializableTransaction(async (transaction) => {
      const [video, billingPlan, activeJob] = await Promise.all([
        transaction.video.findFirst({
          where: { id: videoId, workspaceId },
          select: { id: true },
        }),
        transaction.billingPlan.findUnique({
          where: { workspaceId },
          select: {
            id: true,
            tier: true,
            clipLimit: true,
            clipsUsed: true,
            reservedClips: true,
          },
        }),
        transaction.generationJob.findFirst({
          where: {
            workspaceId,
            videoId,
            status: { in: ["QUEUED", "RUNNING"] },
          },
          select: { id: true },
        }),
      ]);
      if (!video) {
        throw new ApiError(404, "Video not found.", "VIDEO_NOT_FOUND");
      }
      if (!billingPlan) {
        throw new ApiError(
          409,
          "Workspace billing is not initialized.",
          "BILLING_NOT_INITIALIZED",
        );
      }
      if (activeJob) {
        throw new ApiError(
          409,
          "This video already has an active generation job.",
          "GENERATION_ALREADY_RUNNING",
        );
      }
      if (
        billingPlan.tier !== "PRO" &&
        billingPlan.clipsUsed +
          billingPlan.reservedClips +
          requestedCount >
          billingPlan.clipLimit
      ) {
        throw new ApiError(
          402,
          "This generation would exceed the workspace clip limit.",
          "CLIP_LIMIT_EXCEEDED",
        );
      }

      await transaction.billingPlan.update({
        where: { id: billingPlan.id },
        data: { reservedClips: { increment: requestedCount } },
      });
      const created = await transaction.generationJob.create({
        data: {
          workspaceId,
          videoId,
          requestedCount,
          progress: 0,
          stage: "fetching_metadata",
          options: preferences as Prisma.InputJsonValue,
        },
      });
      await transaction.video.update({
        where: { id: videoId },
        data: { status: "PROCESSING" },
      });
      return created;
    });
    return {
      id: job.id,
      workspaceId: job.workspaceId,
      videoId: job.videoId,
      status: job.status.toLowerCase() as ClipGenerationJob["status"],
      stage: job.stage as ClipJobStage,
      progress: job.progress,
      requestedCount: job.requestedCount,
      preferences,
      createdAt: job.createdAt.toISOString(),
    };
  }

  const job: ClipGenerationJob = {
    id: crypto.randomUUID(),
    workspaceId,
    videoId,
    status: "queued",
    stage: "fetching_metadata",
    progress: 4,
    requestedCount,
    preferences,
    createdAt: new Date().toISOString(),
  };
  mockJobs.set(job.id, job);
  return job;
}

export async function getClipGenerationJob(
  workspaceId: string,
  jobId: string,
) {
  if (!isDemoMode) {
    const job = await db.generationJob.findFirst({
      where: { id: jobId, workspaceId },
    });
    if (!job) return null;

    return {
      id: job.id,
      workspaceId: job.workspaceId,
      videoId: job.videoId,
      status: job.status.toLowerCase() as ClipGenerationJob["status"],
      stage: job.stage as ClipJobStage,
      progress: job.progress,
      requestedCount: job.requestedCount,
      preferences: parseGenerationPreferences(job.options),
      createdAt: job.createdAt.toISOString(),
      clipIds:
        job.result &&
        typeof job.result === "object" &&
        !Array.isArray(job.result) &&
        Array.isArray((job.result as { clipIds?: unknown }).clipIds)
          ? (job.result as { clipIds: string[] }).clipIds
          : undefined,
      error: job.error ?? undefined,
    };
  }

  const job = mockJobs.get(jobId);
  if (!job || job.workspaceId !== workspaceId) return null;

  // The demo advances state on each poll. Replace this with a durable queue such
  // as Inngest, Trigger.dev, BullMQ, or a cloud-native job runner in production.
  const stages: ClipJobStage[] = [
    "fetching_metadata",
    "extracting_transcript",
    "detecting_hooks",
    "scoring_moments",
    "cutting_clips",
    "adding_captions",
    "rendering",
    "complete",
  ];
  const nextProgress = Math.min(100, job.progress + 14);
  const stageIndex = Math.min(
    stages.length - 1,
    Math.floor((nextProgress / 100) * stages.length),
  );
  const updated = {
    ...job,
    status: (nextProgress >= 100 ? "completed" : "running") as
      ClipGenerationJob["status"],
    progress: nextProgress,
    stage: stages[stageIndex],
    clipIds:
      nextProgress >= 100
        ? Array.from(
            { length: Math.min(job.requestedCount, 5) },
            (_, index) => `c-${index + 1}`,
          )
        : undefined,
  };
  mockJobs.set(job.id, updated);
  return updated;
}

export async function executeClipGenerationJob(job: ClipGenerationJob) {
  if (!isDemoMode) {
    await db.generationJob.update({
      where: { id: job.id },
      data: {
        status: "RUNNING",
        startedAt: new Date(),
        progress: 5,
        stage: "extracting_transcript",
      },
    });
  }

  const sourceUrl = isDemoMode
    ? `https://youtube.com/watch?v=${job.videoId}`
    : (
        await db.video.findFirstOrThrow({
          where: { id: job.videoId, workspaceId: job.workspaceId },
          select: { sourceUrl: true },
        })
      ).sourceUrl;
  if (!sourceUrl) {
    throw new ApiError(
      409,
      "Video source is not available for processing.",
      "VIDEO_SOURCE_UNAVAILABLE",
    );
  }

  const transcript = await extractTranscript(sourceUrl);
  await updateJobProgress(job.id, "detecting_hooks", 25);
  const preferences = job.preferences ?? defaultGenerationPreferences;
  const highlights = await detectHighlights(
    transcript,
    job.requestedCount,
    preferences,
  );
  await updateJobProgress(job.id, "cutting_clips", 45);

  const result: Array<{
    highlight: Awaited<ReturnType<typeof detectHighlights>>[number];
    metadata: Awaited<ReturnType<typeof generateSocialMetadata>>;
    render: Awaited<ReturnType<typeof renderVerticalClip>>;
    captionTrack: Awaited<ReturnType<typeof generateCaptionTrack>>;
  }> = [];
  for (const [index, highlight] of highlights.entries()) {
    const metadata = await generateSocialMetadata(highlight);
    const captionTrack = await generateCaptionTrack(
      transcript.filter(
        (segment) =>
          segment.end >= highlight.startTime &&
          segment.start <= highlight.endTime,
      ),
      preferences.captionStyle,
    );
    const render = await renderVerticalClip({
      sourceUrl,
      startTime: highlight.startTime,
      endTime: highlight.endTime,
      aspectRatio: "9:16",
      captionStyle: preferences.captionStyle,
      faceTracking: preferences.faceTracking,
      transcript: captionTrack,
    });

    result.push({ highlight, metadata, render, captionTrack });
    await updateJobProgress(
      job.id,
      index === highlights.length - 1 ? "adding_captions" : "rendering",
      50 + Math.round(((index + 1) / highlights.length) * 40),
    );
  }

  if (!isDemoMode) {
    const clipIds = await db.$transaction(async (transaction) => {
      const createdIds: string[] = [];
      for (const item of result) {
        const clip = await transaction.clip.create({
          data: {
            videoId: job.videoId,
            title: item.metadata.title,
            description: item.metadata.description,
            duration: Math.max(1, Math.round(item.render.duration)),
            startTime: item.highlight.startTime,
            endTime: item.highlight.endTime,
            viralScore: item.highlight.viralScore,
            hookScore: item.highlight.hookScore,
            retentionScore: item.highlight.retentionScore,
            captionStyle: preferences.captionStyle,
            status: "READY",
            videoUrl: item.render.videoUrl,
            thumbnailUrl: item.render.thumbnailUrl,
            platformTargets: ["TIKTOK", "INSTAGRAM", "YOUTUBE"],
            hashtags: item.metadata.hashtags,
            metadata: { rationale: item.highlight.rationale },
            captions: {
              create: item.captionTrack.map((caption) => ({
                text: caption.text,
                startTime: caption.start,
                endTime: caption.end,
                style: { preset: caption.style },
              })),
            },
          },
        });
        createdIds.push(clip.id);
      }

      await Promise.all([
        transaction.generationJob.update({
          where: { id: job.id },
          data: {
            status: "COMPLETED",
            stage: "complete",
            progress: 100,
            completedAt: new Date(),
            result: { clipIds: createdIds } as Prisma.InputJsonValue,
          },
        }),
        transaction.video.update({
          where: { id: job.videoId },
          data: { status: "CLIPS_READY" },
        }),
        transaction.billingPlan.updateMany({
          where: { workspaceId: job.workspaceId },
          data: { clipsUsed: { increment: createdIds.length } },
        }),
        transaction.billingPlan.updateMany({
          where: {
            workspaceId: job.workspaceId,
            reservedClips: { gte: job.requestedCount },
          },
          data: { reservedClips: { decrement: job.requestedCount } },
        }),
      ]);
      return createdIds;
    });
    return { clipIds };
  }

  return result;
}

export async function processNextClipGenerationJob() {
  if (isDemoMode) return null;

  const candidate = await db.generationJob.findFirst({
    where: { status: "QUEUED" },
    orderBy: { createdAt: "asc" },
  });
  if (!candidate) return null;

  const claimed = await db.generationJob.updateMany({
    where: { id: candidate.id, status: "QUEUED" },
    data: {
      status: "RUNNING",
      startedAt: new Date(),
      progress: 1,
    },
  });
  if (claimed.count !== 1) return null;

  const job: ClipGenerationJob = {
    id: candidate.id,
    workspaceId: candidate.workspaceId,
    videoId: candidate.videoId,
    status: "running",
    stage: candidate.stage as ClipJobStage,
    progress: candidate.progress,
    requestedCount: candidate.requestedCount,
    preferences: parseGenerationPreferences(candidate.options),
    createdAt: candidate.createdAt.toISOString(),
  };

  try {
    await executeClipGenerationJob(job);
    return job.id;
  } catch (error) {
    await db.$transaction([
      db.generationJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          stage: "failed",
          error:
            error instanceof Error
              ? error.message.slice(0, 2000)
              : "Unknown processing error",
          completedAt: new Date(),
        },
      }),
      db.video.update({
        where: { id: job.videoId },
        data: { status: "FAILED" },
      }),
      db.billingPlan.updateMany({
        where: {
          workspaceId: job.workspaceId,
          reservedClips: { gte: job.requestedCount },
        },
        data: { reservedClips: { decrement: job.requestedCount } },
      }),
    ]);
    throw error;
  }
}

async function runSerializableTransaction<T>(
  operation: (transaction: Prisma.TransactionClient) => Promise<T>,
) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await db.$transaction(operation, {
        isolationLevel: "Serializable",
      });
    } catch (error) {
      const retryable =
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "P2034";
      if (!retryable || attempt === 3) throw error;
    }
  }
  throw new Error("Serializable transaction retry limit reached.");
}

async function updateJobProgress(
  jobId: string,
  stage: ClipJobStage,
  progress: number,
) {
  if (isDemoMode) return;
  await db.generationJob.update({
    where: { id: jobId },
    data: {
      stage,
      progress: Math.min(99, Math.max(0, progress)),
    },
  });
}
