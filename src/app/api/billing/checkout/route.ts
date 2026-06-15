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
import { env } from "@/lib/env";
import {
  getStripe,
  stripePriceId,
  type BillableTier,
  type BillingInterval,
} from "@/lib/stripe";

const checkoutSchema = z.object({
  tier: z.enum(["STARTER", "CREATOR", "PRO"]),
  interval: z.enum(["monthly", "yearly"]),
});

export const POST = withApiHandler(async (request) => {
  assertSameOrigin(request);
  const context = await requireApiContext();
  requireWorkspacePermission(context, "billing:manage");
  await enforceRateLimit(request, "api", context.userId);
  const input = await parseJson(request, checkoutSchema);
  if (context.demo) {
    return NextResponse.json({ demo: true, url: "/billing?checkout=demo" });
  }
  if (!env.APP_URL) {
    throw new ApiError(503, "APP_URL is required for billing.", "BILLING_ERROR");
  }

  const plan = await db.billingPlan.findUnique({
    where: { workspaceId: context.workspaceId },
  });
  if (plan?.stripeSubscriptionId) {
    throw new ApiError(
      409,
      "Use the billing portal to change an existing subscription.",
      "USE_BILLING_PORTAL",
    );
  }

  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    line_items: [
      {
        price: stripePriceId(
          input.tier as BillableTier,
          input.interval as BillingInterval,
        ),
        quantity: 1,
      },
    ],
    ...(plan?.stripeCustomerId
      ? { customer: plan.stripeCustomerId }
      : { customer_email: context.email }),
    success_url: new URL("/billing?checkout=success", env.APP_URL).toString(),
    cancel_url: new URL("/billing?checkout=cancelled", env.APP_URL).toString(),
    allow_promotion_codes: true,
    metadata: {
      workspaceId: context.workspaceId,
      tier: input.tier,
    },
    subscription_data: {
      metadata: {
        workspaceId: context.workspaceId,
        tier: input.tier,
      },
    },
  });
  if (!session.url) {
    throw new ApiError(
      502,
      "Stripe did not return a checkout URL.",
      "BILLING_ERROR",
    );
  }
  return NextResponse.json({ url: session.url });
});
