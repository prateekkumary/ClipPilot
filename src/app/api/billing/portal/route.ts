import { NextResponse } from "next/server";
import {
  ApiError,
  assertSameOrigin,
  enforceRateLimit,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getStripe } from "@/lib/stripe";

export const POST = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  requireWorkspacePermission(context, "billing:manage");
  await enforceRateLimit(request, "api", context.userId);
  if (context.demo) {
    return NextResponse.json({ demo: true, url: "/billing?portal=demo" });
  }
  if (!env.APP_URL) {
    throw new ApiError(503, "APP_URL is required for billing.", "BILLING_ERROR");
  }

  const plan = await db.billingPlan.findUnique({
    where: { workspaceId: context.workspaceId },
    select: { stripeCustomerId: true },
  });
  if (!plan?.stripeCustomerId) {
    throw new ApiError(
      409,
      "No Stripe customer exists for this workspace.",
      "BILLING_CUSTOMER_NOT_FOUND",
    );
  }

  const session = await getStripe().billingPortal.sessions.create({
    customer: plan.stripeCustomerId,
    return_url: new URL("/billing", env.APP_URL).toString(),
  });
  return NextResponse.json({ url: session.url });
});
