import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { ApiError, withApiHandler } from "@/lib/api";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import {
  clipLimitForTier,
  getStripe,
  tierForPrice,
} from "@/lib/stripe";

export const runtime = "nodejs";

export const POST = withApiHandler(async (request) => {
  const signature = request.headers.get("stripe-signature");
  if (!signature || !env.STRIPE_WEBHOOK_SECRET) {
    throw new ApiError(400, "Missing Stripe signature.", "INVALID_WEBHOOK");
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      await request.text(),
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    throw new ApiError(400, "Invalid Stripe signature.", "INVALID_WEBHOOK");
  }

  if (event.type === "checkout.session.completed") {
    await syncCheckoutSession(event.data.object);
  }
  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    await syncSubscription(event.data.object);
  }

  return NextResponse.json({ received: true });
});

async function syncCheckoutSession(session: Stripe.Checkout.Session) {
  const workspaceId = session.metadata?.workspaceId;
  if (!workspaceId) return;
  const customerId =
    typeof session.customer === "string" ? session.customer : session.customer?.id;
  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id;
  await db.billingPlan.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      tier: "STARTER",
      clipLimit: 20,
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscriptionId,
    },
    update: {
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscriptionId,
    },
  });
}

async function syncSubscription(subscription: Stripe.Subscription) {
  const workspaceId =
    subscription.metadata.workspaceId ??
    (
      await db.billingPlan.findUnique({
        where: { stripeSubscriptionId: subscription.id },
        select: { workspaceId: true },
      })
    )?.workspaceId;
  if (!workspaceId) return;

  const item = subscription.items.data[0];
  const deleted = subscription.status === "canceled";
  const tier = deleted ? "STARTER" : tierForPrice(item?.price.id);
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;
  const periodStart = item
    ? new Date(item.current_period_start * 1000)
    : null;
  const existingPlan = await db.billingPlan.findUnique({
    where: { workspaceId },
    select: { currentPeriodStart: true },
  });
  const periodChanged = Boolean(
    periodStart &&
      existingPlan?.currentPeriodStart &&
      periodStart.getTime() > existingPlan.currentPeriodStart.getTime(),
  );

  await db.billingPlan.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      tier,
      clipLimit: clipLimitForTier(tier),
      stripeCustomerId: customerId,
      stripeSubscriptionId: deleted ? null : subscription.id,
      currentPeriodStart: periodStart,
      currentPeriodEnd: item ? new Date(item.current_period_end * 1000) : null,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
    },
    update: {
      tier,
      clipLimit: clipLimitForTier(tier),
      stripeCustomerId: customerId,
      stripeSubscriptionId: deleted ? null : subscription.id,
      currentPeriodStart: item
        ? new Date(item.current_period_start * 1000)
        : null,
      currentPeriodEnd: item ? new Date(item.current_period_end * 1000) : null,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      clipsUsed: periodChanged ? 0 : undefined,
    },
  });
}
