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
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().optional(),
  plan: z.enum(["STARTER", "CREATOR", "PRO"]).optional(),
});

export const GET = withApiHandler(async (request) => {
  const context = await requireAdminContext();
  requireSystemPermission(context, "workspaces:list");
  await enforceRateLimit(request, "api", context.userId);

  if (context.demo) {
    return NextResponse.json({
      workspaces: [
        {
          id: "ws-demo",
          name: "Jordan's Creator Studio",
          slug: "jordan-creator-studio",
          createdAt: new Date(Date.now() - 90 * 86_400_000).toISOString(),
          owner: { id: "demo-user", name: "Jordan Miller", email: "jordan@creator.studio" },
          billingPlan: { tier: "CREATOR", clipsUsed: 48, clipLimit: 80 },
          _count: { members: 1, videos: 84, clips: 148 },
        },
      ],
      total: 1,
      page: 1,
      pages: 1,
    });
  }

  const { searchParams } = new URL(request.url);
  const params = querySchema.parse({
    page: searchParams.get("page"),
    limit: searchParams.get("limit"),
    search: searchParams.get("search") ?? undefined,
    plan: searchParams.get("plan") ?? undefined,
  });

  const where = {
    ...(params.search
      ? {
          OR: [
            { name: { contains: params.search, mode: "insensitive" as const } },
            { slug: { contains: params.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(params.plan ? { billingPlan: { tier: params.plan } } : {}),
  };

  const [workspaceRows, total] = await Promise.all([
    db.workspace.findMany({
      where,
      select: {
        id: true,
        name: true,
        slug: true,
        createdAt: true,
        owner: { select: { id: true, name: true, email: true } },
        billingPlan: { select: { tier: true, clipsUsed: true, clipLimit: true } },
        _count: { select: { members: true, videos: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    }),
    db.workspace.count({ where }),
  ]);
  const workspaces = await Promise.all(
    workspaceRows.map(async (workspace) => ({
      ...workspace,
      _count: {
        ...workspace._count,
        clips: await db.clip.count({
          where: { video: { workspaceId: workspace.id } },
        }),
      },
    })),
  );

  return NextResponse.json({
    workspaces,
    total,
    page: params.page,
    pages: Math.ceil(total / params.limit),
  });
});
