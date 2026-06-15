import { NextResponse } from "next/server";
import {
  enforceRateLimit,
  requireApiContext,
  requireWorkspacePermission,
  withApiHandler,
} from "@/lib/api";
import { db } from "@/lib/db";
import { integrationConfigured } from "@/lib/env";
import { getStripe } from "@/lib/stripe";

export const GET = withApiHandler(async (request) => {
  const context = await requireApiContext();
  requireWorkspacePermission(context, "billing:read");
  await enforceRateLimit(request, "api", context.userId);

  if (context.demo) {
    return NextResponse.json({
      plan: {
        tier: "CREATOR",
        clipLimit: 80,
        clipsUsed: 48,
        currentPeriodEnd: "2026-07-13T00:00:00.000Z",
        cancelAtPeriodEnd: false,
      },
      billingConfigured: false,
      hasSubscription: false,
      invoices: [],
    });
  }

  const plan = await db.billingPlan.findUnique({
    where: { workspaceId: context.workspaceId },
  });
  if (!plan) {
    return NextResponse.json({
      plan: {
        tier: "STARTER",
        clipLimit: 20,
        clipsUsed: 0,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
      },
      billingConfigured: integrationConfigured("billing"),
      hasSubscription: false,
      invoices: [],
    });
  }

  let invoices: Array<{
    id: string;
    date: string;
    amount: number;
    currency: string;
    status: string | null;
    invoiceUrl: string | null;
    invoicePdf: string | null;
  }> = [];
  if (integrationConfigured("billing") && plan.stripeCustomerId) {
    const stripeInvoices = await getStripe().invoices.list({
      customer: plan.stripeCustomerId,
      limit: 12,
    });
    invoices = stripeInvoices.data.map((invoice) => ({
      id: invoice.id,
      date: new Date(invoice.created * 1000).toISOString(),
      amount: invoice.amount_paid,
      currency: invoice.currency,
      status: invoice.status,
      invoiceUrl: invoice.hosted_invoice_url ?? null,
      invoicePdf: invoice.invoice_pdf ?? null,
    }));
  }

  return NextResponse.json({
    plan: {
      tier: plan.tier,
      clipLimit: plan.clipLimit,
      clipsUsed: plan.clipsUsed,
      currentPeriodEnd: plan.currentPeriodEnd?.toISOString() ?? null,
      cancelAtPeriodEnd: plan.cancelAtPeriodEnd,
    },
    billingConfigured: integrationConfigured("billing"),
    hasSubscription: Boolean(plan.stripeSubscriptionId),
    invoices,
  });
});
