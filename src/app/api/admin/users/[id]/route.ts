import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ApiError,
  assertSameOrigin,
  enforceRateLimit,
  parseJson,
  requireAdminContext,
  requireSystemPermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";

const updateSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("setRole"),
    systemRole: z.enum(["SUPER_ADMIN", "ADMIN", "USER"]),
  }),
  z.object({
    action: z.literal("ban"),
    reason: z.string().trim().min(1).max(500),
  }),
  z.object({ action: z.literal("unban") }),
  z.object({
    action: z.literal("update"),
    name: z.string().trim().min(2).max(80),
  }),
]);

export const GET = withApiHandler(async (request, context: { params: Promise<{ id: string }> }) => {
  const adminCtx = await requireAdminContext();
  requireSystemPermission(adminCtx, "users:read");
  await enforceRateLimit(request, "api", adminCtx.userId);

  const { id } = await context.params;

  if (adminCtx.demo) {
    return NextResponse.json({
      id,
      email: "user@example.com",
      name: "Demo User",
      systemRole: "USER",
      isBanned: false,
      emailVerified: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      ownedWorkspaces: [{ id: "ws-1", name: "My Studio", slug: "my-studio" }],
    });
  }

  const user = await db.user.findUnique({
    where: { id },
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
      updatedAt: true,
      ownedWorkspaces: {
        select: {
          id: true,
          name: true,
          slug: true,
          billingPlan: { select: { tier: true, clipsUsed: true, clipLimit: true } },
        },
      },
    },
  });

  if (!user) throw new ApiError(404, "User not found.", "USER_NOT_FOUND");

  return NextResponse.json(user);
});

export const PATCH = withApiHandler(async (request, context: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const adminCtx = await requireAdminContext();
  await enforceRateLimit(request, "api", adminCtx.userId);

  const { id } = await context.params;
  const input = await parseJson(request, updateSchema);
  const permission =
    input.action === "setRole"
      ? "users:setRole"
      : input.action === "ban"
        ? "users:ban"
        : input.action === "unban"
          ? "users:unban"
          : "users:update";

  if (adminCtx.demo) {
    requireSystemPermission(adminCtx, permission, {
      targetUserId: id,
      targetSystemRole: id === "demo-user" ? "SUPER_ADMIN" : "USER",
      requestedSystemRole:
        input.action === "setRole" ? input.systemRole : undefined,
    });
    return NextResponse.json({ updated: true });
  }

  await db.$transaction(async (transaction) => {
    await transaction.$queryRaw`
      SELECT pg_advisory_xact_lock(hashtext('clipflow-super-admin-guard'))
    `;
    const user = await transaction.user.findUnique({
      where: { id },
      select: { id: true, systemRole: true },
    });
    if (!user) throw new ApiError(404, "User not found.", "USER_NOT_FOUND");
    const activeSuperAdminCount =
      user.systemRole === "SUPER_ADMIN"
        ? await transaction.user.count({
            where: { systemRole: "SUPER_ADMIN", isBanned: false },
          })
        : undefined;
    requireSystemPermission(adminCtx, permission, {
      targetUserId: id,
      targetSystemRole: user.systemRole,
      requestedSystemRole:
        input.action === "setRole" ? input.systemRole : undefined,
      activeSuperAdminCount,
    });

    switch (input.action) {
      case "setRole":
        await transaction.user.update({
          where: { id },
          data: { systemRole: input.systemRole },
        });
        break;
      case "ban":
        await transaction.user.update({
          where: { id },
          data: {
            isBanned: true,
            bannedAt: new Date(),
            bannedReason: input.reason,
          },
        });
        break;
      case "unban":
        await transaction.user.update({
          where: { id },
          data: { isBanned: false, bannedAt: null, bannedReason: null },
        });
        break;
      case "update":
        await transaction.user.update({
          where: { id },
          data: { name: input.name },
        });
        break;
    }

    const auditAction = {
      setRole: "user.role.updated",
      ban: "user.banned",
      unban: "user.unbanned",
      update: "user.updated",
    }[input.action];
    const metadata =
      input.action === "setRole"
        ? { systemRole: input.systemRole }
        : input.action === "ban"
          ? { reason: input.reason }
          : input.action === "update"
            ? { name: input.name }
            : {};
    await transaction.auditLog.create({
      data: {
        actorUserId: adminCtx.userId,
        actorEmail: adminCtx.email,
        action: auditAction,
        targetType: "user",
        targetId: id,
        metadata,
      },
    });
  });

  return NextResponse.json({ updated: true });
});

export const DELETE = withApiHandler(async (request, context: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const adminCtx = await requireAdminContext();
  await enforceRateLimit(request, "api", adminCtx.userId);

  const { id } = await context.params;

  if (adminCtx.demo) {
    requireSystemPermission(adminCtx, "users:delete", {
      targetUserId: id,
      targetSystemRole: id === "demo-user" ? "SUPER_ADMIN" : "USER",
    });
    return NextResponse.json({ deleted: true });
  }

  await db.$transaction(async (transaction) => {
    await transaction.$queryRaw`
      SELECT pg_advisory_xact_lock(hashtext('clipflow-super-admin-guard'))
    `;
    const user = await transaction.user.findUnique({
      where: { id },
      select: { id: true, systemRole: true },
    });
    if (!user) throw new ApiError(404, "User not found.", "USER_NOT_FOUND");
    const activeSuperAdminCount =
      user.systemRole === "SUPER_ADMIN"
        ? await transaction.user.count({
            where: { systemRole: "SUPER_ADMIN", isBanned: false },
          })
        : undefined;
    requireSystemPermission(adminCtx, "users:delete", {
      targetUserId: id,
      targetSystemRole: user.systemRole,
      activeSuperAdminCount,
    });
    await transaction.auditLog.create({
      data: {
        actorUserId: adminCtx.userId,
        actorEmail: adminCtx.email,
        action: "user.deleted",
        targetType: "user",
        targetId: id,
        metadata: { systemRole: user.systemRole },
      },
    });
    await transaction.user.delete({ where: { id } });
  });

  return NextResponse.json({ deleted: true });
});
