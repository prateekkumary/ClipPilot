"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Download,
  Infinity,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/dashboard/page-header";
import { useRuntime } from "@/components/runtime-provider";
import { cn } from "@/lib/utils";

const plans = [
  {
    name: "Starter",
    monthly: 19,
    description: "For creators finding their rhythm.",
    features: ["20 clips per month", "1080p exports", "Auto captions", "1 workspace"],
  },
  {
    name: "Creator",
    monthly: 49,
    description: "For creators scaling their reach.",
    features: [
      "80 clips per month",
      "Smart scheduling",
      "3 social accounts",
      "Brand presets",
      "Advanced analytics",
    ],
    popular: true,
  },
  {
    name: "Pro",
    monthly: 99,
    description: "For teams running a content engine.",
    features: [
      "Unlimited workflows",
      "Auto-posting",
      "5 team members",
      "Priority rendering",
      "Full analytics suite",
    ],
  },
];

export default function BillingPage() {
  const { demo } = useRuntime();
  const [yearly, setYearly] = useState(false);
  const [billingConfigured, setBillingConfigured] = useState(false);
  const [hasSubscription, setHasSubscription] = useState(false);
  const [billingBusy, setBillingBusy] = useState(false);
  const [invoices, setInvoices] = useState<
    Array<{
      id: string;
      date: string;
      amount: number;
      currency: string;
      status: string | null;
      invoiceUrl: string | null;
      invoicePdf: string | null;
    }>
  >([]);
  const [plan, setPlan] = useState({
    tier: demo ? "CREATOR" : "STARTER",
    clipLimit: demo ? 80 : 20,
    clipsUsed: demo ? 48 : 0,
    currentPeriodEnd: demo ? "2026-07-13T00:00:00.000Z" : null as string | null,
    cancelAtPeriodEnd: false,
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/billing", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Unable to load billing.");
        if (!cancelled) {
          setPlan(payload.plan);
          setBillingConfigured(payload.billingConfigured);
          setHasSubscription(payload.hasSubscription);
          setInvoices(payload.invoices ?? []);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const currentPlan = titleCase(plan.tier);
  const currentPrice =
    plans.find((item) => item.name === currentPlan)?.monthly ?? 0;
  const usagePercent =
    plan.clipLimit > 0
      ? Math.min(100, Math.round((plan.clipsUsed / plan.clipLimit) * 100))
      : 0;
  const remaining = Math.max(0, plan.clipLimit - plan.clipsUsed);

  async function openPortal() {
    setBillingBusy(true);
    try {
      const response = await fetch("/api/billing/portal", { method: "POST" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to open billing.");
      if (payload.demo) {
        toast.info("The Stripe portal is disabled in demo mode.");
      } else {
        window.location.assign(payload.url);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to open billing.");
    } finally {
      setBillingBusy(false);
    }
  }

  async function choosePlan(name: string) {
    if (demo) {
      toast.success(`Demo plan changed to ${name}`);
      return;
    }
    if (hasSubscription) {
      await openPortal();
      return;
    }
    setBillingBusy(true);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tier: name.toUpperCase(),
          interval: yearly ? "yearly" : "monthly",
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to open checkout.");
      window.location.assign(payload.url);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to open checkout.",
      );
    } finally {
      setBillingBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="Workspace plan"
        title="Billing & usage"
        description="Manage your subscription, monitor monthly usage, and keep your content workflow moving."
      />

      <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
        <Card className="relative overflow-hidden p-5 sm:p-6">
          <div className="absolute right-0 top-0 size-60 rounded-full bg-violet-600/8 blur-[80px]" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <Badge variant="purple">
                <Sparkles className="size-3" />
                Current plan
              </Badge>
              <h2 className="mt-4 text-2xl font-semibold">{currentPlan}</h2>
              <p className="mt-2 max-w-md text-xs leading-5 text-slate-500">
                More clips, connected publishing, smart scheduling, brand presets,
                and advanced performance analytics.
              </p>
              <div className="mt-5 flex items-end gap-1">
                <span className="text-3xl font-semibold">${currentPrice}</span>
                <span className="pb-1 text-xs text-slate-600">/ month</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!billingConfigured || billingBusy}
                onClick={() => void openPortal()}
              >
                Change plan
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-rose-400"
                disabled={!billingConfigured || billingBusy}
                onClick={() => void openPortal()}
              >
                Cancel
              </Button>
            </div>
          </div>
          <div className="relative mt-6 flex flex-col gap-3 border-t border-white/[0.07] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
                <CheckCircle2 className="size-4" />
              </span>
              <div>
                <p className="text-[11px] font-medium text-slate-300">
                  {plan.currentPeriodEnd
                    ? `Current period ends ${formatBillingDate(
                        plan.currentPeriodEnd,
                      )}`
                    : "No paid subscription is attached"}
                </p>
                <p className="mt-1 text-[9px] text-slate-600">
                  {billingConfigured
                    ? `Plan price: $${currentPrice}.00 USD`
                    : "Billing checkout is not configured"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[9px] text-slate-600">
              <CreditCard className="size-3.5" />
              {billingConfigured ? "Managed by billing provider" : "No payment method"}
              <ChevronRight className="size-3" />
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Monthly usage</h2>
              <p className="mt-1 text-[9px] text-slate-600">
                {plan.currentPeriodEnd
                  ? `Resets ${formatBillingDate(plan.currentPeriodEnd)}`
                  : "Current usage period"}
              </p>
            </div>
            <Badge variant="blue">{usagePercent}% used</Badge>
          </div>
          <div className="mt-7">
            <div className="flex items-end justify-between">
              <div>
                <span className="text-3xl font-semibold">{plan.clipsUsed}</span>
                <span className="ml-1 text-xs text-slate-600">
                  of {plan.clipLimit} clips
                </span>
              </div>
              <span className="text-[9px] text-slate-600">
                {remaining} remaining
              </span>
            </div>
            <Progress value={usagePercent} className="mt-4 h-2" />
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/[0.07] pt-5">
            <div>
              <p className="text-[9px] text-slate-700">Generated clips</p>
              <p className="mt-1 text-xs font-medium text-slate-300">
                {plan.clipsUsed}
              </p>
            </div>
            <div>
              <p className="text-[9px] text-slate-700">Monthly allowance</p>
              <p className="mt-1 text-xs font-medium text-slate-300">
                {plan.tier === "PRO" ? "Unlimited" : plan.clipLimit}
              </p>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div>
          <h2 className="text-lg font-semibold">Compare plans</h2>
          <p className="mt-1 text-xs text-slate-600">
            Upgrade or downgrade whenever your workflow changes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className={cn("text-[10px]", !yearly ? "text-white" : "text-slate-600")}>
            Monthly
          </span>
          <button
            onClick={() => setYearly((value) => !value)}
            aria-label="Toggle yearly billing"
            aria-pressed={yearly}
            className={cn(
              "relative h-6 w-11 cursor-pointer rounded-full transition",
              yearly ? "bg-violet-500" : "bg-white/10",
            )}
          >
            <span
              className={cn(
                "absolute top-1 size-4 rounded-full bg-white transition",
                yearly ? "left-6" : "left-1",
              )}
            />
          </button>
          <span className={cn("text-[10px]", yearly ? "text-white" : "text-slate-600")}>
            Yearly
          </span>
          <Badge variant="success">Save 20%</Badge>
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {plans.map((plan) => {
          const current = plan.name === currentPlan;
          const price = yearly ? Math.round(plan.monthly * 0.8) : plan.monthly;
          return (
            <Card
              key={plan.name}
              className={cn(
                "relative p-5",
                plan.popular &&
                  "border-violet-400/30 bg-gradient-to-b from-violet-500/[0.08] to-[#101018]",
              )}
            >
              {plan.popular && (
                <Badge variant="purple" className="absolute right-4 top-4">
                  Most popular
                </Badge>
              )}
              <p className="text-sm font-semibold">{plan.name}</p>
              <p className="mt-2 min-h-8 text-[10px] text-slate-600">
                {plan.description}
              </p>
              <div className="mt-5 flex items-end gap-1">
                <span className="text-3xl font-semibold">${price}</span>
                <span className="pb-1 text-[10px] text-slate-600">/ month</span>
              </div>
              {yearly && (
                <p className="mt-1 text-[8px] text-emerald-400">
                  Billed ${price * 12} yearly
                </p>
              )}
              <Button
                variant={current ? "outline" : plan.popular ? "secondary" : "outline"}
                size="sm"
                className="mt-5 w-full"
                disabled={
                  current || billingBusy || (!billingConfigured && !demo)
                }
                onClick={() => void choosePlan(plan.name)}
              >
                {current ? "Current plan" : `Choose ${plan.name}`}
                {!current && <ArrowRight className="size-3.5" />}
              </Button>
              <div className="mt-6 space-y-3">
                {plan.features.map((feature) => (
                  <div
                    key={feature}
                    className="flex items-center gap-2 text-[10px] text-slate-500"
                  >
                    {feature === "Unlimited workflows" ? (
                      <Infinity className="size-3.5 text-violet-400" />
                    ) : (
                      <Check className="size-3.5 text-emerald-400" />
                    )}
                    {feature}
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold">Billing history</h2>
              <p className="mt-1 text-[9px] text-slate-600">
                Download past invoices and receipts
              </p>
            </div>
            <ReceiptText className="size-4 text-slate-600" />
          </div>
          <div className="divide-y divide-white/[0.06]">
            {(demo
              ? [
              ["Jun 13, 2026", "Creator plan", "$49.00", "Paid"],
              ["May 13, 2026", "Creator plan", "$49.00", "Paid"],
              ["Apr 13, 2026", "Creator plan", "$49.00", "Paid"],
                ]
              : invoices.map((invoice) => [
                  formatBillingDate(invoice.date),
                  `${invoice.currency.toUpperCase()} invoice`,
                  new Intl.NumberFormat("en-US", {
                    style: "currency",
                    currency: invoice.currency.toUpperCase(),
                  }).format(invoice.amount / 100),
                  invoice.status ?? "Unknown",
                  invoice.invoicePdf ?? invoice.invoiceUrl,
                ])
            ).map(([date, item, amount, status, invoiceLink]) => (
              <div
                key={date}
                className="grid grid-cols-[1fr_auto_auto] items-center gap-4 px-5 py-3.5 sm:grid-cols-[1fr_1fr_80px_60px]"
              >
                <p className="text-[10px] text-slate-400">{date}</p>
                <p className="hidden text-[10px] text-slate-600 sm:block">{item}</p>
                <p className="text-[10px] font-medium">{amount}</p>
                <a
                  href={
                    demo ? undefined : (invoiceLink ?? undefined)
                  }
                  target="_blank"
                  rel="noreferrer"
                  onClick={(event) => {
                    if (demo) {
                      event.preventDefault();
                      toast.success(`Demo invoice for ${date} opened`);
                    }
                  }}
                  className="flex cursor-pointer items-center gap-1 text-[9px] text-slate-600 hover:text-violet-300"
                >
                  <Download className="size-3" />
                  <span className="hidden sm:inline">{status}</span>
                </a>
              </div>
            ))}
            {!demo && invoices.length === 0 && (
              <p className="px-5 py-10 text-center text-[10px] text-slate-600">
                Invoice history will appear after billing is configured.
              </p>
            )}
          </div>
        </Card>

        <Card className="relative overflow-hidden p-5">
          <div className="absolute right-0 top-0 size-44 rounded-full bg-emerald-400/7 blur-[70px]" />
          <div className="relative">
            <span className="grid size-10 place-items-center rounded-xl bg-emerald-400/10 text-emerald-300">
              <ShieldCheck className="size-5" />
            </span>
            <h2 className="mt-4 text-sm font-semibold">Secure billing</h2>
            <p className="mt-2 text-[10px] leading-5 text-slate-600">
              {billingConfigured
                ? "Payments are handled by the configured billing provider. ClipFlow never stores full card details."
                : "No billing provider is configured. Plan changes are disabled until checkout and webhook credentials are installed."}
            </p>
            <div className="mt-5 flex items-center gap-2 border-t border-white/[0.06] pt-4 text-[9px] text-slate-600">
              <Zap className="size-3 text-violet-400" />
              Need higher limits? Contact sales for a custom plan.
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function titleCase(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function formatBillingDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", { timeZone: "UTC" });
}
