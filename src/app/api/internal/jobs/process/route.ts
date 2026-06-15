import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ApiError, withApiHandler } from "@/lib/api";
import { env, isDemoMode } from "@/lib/env";
import { processNextClipGenerationJob } from "@/server/jobs/clip-generation";
import { processNextAnalyticsSync } from "@/server/jobs/analytics-sync";
import { processNextScheduledPost } from "@/server/jobs/social-publishing";
import { processNextYouTubeMonitoringJob } from "@/server/jobs/youtube-monitoring";

export const maxDuration = 300;

function validSecret(value: string | null) {
  if (!value || !env.CRON_SECRET) return false;
  const supplied = Buffer.from(value.replace(/^Bearer\s+/i, ""));
  const expected = Buffer.from(env.CRON_SECRET);
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  );
}

export const POST = withApiHandler(async (request) => {
  if (isDemoMode) {
    return NextResponse.json({ processed: false, reason: "demo_mode" });
  }
  if (!validSecret(request.headers.get("authorization"))) {
    throw new ApiError(401, "Invalid worker authorization.", "UNAUTHORIZED");
  }

  const [generation, publishing, youtubeMonitoring, analytics] =
    await Promise.allSettled([
      processNextClipGenerationJob(),
      processNextScheduledPost(),
      processNextYouTubeMonitoringJob(),
      processNextAnalyticsSync(),
    ]);
  if (generation.status === "rejected") throw generation.reason;
  if (publishing.status === "rejected") throw publishing.reason;
  if (youtubeMonitoring.status === "rejected") throw youtubeMonitoring.reason;
  if (analytics.status === "rejected") throw analytics.reason;

  return NextResponse.json({
    processed: Boolean(
      generation.value ||
        publishing.value ||
        youtubeMonitoring.value ||
        analytics.value,
    ),
    generationJobId: generation.value,
    scheduledPostId: publishing.value,
    youtubeMonitoring: youtubeMonitoring.value,
    analytics: analytics.value,
  });
});

export const GET = POST;
