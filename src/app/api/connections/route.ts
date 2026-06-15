import { NextResponse } from "next/server";
import {
  enforceRateLimit,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";

export const GET = withApiHandler(async (request) => {
  const context = await requireApiContext();
  requireWorkspacePermission(context, "connections:read");
  await enforceRateLimit(request, "api", context.userId);

  if (context.demo) {
    return NextResponse.json({
      demo: true,
      youtube: {
        connected: true,
        title: "Jordan Creates",
        handle: "@jordancreates",
        subscriberCount: 126000,
        videoCount: 84,
        monitoringEnabled: true,
        autoProcessEnabled: true,
        lastSyncedAt: new Date().toISOString(),
      },
      socials: {
        tiktok: true,
        instagram: true,
        youtube: false,
      },
      socialAccounts: {
        tiktok: { username: "@jordan.builds", displayName: "Jordan Builds" },
        instagram: { username: "@jordancreates", displayName: "Jordan Creates" },
        youtube: null,
      },
    });
  }

  const [youtube, socials] = await Promise.all([
    db.youTubeChannel.findFirst({
      where: { workspaceId: context.workspaceId },
      select: {
        id: true,
        title: true,
        handle: true,
        subscriberCount: true,
        videoCount: true,
        monitoringEnabled: true,
        autoProcessEnabled: true,
        lastSyncedAt: true,
      },
    }),
    db.socialAccount.findMany({
      where: { workspaceId: context.workspaceId },
      select: {
        platform: true,
        username: true,
        displayName: true,
      },
    }),
  ]);

  return NextResponse.json({
    demo: false,
    youtube: youtube
      ? {
          connected: true,
          title: youtube.title,
          handle: youtube.handle,
          subscriberCount: youtube.subscriberCount ?? 0,
          videoCount: youtube.videoCount ?? 0,
          monitoringEnabled: youtube.monitoringEnabled,
          autoProcessEnabled: youtube.autoProcessEnabled,
          lastSyncedAt: youtube.lastSyncedAt?.toISOString(),
        }
      : { connected: false },
    socials: {
      tiktok: socials.some((item) => item.platform === "TIKTOK"),
      instagram: socials.some((item) => item.platform === "INSTAGRAM"),
      youtube: Boolean(youtube),
    },
    socialAccounts: {
      tiktok:
        socials.find((item) => item.platform === "TIKTOK") ?? null,
      instagram:
        socials.find((item) => item.platform === "INSTAGRAM") ?? null,
      youtube: youtube
        ? { username: youtube.handle ?? youtube.title, displayName: youtube.title }
        : null,
    },
  });
});
