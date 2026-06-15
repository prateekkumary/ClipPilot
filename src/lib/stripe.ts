import "server-only";

import Stripe from "stripe";
import { ApiError } from "@/lib/api";
import { env, integrationConfigured } from "@/lib/env";

export type BillableTier = "STARTER" | "CREATOR" | "PRO";
export type BillingInterval = "monthly" | "yearly";

let client: Stripe | undefined;

export function getStripe() {
  if (!integrationConfigured("billing") || !env.STRIPE_SECRET_KEY) {
    throw new ApiError(
      503,
      "Stripe billing is not configured.",
      "BILLING_NOT_CONFIGURED",
    );
  }
  client ??= new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}

export function stripePriceId(
  tier: BillableTier,
  interval: BillingInterval,
) {
  const prices = {
    STARTER: {
      monthly: env.STRIPE_STARTER_MONTHLY_PRICE_ID,
      yearly: env.STRIPE_STARTER_YEARLY_PRICE_ID,
    },
    CREATOR: {
      monthly: env.STRIPE_CREATOR_MONTHLY_PRICE_ID,
      yearly: env.STRIPE_CREATOR_YEARLY_PRICE_ID,
    },
    PRO: {
      monthly: env.STRIPE_PRO_MONTHLY_PRICE_ID,
      yearly: env.STRIPE_PRO_YEARLY_PRICE_ID,
    },
  };
  const priceId = prices[tier][interval];
  if (!priceId) {
    throw new ApiError(
      503,
      "The selected Stripe price is not configured.",
      "BILLING_NOT_CONFIGURED",
    );
  }
  return priceId;
}

export function tierForPrice(priceId?: string | null): BillableTier {
  if (
    priceId === env.STRIPE_PRO_MONTHLY_PRICE_ID ||
    priceId === env.STRIPE_PRO_YEARLY_PRICE_ID
  ) {
    return "PRO";
  }
  if (
    priceId === env.STRIPE_CREATOR_MONTHLY_PRICE_ID ||
    priceId === env.STRIPE_CREATOR_YEARLY_PRICE_ID
  ) {
    return "CREATOR";
  }
  return "STARTER";
}

export function clipLimitForTier(tier: BillableTier) {
  if (tier === "PRO") return 1_000_000;
  if (tier === "CREATOR") return 80;
  return 20;
}
