import { NextResponse } from "next/server";
import { z } from "zod";
import { hash } from "bcryptjs";
import {
  assertSameOrigin,
  enforceRateLimit,
  parseJson,
  requireAdminContext,
  requireSystemPermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().optional(),
  role: z.enum(["SUPER_ADMIN", "ADMIN", "USER"]).optional(),
  banned: z.enum(["true", "false"]).optional(),
});

export const GET = withApiHandler(async (request) => {
  const context = await requireAdminContext();
  requireSystemPermission(context, "users:list");
  await enforceRateLimit(request, "api", context.userId);

  if (context.demo) {
    return NextResponse.json({
      users: [
        {
          id: "demo-user",
          email: "jordan@creator.studio",
          name: "Jordan Miller",
          systemRole: "SUPER_ADMIN",
          isBanned: false,
          emailVerified: new Date().toISOString(),
          createdAt: new Date(Date.now() - 90 * 86_400_000).toISOString(),
          _count: { ownedWorkspaces: 1 },
        },
        {
          id: "demo-user-2",
          email: "alex@creator.studio",
          name: "Alex Chen",
          systemRole: "USER",
          isBanned: false,
          emailVerified: new Date().toISOString(),
          createdAt: new Date(Date.now() - 30 * 86_400_000).toISOString(),
          _count: { ownedWorkspaces: 1 },
        },
      ],
      total: 2,
      page: 1,
      pages: 1,
    });
  }

  const { searchParams } = new URL(request.url);
  const params = querySchema.parse({
    page: searchParams.get("page"),
    limit: searchParams.get("limit"),
    search: searchParams.get("search") ?? undefined,
    role: searchParams.get("role") ?? undefined,
    banned: searchParams.get("banned") ?? undefined,
  });

  const where = {
    ...(params.search
      ? {
          OR: [
            { email: { contains: params.search, mode: "insensitive" as const } },
            { name: { contains: params.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(params.role ? { systemRole: params.role } : {}),
    ...(params.banned !== undefined
      ? { isBanned: params.banned === "true" }
      : {}),
  };

  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        systemRole: true,
        isBanned: true,
        bannedAt: true,
        bannedReason: true,
        emailVerified: true,
        createdAt: true,
        _count: { select: { ownedWorkspaces: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    }),
    db.user.count({ where }),
  ]);

  return NextResponse.json({
    users,
    total,
    page: params.page,
    pages: Math.ceil(total / params.limit),
  });
});

const createUserSchema = z.object({
  email: z.string().email().toLowerCase(),
  name: z.string().trim().min(2).max(80),
  systemRole: z.enum(["SUPER_ADMIN", "ADMIN", "USER"]).default("USER"),
  password: z
    .string()
    .min(10)
    .max(128)
    .regex(/[a-z]/)
    .regex(/[A-Z]/)
    .regex(/[0-9]/),
});

export const POST = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireAdminContext();
  requireSystemPermission(context, "users:create");
  await enforceRateLimit(request, "api", context.userId);

  const input = await parseJson(request, createUserSchema);

  if (context.demo) {
    return NextResponse.json({
      user: {
        id: crypto.randomUUID(),
        email: input.email,
        name: input.name,
        systemRole: input.systemRole,
        createdAt: new Date().toISOString(),
      },
    });
  }

  const existing = await db.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    return NextResponse.json(
      { error: "A user with that email already exists." },
      { status: 409 },
    );
  }

  const slugBase =
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 36) || "workspace";
  const user = await db.$transaction(async (transaction) => {
    const created = await transaction.user.create({
      data: {
        email: input.email,
        name: input.name,
        systemRole: input.systemRole,
        passwordHash: await hash(input.password, 12),
      },
      select: {
        id: true,
        email: true,
        name: true,
        systemRole: true,
        createdAt: true,
      },
    });
    const workspace = await transaction.workspace.create({
      data: {
        name: `${input.name}'s Studio`,
        slug: `${slugBase}-${crypto.randomUUID().slice(0, 8)}`,
        ownerId: created.id,
        members: { create: { userId: created.id, role: "OWNER" } },
        billingPlan: { create: { tier: "STARTER", clipLimit: 20 } },
      },
    });
    await transaction.auditLog.create({
      data: {
        actorUserId: context.userId,
        actorEmail: context.email,
        action: "user.created",
        targetType: "user",
        targetId: created.id,
        workspaceId: workspace.id,
        metadata: {
          email: created.email,
          systemRole: created.systemRole,
        },
      },
    });
    return created;
  });

  return NextResponse.json({ user }, { status: 201 });
});
