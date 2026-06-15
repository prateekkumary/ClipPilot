import { NextResponse } from "next/server";
import { z } from "zod";
import {
  enforceRateLimit,
  requireAdminContext,
  requireSystemPermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  action: z.string().trim().max(120).optional(),
});

export const GET = withApiHandler(async (request) => {
  const context = await requireAdminContext();
  requireSystemPermission(context, "system:logs");
  await enforceRateLimit(request, "api", context.userId);

  const { searchParams } = new URL(request.url);
  const params = querySchema.parse({
    page: searchParams.get("page") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
    action: searchParams.get("action") || undefined,
  });

  if (context.demo) {
    return NextResponse.json({
      logs: [
        {
          id: "audit-demo-1",
          actorEmail: "jordan@creator.studio",
          action: "user.role.updated",
          targetType: "user",
          targetId: "demo-user-2",
          workspaceId: null,
          metadata: { systemRole: "ADMIN" },
          createdAt: "2026-06-14T12:00:00.000Z",
        },
        {
          id: "audit-demo-2",
          actorEmail: "jordan@creator.studio",
          action: "workspace.plan.updated",
          targetType: "workspace",
          targetId: "ws-demo",
          workspaceId: "ws-demo",
          metadata: { tier: "CREATOR" },
          createdAt: "2026-06-14T11:30:00.000Z",
        },
      ],
      total: 2,
      page: 1,
      pages: 1,
    });
  }

  const where = params.action
    ? { action: { contains: params.action, mode: "insensitive" as const } }
    : {};
  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    }),
    db.auditLog.count({ where }),
  ]);

  return NextResponse.json({
    logs,
    total,
    page: params.page,
    pages: Math.max(1, Math.ceil(total / params.limit)),
  });
});
