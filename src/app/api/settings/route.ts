import { compare, hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ApiError,
  assertSameOrigin,
  enforceRateLimit,
  parseJson,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";

const updateSchema = z.discriminatedUnion("section", [
  z.object({
    section: z.literal("profile"),
    name: z.string().trim().min(2).max(80),
  }),
  z.object({
    section: z.literal("workspace"),
    name: z.string().trim().min(2).max(100),
    timezone: z.string().trim().min(1).max(100),
  }),
  z.object({
    section: z.literal("brand"),
    creatorHandle: z.string().trim().max(80),
    brandColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    captionStyle: z.enum(["Impact", "Minimal", "Karaoke"]),
  }),
  z.object({
    section: z.literal("notifications"),
    notifications: z.object({
      clips: z.boolean(),
      posts: z.boolean(),
      reports: z.boolean(),
      product: z.boolean(),
      failures: z.boolean(),
    }),
  }),
  z.object({
    section: z.literal("password"),
    currentPassword: z.string().min(1).max(128),
    newPassword: z
      .string()
      .min(10)
      .max(128)
      .regex(/[a-z]/)
      .regex(/[A-Z]/)
      .regex(/[0-9]/),
  }),
  z.object({
    section: z.literal("onboarding"),
    workspaceName: z.string().trim().min(2).max(100),
    goal: z.string().trim().min(2).max(120),
  }),
  z.object({
    section: z.literal("member"),
    email: z.string().trim().toLowerCase().email().max(320),
    role: z.enum(["ADMIN", "EDITOR", "VIEWER"]),
  }),
  z.object({
    section: z.literal("removeMember"),
    userId: z.string().trim().min(1).max(128),
  }),
]);

const deleteSchema = z.object({
  confirmation: z.string().trim().min(1).max(100),
});

export const GET = withApiHandler(async (request) => {
  const context = await requireApiContext();
  requireWorkspacePermission(context, "settings:read");
  await enforceRateLimit(request, "api", context.userId);

  if (context.demo) {
    return NextResponse.json({
      user: {
        name: "Jordan Miller",
        email: "jordan@creator.studio",
        preferences: {
          notifications: {
            clips: true,
            posts: true,
            reports: true,
            product: false,
            failures: true,
          },
        },
      },
      workspace: {
        name: "Jordan's Creator Studio",
        slug: "jordan-creator-studio",
        timezone: "Asia/Kolkata",
        brandPreset: {
          creatorHandle: "@jordancreates",
          brandColor: "#8B5CF6",
          captionStyle: "Impact",
        },
      },
      members: [
        {
          id: "demo-user",
          name: "Jordan Miller",
          email: "jordan@creator.studio",
          role: "OWNER",
        },
      ],
      role: context.role,
    });
  }

  const [user, workspace] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: context.userId },
      select: { name: true, email: true, preferences: true },
    }),
    db.workspace.findUniqueOrThrow({
      where: { id: context.workspaceId },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
  ]);

  return NextResponse.json({
    user,
    workspace: {
      name: workspace.name,
      slug: workspace.slug,
      timezone: workspace.timezone,
      brandPreset: workspace.brandPreset,
    },
    members: workspace.members.map((member) => ({
      ...member.user,
      role: member.role,
    })),
    role: context.role,
  });
});

export const PATCH = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  await enforceRateLimit(request, "api", context.userId);
  const input = await parseJson(request, updateSchema);

  if (["workspace", "brand", "onboarding"].includes(input.section)) {
    requireWorkspacePermission(context, "settings:update");
  }
  if (input.section === "member" || input.section === "removeMember") {
    requireWorkspacePermission(context, "settings:members");
  }

  if (context.demo) {
    if (input.section === "member") {
      return NextResponse.json({
        updated: true,
        member: {
          id: crypto.randomUUID(),
          name: input.email.split("@")[0],
          email: input.email,
          role: input.role,
        },
      });
    }
    return NextResponse.json({ updated: true });
  }

  switch (input.section) {
    case "profile":
      await db.user.update({
        where: { id: context.userId },
        data: { name: input.name },
      });
      break;
    case "workspace":
      await db.workspace.update({
        where: { id: context.workspaceId },
        data: { name: input.name, timezone: input.timezone },
      });
      break;
    case "brand":
      await db.workspace.update({
        where: { id: context.workspaceId },
        data: {
          brandPreset: {
            creatorHandle: input.creatorHandle,
            brandColor: input.brandColor,
            captionStyle: input.captionStyle,
          },
        },
      });
      break;
    case "notifications": {
      const user = await db.user.findUniqueOrThrow({
        where: { id: context.userId },
        select: { preferences: true },
      });
      const preferences = asRecord(user.preferences);
      await db.user.update({
        where: { id: context.userId },
        data: {
          preferences: {
            ...preferences,
            notifications: input.notifications,
          },
        },
      });
      break;
    }
    case "password": {
      const user = await db.user.findUniqueOrThrow({
        where: { id: context.userId },
        select: { passwordHash: true },
      });
      if (
        !user.passwordHash ||
        !(await compare(input.currentPassword, user.passwordHash))
      ) {
        throw new ApiError(
          400,
          "Current password is incorrect.",
          "INVALID_PASSWORD",
        );
      }
      await db.user.update({
        where: { id: context.userId },
        data: { passwordHash: await hash(input.newPassword, 12) },
      });
      break;
    }
    case "onboarding": {
      const user = await db.user.findUniqueOrThrow({
        where: { id: context.userId },
        select: { preferences: true },
      });
      await db.$transaction([
        db.workspace.update({
          where: { id: context.workspaceId },
          data: { name: input.workspaceName },
        }),
        db.user.update({
          where: { id: context.userId },
          data: {
            onboardingCompletedAt: new Date(),
            preferences: {
              ...asRecord(user.preferences),
              contentGoal: input.goal,
            },
          },
        }),
      ]);
      break;
    }
    case "member": {
      const [workspace, billingPlan, existingCount, user] = await Promise.all([
        db.workspace.findUniqueOrThrow({
          where: { id: context.workspaceId },
          select: { ownerId: true },
        }),
        db.billingPlan.findUnique({
          where: { workspaceId: context.workspaceId },
          select: { tier: true },
        }),
        db.workspaceMember.count({
          where: { workspaceId: context.workspaceId },
        }),
        db.user.findUnique({
          where: { email: input.email },
          select: { id: true, name: true, email: true },
        }),
      ]);
      if (billingPlan?.tier !== "PRO") {
        throw new ApiError(
          402,
          "Team members require the Pro plan.",
          "PLAN_UPGRADE_REQUIRED",
        );
      }
      if (!user) {
        throw new ApiError(
          404,
          "That email must register for ClipFlow before it can be added.",
          "USER_NOT_FOUND",
        );
      }
      requireWorkspacePermission(context, "settings:members", {
        workspaceOwnerId: workspace.ownerId,
        targetUserId: user.id,
        requestedWorkspaceRole: input.role,
      });
      if (user.id === workspace.ownerId) {
        throw new ApiError(
          409,
          "The workspace owner is already a member.",
          "MEMBER_ALREADY_EXISTS",
        );
      }
      const existing = await db.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: user.id,
            workspaceId: context.workspaceId,
          },
        },
        select: { id: true },
      });
      if (!existing && existingCount >= 5) {
        throw new ApiError(
          409,
          "The Pro plan supports up to five team members.",
          "MEMBER_LIMIT_REACHED",
        );
      }
      const membership = await db.$transaction(async (transaction) => {
        const updatedMembership = await transaction.workspaceMember.upsert({
          where: {
            userId_workspaceId: {
              userId: user.id,
              workspaceId: context.workspaceId,
            },
          },
          create: {
            userId: user.id,
            workspaceId: context.workspaceId,
            role: input.role,
          },
          update: { role: input.role },
        });
        await transaction.auditLog.create({
          data: {
            actorUserId: context.userId,
            actorEmail: context.email,
            action: "workspace.member.upserted",
            targetType: "user",
            targetId: user.id,
            workspaceId: context.workspaceId,
            metadata: {
              email: user.email,
              role: input.role,
              operation: existing ? "updated" : "added",
            },
          },
        });
        return updatedMembership;
      });
      return NextResponse.json({
        updated: true,
        member: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: membership.role,
        },
      });
    }
    case "removeMember": {
      const workspace = await db.workspace.findUniqueOrThrow({
        where: { id: context.workspaceId },
        select: { ownerId: true },
      });
      requireWorkspacePermission(context, "settings:members", {
        workspaceOwnerId: workspace.ownerId,
        targetUserId: input.userId,
      });
      const result = await db.$transaction(async (transaction) => {
        const deleted = await transaction.workspaceMember.deleteMany({
          where: {
            workspaceId: context.workspaceId,
            userId: input.userId,
            role: { not: "OWNER" },
          },
        });
        if (deleted.count > 0) {
          await transaction.auditLog.create({
            data: {
              actorUserId: context.userId,
              actorEmail: context.email,
              action: "workspace.member.removed",
              targetType: "user",
              targetId: input.userId,
              workspaceId: context.workspaceId,
            },
          });
        }
        return deleted;
      });
      if (result.count === 0) {
        throw new ApiError(
          404,
          "Workspace member not found.",
          "MEMBER_NOT_FOUND",
        );
      }
      return NextResponse.json({ updated: true, removedUserId: input.userId });
    }
  }

  return NextResponse.json({ updated: true });
});

export const DELETE = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  requireWorkspacePermission(context, "settings:delete");
  await enforceRateLimit(request, "api", context.userId);
  const input = await parseJson(request, deleteSchema);

  if (context.demo) {
    if (input.confirmation !== "Jordan's Creator Studio") {
      throw new ApiError(
        400,
        "Enter the exact workspace name to confirm deletion.",
        "CONFIRMATION_MISMATCH",
      );
    }
    return NextResponse.json({ deleted: true });
  }

  const workspace = await db.workspace.findUniqueOrThrow({
    where: { id: context.workspaceId },
    select: { name: true },
  });
  if (input.confirmation !== workspace.name) {
    throw new ApiError(
      400,
      "Enter the exact workspace name to confirm deletion.",
      "CONFIRMATION_MISMATCH",
    );
  }
  await db.$transaction(async (transaction) => {
    await transaction.auditLog.create({
      data: {
        actorUserId: context.userId,
        actorEmail: context.email,
        action: "workspace.deleted",
        targetType: "workspace",
        targetId: context.workspaceId,
        workspaceId: context.workspaceId,
        metadata: { name: workspace.name, source: "workspace-settings" },
      },
    });
    await transaction.workspace.delete({ where: { id: context.workspaceId } });
  });
  return NextResponse.json({ deleted: true });
});

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
