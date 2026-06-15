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
import { createSocialAuthorizationUrl } from "@/lib/social-oauth";

const connectSchema = z.object({
  platform: z.enum(["tiktok", "instagram", "youtube"]),
});

export const POST = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  requireWorkspacePermission(context, "connections:manage");
  await enforceRateLimit(request, "api", context.userId);
  const input = await parseJson(request, connectSchema);
  const authorizationUrl = createSocialAuthorizationUrl(
    input.platform,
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
  const input = await parseJson(request, connectSchema);
  if (context.demo) return NextResponse.json({ disconnected: true, demo: true });
  if (input.platform === "youtube") {
    throw new ApiError(
      400,
      "Disconnect YouTube from the channel connection page.",
      "USE_YOUTUBE_CONNECTION",
    );
  }

  const result = await db.socialAccount.deleteMany({
    where: {
      workspaceId: context.workspaceId,
      platform: input.platform === "tiktok" ? "TIKTOK" : "INSTAGRAM",
    },
  });
  if (result.count === 0) {
    throw new ApiError(404, "Social account is not connected.", "NOT_CONNECTED");
  }
  return NextResponse.json({ disconnected: true });
});
