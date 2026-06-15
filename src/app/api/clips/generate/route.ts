import { NextResponse } from "next/server";
import { z } from "zod";
import {
  assertSameOrigin,
  enforceRateLimit,
  parseJson,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import {
  defaultGenerationPreferences,
  generationPreferencesSchema,
} from "@/lib/generation-preferences";
import { createClipGenerationJob } from "@/server/jobs/clip-generation";

const generateSchema = z.object({
  videoId: z.string().trim().min(1).max(128),
  requestedCount: z.number().int().min(1).max(10).default(6),
  preferences: generationPreferencesSchema.default(
    defaultGenerationPreferences,
  ),
});

export const POST = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  requireWorkspacePermission(context, "generation:start");
  await enforceRateLimit(request, "expensive", context.userId);
  const input = await parseJson(request, generateSchema);
  const job = await createClipGenerationJob(
    context.workspaceId,
    input.videoId,
    input.requestedCount,
    input.preferences,
  );
  return NextResponse.json({ job }, { status: 202 });
});
