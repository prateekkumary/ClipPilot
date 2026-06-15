"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Instagram,
  Sparkles,
  UserRound,
  Youtube,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const steps = ["Workspace", "Channel", "Your goals"];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [channelConnected, setChannelConnected] = useState(false);
  const [goal, setGoal] = useState("Grow my audience");
  const [workspaceName, setWorkspaceName] = useState("My Creator Studio");
  const [busy, setBusy] = useState(false);

  async function next() {
    if (step === steps.length - 1) {
      setBusy(true);
      try {
        const response = await fetch("/api/settings", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            section: "onboarding",
            workspaceName,
            goal,
          }),
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Unable to complete onboarding.");
        }
        router.push("/dashboard");
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Unable to complete onboarding.",
        );
      } finally {
        setBusy(false);
      }
      return;
    }
    setStep((value) => value + 1);
  }

  async function connectYouTube() {
    setBusy(true);
    try {
      const response = await fetch("/api/youtube/connect", { method: "POST" });
      const payload = await response.json();
      if (!response.ok || !payload.authorizationUrl) {
        throw new Error(payload.error ?? "Unable to connect YouTube.");
      }
      if (payload.authorizationUrl.includes("mock=connected")) {
        setChannelConnected(true);
        toast.success("Demo YouTube channel connected");
      } else {
        window.location.assign(payload.authorizationUrl);
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to connect YouTube.",
      );
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-[#07070b]">
      <div className="page-grid absolute inset-0" />
      <div className="absolute left-1/2 top-0 h-72 w-[600px] -translate-x-1/2 rounded-full bg-violet-600/12 blur-[120px]" />
      <header className="relative flex h-20 items-center justify-between px-5 sm:px-10">
        <Logo />
        <button
          onClick={() => router.push("/dashboard")}
          className="cursor-pointer text-xs text-slate-600 transition hover:text-slate-300"
        >
          Skip for now
        </button>
      </header>

      <section className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-10">
        <div className="mb-9 flex items-center justify-center">
          {steps.map((label, index) => (
            <div key={label} className="flex items-center">
              <div className="flex flex-col items-center">
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-full border text-xs font-semibold transition",
                    index < step &&
                      "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
                    index === step &&
                      "border-violet-400 bg-violet-500 text-white shadow-[0_0_24px_rgba(139,92,246,.35)]",
                    index > step &&
                      "border-white/10 bg-white/[0.03] text-slate-700",
                  )}
                >
                  {index < step ? <Check className="size-4" /> : index + 1}
                </span>
                <span
                  className={cn(
                    "mt-2 hidden text-[10px] sm:block",
                    index === step ? "text-slate-300" : "text-slate-700",
                  )}
                >
                  {label}
                </span>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={cn(
                    "mb-5 h-px w-16 bg-white/10 sm:w-28",
                    index < step && "bg-emerald-400/30",
                  )}
                />
              )}
            </div>
          ))}
        </div>

        <Card className="overflow-hidden p-1">
          <div className="rounded-[14px] border border-white/[0.05] bg-[#0c0c13] p-6 sm:p-9">
            {step === 0 && (
              <div>
                <span className="grid size-11 place-items-center rounded-2xl bg-violet-500/10 text-violet-300">
                  <UserRound className="size-5" />
                </span>
                <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                  Set up your workspace
                </h1>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  This is where your videos, clips, team, and connected accounts
                  will live.
                </p>
                <div className="mt-7 space-y-4">
                  <label className="block">
                    <span className="mb-2 block text-xs font-medium text-slate-400">
                      Workspace name
                    </span>
                    <Input
                      value={workspaceName}
                      onChange={(event) => setWorkspaceName(event.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-medium text-slate-400">
                      Your primary role
                    </span>
                    <select className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-sm text-slate-300 outline-none focus:border-violet-400/50">
                      <option>Content creator</option>
                      <option>Podcast host</option>
                      <option>Social media manager</option>
                      <option>Agency owner</option>
                      <option>Video editor</option>
                    </select>
                  </label>
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <span className="grid size-11 place-items-center rounded-2xl bg-red-500/10 text-red-400">
                  <Youtube className="size-5" />
                </span>
                <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                  Connect your YouTube channel
                </h1>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  ClipFlow will watch for new uploads and bring your video library
                  into one place.
                </p>
                <button
                  onClick={() => void connectYouTube()}
                  disabled={busy || channelConnected}
                  className={cn(
                    "mt-7 flex w-full cursor-pointer items-center gap-4 rounded-2xl border p-4 text-left transition",
                    channelConnected
                      ? "border-emerald-400/25 bg-emerald-400/[0.06]"
                      : "border-white/10 bg-white/[0.025] hover:border-white/20",
                  )}
                >
                  <span className="grid size-12 place-items-center rounded-xl bg-red-500/10 text-red-400">
                    <Youtube className="size-6" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold">
                      {channelConnected ? "YouTube connected" : "Connect with YouTube"}
                    </span>
                    <span className="mt-1 block text-xs text-slate-600">
                      {channelConnected
                        ? "The channel is ready to sync"
                        : "Secure OAuth connection · read-only access"}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "grid size-7 place-items-center rounded-full",
                      channelConnected
                        ? "bg-emerald-400 text-slate-950"
                        : "bg-white/5 text-slate-500",
                    )}
                  >
                    {channelConnected ? (
                      <Check className="size-4" />
                    ) : (
                      <ArrowRight className="size-4" />
                    )}
                  </span>
                </button>
                <p className="mt-4 text-center text-[10px] text-slate-700">
                  We never publish or change your YouTube content without permission.
                </p>
              </div>
            )}

            {step === 2 && (
              <div>
                <span className="grid size-11 place-items-center rounded-2xl bg-sky-500/10 text-sky-300">
                  <Sparkles className="size-5" />
                </span>
                <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                  What do you want to achieve?
                </h1>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  We’ll tailor your dashboard and recommendations around your goal.
                </p>
                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  {[
                    ["Grow my audience", Sparkles],
                    ["Post consistently", Instagram],
                    ["Save editing time", Youtube],
                    ["Scale a content team", UserRound],
                  ].map(([label, Icon]) => (
                    <button
                      key={label as string}
                      onClick={() => setGoal(label as string)}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition",
                        goal === label
                          ? "border-violet-400/40 bg-violet-500/10 text-white"
                          : "border-white/8 bg-white/[0.025] text-slate-400 hover:border-white/15",
                      )}
                    >
                      <Icon className="size-4 text-violet-300" />
                      {label as string}
                      {goal === label && (
                        <Check className="ml-auto size-4 text-emerald-400" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-9 flex items-center justify-between border-t border-white/[0.07] pt-5">
              <Button
                variant="ghost"
                onClick={() => setStep((value) => Math.max(0, value - 1))}
                disabled={step === 0}
              >
                <ArrowLeft className="size-4" />
                Back
              </Button>
              <Button onClick={() => void next()} disabled={busy}>
                {step === steps.length - 1 ? "Open dashboard" : "Continue"}
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        </Card>
      </section>
    </main>
  );
}
