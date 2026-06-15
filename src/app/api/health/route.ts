import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env, integrationConfigured, isDemoMode } from "@/lib/env";

export async function GET() {
  const startedAt = Date.now();
  let database: "ok" | "unavailable" | "demo" = "demo";

  if (!isDemoMode) {
    try {
      await db.$queryRaw`SELECT 1`;
      database = "ok";
    } catch {
      database = "unavailable";
    }
  }

  const ready = isDemoMode || database === "ok";
  return NextResponse.json(
    {
      status: ready ? "ok" : "degraded",
      mode: isDemoMode ? "demo" : "production",
      version: process.env.npm_package_version ?? "1.0.0",
      database,
      integrations: {
        googleAuth: integrationConfigured("googleAuth"),
        youtube: integrationConfigured("youtube"),
        openai: integrationConfigured("openai"),
        storage: integrationConfigured("storage"),
        billing: integrationConfigured("billing"),
        tiktok: integrationConfigured("tiktok"),
        instagram: integrationConfigured("instagram"),
      },
      timestamp: new Date().toISOString(),
      responseTimeMs: Date.now() - startedAt,
      environment: env.NODE_ENV,
    },
    {
      status: ready ? 200 : 503,
      headers: { "cache-control": "no-store" },
    },
  );
}
