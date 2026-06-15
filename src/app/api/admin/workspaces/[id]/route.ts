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

const planSchema = z.object({
  tier: z.enum(["STARTER", "CREATOR", "PRO"]),
});

const clipLimits = {
  STARTER: 20,
  CREATOR: 80,
  PRO: 10_000,
} as const;

export const GET = withApiHandler(
  async (
    request,
    { params }: { params: Promise<{ id: string }> },
  ) => {
    const context = await requireAdminContext();
    requireSystemPermission(context, "workspaces:read");
    await enforceRateLimit(request, "api", context.userId);
    const { id } = await params;

    if (context.demo) {
      return NextResponse.json({
        id,
        name: "Jordan's Creator Studio",
        slug: "jordan-creator-studio",
        owner: {
          id: "demo-user",
          name: "Jordan Miller",
          email: "jordan@creator.studio",
        },
        billingPlan: { tier: "CREATOR", clipsUsed: 48, clipLimit: 80 },
      });
    }

    const workspace = await db.workspace.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        billingPlan: true,
      },
    });
    if (!workspace) {
      throw new ApiError(404, "Workspace not found.", "WORKSPACE_NOT_FOUND");
    }
    return NextResponse.json(workspace);
  },
);

export const PATCH = withApiHandler(
  async (
    request,
    { params }: { params: Promise<{ id: string }> },
  ) => {
    assertSameOrigin(request);
    const context = await requireAdminContext();
    requireSystemPermission(context, "workspaces:updatePlan");
    await enforceRateLimit(request, "api", context.userId);
    const { id } = await params;
    const input = await parseJson(request, planSchema);

    if (context.demo) {
      return NextResponse.json({
        billingPlan: {
          tier: input.tier,
          clipLimit: clipLimits[input.tier],
          clipsUsed: 48,
        },
      });
    }

    const billingPlan = await db.$transaction(async (transaction) => {
      const [workspace, existing] = await Promise.all([
        transaction.workspace.findUnique({
          where: { id },
          select: { id: true },
        }),
        transaction.billingPlan.findUnique({
          where: { workspaceId: id },
          select: { stripeSubscriptionId: true },
        }),
      ]);
      if (!workspace) {
        throw new ApiError(404, "Workspace not found.", "WORKSPACE_NOT_FOUND");
      }
      if (existing?.stripeSubscriptionId) {
        throw new ApiError(
          409,
          "Stripe-managed subscriptions must be changed through Stripe.",
          "STRIPE_MANAGED_PLAN",
        );
      }

      const updated = await transaction.billingPlan.upsert({
        where: { workspaceId: id },
        create: {
          workspaceId: id,
          tier: input.tier,
          clipLimit: clipLimits[input.tier],
        },
        update: {
          tier: input.tier,
          clipLimit: clipLimits[input.tier],
        },
      });
      await transaction.auditLog.create({
        data: {
          actorUserId: context.userId,
          actorEmail: context.email,
          action: "workspace.plan.updated",
          targetType: "workspace",
          targetId: id,
          workspaceId: id,
          metadata: {
            tier: input.tier,
            clipLimit: clipLimits[input.tier],
          },
        },
      });
      return updated;
    });
    return NextResponse.json({ billingPlan });
  },
);

export const DELETE = withApiHandler(
  async (
    request,
    { params }: { params: Promise<{ id: string }> },
  ) => {
    assertSameOrigin(request);
    const context = await requireAdminContext();
    requireSystemPermission(context, "workspaces:delete");
    await enforceRateLimit(request, "api", context.userId);
    const { id } = await params;

    if (context.demo) {
      return NextResponse.json({ deleted: true });
    }

    await db.$transaction(async (transaction) => {
      const workspace = await transaction.workspace.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          billingPlan: { select: { stripeSubscriptionId: true } },
        },
      });
      if (!workspace) {
        throw new ApiError(404, "Workspace not found.", "WORKSPACE_NOT_FOUND");
      }
      if (workspace.billingPlan?.stripeSubscriptionId) {
        throw new ApiError(
          409,
          "Cancel the active Stripe subscription before deleting this workspace.",
          "ACTIVE_SUBSCRIPTION",
        );
      }

      await transaction.auditLog.create({
        data: {
          actorUserId: context.userId,
          actorEmail: context.email,
          action: "workspace.deleted",
          targetType: "workspace",
          targetId: id,
          workspaceId: id,
          metadata: { name: workspace.name, source: "system-admin" },
        },
      });
      await transaction.workspace.delete({ where: { id } });
    });
    return NextResponse.json({ deleted: true });
  },
);
