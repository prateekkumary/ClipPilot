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
import { createYouTubeAuthorizationUrl } from "@/lib/youtube";

const preferencesSchema = z.object({
  monitoringEnabled: z.boolean(),
  autoProcessEnabled: z.boolean(),
});

export const POST = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  requireWorkspacePermission(context, "connections:manage");
  await enforceRateLimit(request, "api", context.userId);
  const authorizationUrl = await createYouTubeAuthorizationUrl(
    context.workspaceId,
    context.userId,
  );
  return NextResponse.json({ authorizationUrl });
});

export const DELETE = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  requireWorkspacePermission(context, "connections:manage");
  await enforceRateLimit(request, "api", context.userId);
  if (context.demo) return NextResponse.json({ disconnected: true, demo: true });

  const result = await db.youTubeChannel.deleteMany({
    where: { workspaceId: context.workspaceId },
  });
  if (result.count === 0) {
    throw new ApiError(404, "No YouTube channel is connected.", "NOT_CONNECTED");
  }
  return NextResponse.json({ disconnected: true });
});

export const PATCH = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  requireWorkspacePermission(context, "connections:manage");
  await enforceRateLimit(request, "api", context.userId);
  const input = await parseJson(request, preferencesSchema);
  if (context.demo) return NextResponse.json({ preferences: input });

  const result = await db.youTubeChannel.updateMany({
    where: { workspaceId: context.workspaceId },
    data: input,
  });
  if (result.count === 0) {
    throw new ApiError(404, "No YouTube channel is connected.", "NOT_CONNECTED");
  }
  return NextResponse.json({ preferences: input });
});
