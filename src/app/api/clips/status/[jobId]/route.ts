import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ApiError,
  enforceRateLimit,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { getClipGenerationJob } from "@/server/jobs/clip-generation";

const paramsSchema = z.object({
  jobId: z.string().min(1).max(128),
});

export const GET = withApiHandler(
  async (
    request,
    { params }: { params: Promise<{ jobId: string }> },
  ) => {
    const context = await requireApiContext();
    requireWorkspacePermission(context, "clips:read");
    await enforceRateLimit(request, "api", context.userId);
    const parsed = paramsSchema.safeParse(await params);
    if (!parsed.success) {
      throw new ApiError(400, "Invalid job ID.", "VALIDATION_ERROR");
    }

    const job = await getClipGenerationJob(
      context.workspaceId,
      parsed.data.jobId,
    );
    if (!job) {
      throw new ApiError(404, "Job not found.", "JOB_NOT_FOUND");
    }

    return NextResponse.json({ job });
  },
);
