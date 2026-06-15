import { NextResponse } from "next/server";
import {
  enforceRateLimit,
  requireAdminContext,
  requireSystemPermission,
  withApiHandler,
} from "@/lib/api";
import { isStorageConfigured } from "@/lib/storage";
import { env } from "@/lib/env";

export const GET = withApiHandler(async (request) => {
  const context = await requireAdminContext();
  requireSystemPermission(context, "system:storage");
  await enforceRateLimit(request, "api", context.userId);

  const configured = isStorageConfigured();

  return NextResponse.json({
    provider: "gcs",
    configured,
    bucket: configured ? env.GCS_BUCKET_NAME : null,
    projectId: configured ? env.GCS_PROJECT_ID : null,
    limitBytes: null,
    usedBytes: null,
    usageAvailable: false,
    publicUrl: configured
      ? `https://storage.googleapis.com/${env.GCS_BUCKET_NAME}`
      : null,
    setupRequired: !configured,
    setupSteps: configured
      ? []
      : [
          "Create a Google Cloud project at console.cloud.google.com",
          "Enable the Cloud Storage API",
          "Create a storage bucket",
          "Create a service account with Storage Admin role",
          "Download the JSON key file",
          "Set GCS_PROJECT_ID, GCS_BUCKET_NAME, GCS_CLIENT_EMAIL, GCS_PRIVATE_KEY in .env",
        ],
  });
});
