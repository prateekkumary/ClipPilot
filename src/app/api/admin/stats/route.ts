import { NextResponse } from "next/server";
import {
  enforceRateLimit,
  requireAdminContext,
  requireSystemPermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";

export const GET = withApiHandler(async (request) => {
  const context = await requireAdminContext();
  requireSystemPermission(context, "system:stats");
  await enforceRateLimit(request, "api", context.userId);

  if (context.demo) {
    return NextResponse.json({
      users: { total: 1842, active: 1640, banned: 12, newThisWeek: 87 },
      workspaces: { total: 1920, active: 1700 },
      clips: { total: 48_200, thisWeek: 2_100 },
      videos: { total: 12_400 },
      storage: { usedBytes: 1_200_000_000_000, limitBytes: 5_497_558_138_880 },
      jobs: { running: 4, queued: 11, failedToday: 2 },
      plans: { STARTER: 1400, CREATOR: 310, PRO: 132 },
    });
  }

  const [
    totalUsers,
    bannedUsers,
    newUsers,
    totalWorkspaces,
    totalClips,
    totalVideos,
    runningJobs,
    queuedJobs,
    clipsThisWeek,
    failedToday,
    planBreakdown,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { isBanned: true } }),
    db.user.count({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
    }),
    db.workspace.count(),
    db.clip.count(),
    db.video.count(),
    db.generationJob.count({ where: { status: "RUNNING" } }),
    db.generationJob.count({ where: { status: "QUEUED" } }),
    db.clip.count({
      where: { createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
    }),
    db.generationJob.count({
      where: {
        status: "FAILED",
        updatedAt: { gte: new Date(Date.now() - 86_400_000) },
      },
    }),
    db.billingPlan.groupBy({ by: ["tier"], _count: { id: true } }),
  ]);

  const plans = Object.fromEntries(
    planBreakdown.map((row) => [row.tier, row._count.id]),
  );

  return NextResponse.json({
    users: {
      total: totalUsers,
      active: totalUsers - bannedUsers,
      banned: bannedUsers,
      newThisWeek: newUsers,
    },
    workspaces: { total: totalWorkspaces, active: totalWorkspaces },
    clips: { total: totalClips, thisWeek: clipsThisWeek },
    videos: { total: totalVideos },
    storage: { usedBytes: null, limitBytes: null },
    jobs: { running: runningJobs, queued: queuedJobs, failedToday },
    plans: {
      STARTER: plans.STARTER ?? 0,
      CREATOR: plans.CREATOR ?? 0,
      PRO: plans.PRO ?? 0,
    },
  });
});
