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
import { clips, scheduledItems } from "@/lib/mock-data";

const scheduleSchema = z.object({
  clipId: z.string().trim().min(1).max(128),
  socialAccountId: z.string().trim().min(1).max(128).optional(),
  platform: z.enum(["tiktok", "instagram", "youtube"]),
  scheduledFor: z.iso.datetime(),
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2200).optional(),
  hashtags: z.array(z.string().trim().max(80)).max(30).default([]),
});

const platformMap = {
  tiktok: "TIKTOK",
  instagram: "INSTAGRAM",
  youtube: "YOUTUBE",
} as const;

const rescheduleSchema = z.object({
  scheduledFor: z.iso.datetime(),
});

export const GET = withApiHandler(async (request) => {
  const context = await requireApiContext();
  requireWorkspacePermission(context, "scheduler:read");
  await enforceRateLimit(request, "api", context.userId);

  if (context.demo) {
    return NextResponse.json({
      posts: scheduledItems.map((item, index) => ({
        id: item.id,
        title: item.title,
        scheduledFor: new Date(
          `2026-06-${String(14 + index).padStart(2, "0")}T${index === 1 ? "18:00" : "09:30"}:00+05:30`,
        ).toISOString(),
        platform: item.platform,
        accent: item.accent,
        status: "SCHEDULED",
      })),
      clips: clips.filter(
        (clip) => clip.status === "Ready" || clip.status === "Draft",
      ),
    });
  }

  const [posts, readyClips] = await Promise.all([
    db.scheduledPost.findMany({
      where: {
        workspaceId: context.workspaceId,
        status: { in: ["SCHEDULED", "PUBLISHING", "FAILED"] },
      },
      include: { clip: { select: { title: true } } },
      orderBy: { scheduledFor: "asc" },
      take: 100,
    }),
    db.clip.findMany({
      where: {
        video: { workspaceId: context.workspaceId },
        status: { in: ["DRAFT", "READY"] },
      },
      orderBy: [{ viralScore: "desc" }, { createdAt: "desc" }],
      take: 50,
    }),
  ]);

  return NextResponse.json({
    posts: posts.map((post, index) => ({
      id: post.id,
      title: post.title ?? post.clip.title,
      scheduledFor: post.scheduledFor.toISOString(),
      platform: platformLabel(post.platform),
      accent: accent(index),
      status: post.status,
      failureReason: post.failureReason,
    })),
    clips: readyClips.map((clip, index) => ({
      id: clip.id,
      title: clip.title,
      duration: formatDuration(clip.duration),
      viralScore: clip.viralScore,
      hookScore: clip.hookScore,
      retentionScore: clip.retentionScore,
      status: clip.status === "READY" ? "Ready" : "Draft",
      accent: accent(index + 2),
    })),
  });
});

export const POST = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  requireWorkspacePermission(context, "scheduler:create");
  await enforceRateLimit(request, "api", context.userId);
  const input = await parseJson(request, scheduleSchema);
  const scheduledFor = new Date(input.scheduledFor);
  if (scheduledFor.getTime() < Date.now() + 60_000) {
    throw new ApiError(
      400,
      "Scheduled time must be at least one minute in the future.",
      "INVALID_SCHEDULE_TIME",
    );
  }

  const requestIdempotencyKey = request.headers
    .get("idempotency-key")
    ?.trim()
    .slice(0, 128);
  const idempotencyKey = requestIdempotencyKey
    ? `${context.workspaceId}:${requestIdempotencyKey}`
    : undefined;

  if (context.demo) {
    return NextResponse.json(
      {
        scheduledPost: {
          id: crypto.randomUUID(),
          ...input,
          status: "scheduled",
          createdAt: new Date().toISOString(),
        },
      },
      { status: 201 },
    );
  }

  if (idempotencyKey) {
    const existing = await db.scheduledPost.findUnique({
      where: { idempotencyKey },
    });
    if (existing) return NextResponse.json({ scheduledPost: existing });
  }

  const clip = await db.clip.findFirst({
    where: {
      id: input.clipId,
      video: { workspaceId: context.workspaceId },
    },
    select: { id: true },
  });
  if (!clip) {
    throw new ApiError(404, "Clip not found.", "CLIP_NOT_FOUND");
  }

  let socialAccountId = input.socialAccountId;
  if (input.platform !== "youtube") {
    const account = await db.socialAccount.findFirst({
      where: {
        ...(socialAccountId ? { id: socialAccountId } : {}),
        workspaceId: context.workspaceId,
        platform: platformMap[input.platform],
      },
      select: { id: true },
    });
    if (!account) {
      throw new ApiError(
        400,
        "Connected social account not found.",
        "SOCIAL_ACCOUNT_NOT_FOUND",
      );
    }
    socialAccountId = account.id;
  } else {
    const channel = await db.youTubeChannel.findFirst({
      where: {
        workspaceId: context.workspaceId,
        accessTokenEncrypted: { not: null },
      },
      select: { id: true },
    });
    if (!channel) {
      throw new ApiError(
        400,
        "Connect a YouTube channel before scheduling Shorts.",
        "YOUTUBE_NOT_CONNECTED",
      );
    }
  }

  const scheduledPost = await db.$transaction(async (transaction) => {
    const created = await transaction.scheduledPost.create({
      data: {
        workspaceId: context.workspaceId,
        clipId: input.clipId,
        socialAccountId,
        platform: platformMap[input.platform],
        scheduledFor,
        title: input.title,
        description: input.description,
        hashtags: input.hashtags,
        idempotencyKey,
      },
    });
    await transaction.clip.update({
      where: { id: input.clipId },
      data: { status: "SCHEDULED" },
    });
    return created;
  });
  return NextResponse.json({ scheduledPost }, { status: 201 });
});

export const PATCH = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  requireWorkspacePermission(context, "scheduler:update");
  await enforceRateLimit(request, "api", context.userId);
  const id = new URL(request.url).searchParams.get("id");
  if (!id || id.length > 128) {
    throw new ApiError(400, "Invalid scheduled post ID.", "VALIDATION_ERROR");
  }
  const input = await parseJson(request, rescheduleSchema);
  const scheduledFor = new Date(input.scheduledFor);
  if (scheduledFor.getTime() < Date.now() + 60_000) {
    throw new ApiError(
      400,
      "Scheduled time must be at least one minute in the future.",
      "INVALID_SCHEDULE_TIME",
    );
  }

  if (context.demo) {
    return NextResponse.json({
      scheduledPost: { id, scheduledFor: input.scheduledFor },
    });
  }

  const post = await db.scheduledPost.findFirst({
    where: {
      id,
      workspaceId: context.workspaceId,
      status: { in: ["SCHEDULED", "FAILED"] },
    },
    select: { id: true },
  });
  if (!post) {
    throw new ApiError(
      404,
      "Scheduled post not found or cannot be moved.",
      "SCHEDULED_POST_NOT_FOUND",
    );
  }

  const updated = await db.scheduledPost.update({
    where: { id },
    data: {
      scheduledFor,
      status: "SCHEDULED",
      failureReason: null,
    },
  });
  return NextResponse.json({ scheduledPost: updated });
});

function platformLabel(value: string) {
  if (value === "YOUTUBE") return "YouTube";
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function accent(index: number) {
  const accents = [
    "from-pink-600 to-orange-400",
    "from-slate-800 to-cyan-500",
    "from-red-700 to-orange-500",
    "from-violet-700 to-blue-500",
  ];
  return accents[index % accents.length];
}
