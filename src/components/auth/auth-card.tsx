"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getProviders, signIn } from "next-auth/react";
import { ArrowRight, Check, Eye, EyeOff, Github, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AuthCard({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [providers, setProviders] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const isSignUp = mode === "sign-up";

  useEffect(() => {
    let active = true;
    getProviders().then((available) => {
      if (active) {
        setProviders(
          Object.keys(available ?? {}).filter((provider) => provider !== "credentials"),
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      if (isSignUp) {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });
        const payload = (await response.json()) as { error?: string };
        if (!response.ok) {
          throw new Error(payload.error ?? "Unable to create your account.");
        }
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
        callbackUrl: isSignUp ? "/onboarding" : "/dashboard",
      });

      if (!result?.ok) {
        throw new Error(
          isSignUp
            ? "Account created, but sign-in failed. Please sign in manually."
            : "Invalid email or password.",
        );
      }

      toast.success(isSignUp ? "Account created" : "Signed in");
      router.push(isSignUp ? "/onboarding" : "/dashboard");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative grid min-h-screen bg-[#07070b] lg:grid-cols-2">
      <div className="page-grid pointer-events-none absolute inset-0" />
      <section className="relative flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-14">
        <Logo />
        <div className="my-auto w-full max-w-md self-center py-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-400">
              {isSignUp ? "Start creating" : "Welcome back"}
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">
              {isSignUp ? "Build your content engine" : "Sign in to ClipFlow"}
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              {isSignUp
                ? "Turn your long-form videos into a month of social content."
                : "Pick up where you left off and keep your content moving."}
            </p>
          </div>

          {providers.length > 0 && (
            <>
              <div className="mt-8 grid grid-cols-2 gap-3">
                {providers.includes("google") && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() =>
                      signIn("google", {
                        callbackUrl: isSignUp ? "/onboarding" : "/dashboard",
                      })
                    }
                  >
                    <span className="text-base font-bold">G</span>
                    Google
                  </Button>
                )}
                {providers.includes("github") && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() =>
                      signIn("github", {
                        callbackUrl: isSignUp ? "/onboarding" : "/dashboard",
                      })
                    }
                  >
                    <Github className="size-4" />
                    GitHub
                  </Button>
                )}
              </div>
              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-white/[0.07]" />
                <span className="text-[10px] uppercase tracking-wider text-slate-700">
                  or continue with email
                </span>
                <div className="h-px flex-1 bg-white/[0.07]" />
              </div>
            </>
          )}

          <form
            className={providers.length > 0 ? "space-y-4" : "mt-8 space-y-4"}
            onSubmit={submit}
          >
            {isSignUp && (
              <label className="block">
                <span className="mb-2 block text-xs font-medium text-slate-400">
                  Full name
                </span>
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Jordan Miller"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                />
              </label>
            )}
            <label className="block">
              <span className="mb-2 block text-xs font-medium text-slate-400">
                Email address
              </span>
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
                autoComplete="email"
                required
              />
            </label>
            <label className="block">
              <span className="mb-2 flex items-center justify-between text-xs font-medium text-slate-400">
                Password
                {!isSignUp && (
                  <span
                    className="text-slate-600"
                    title="Password reset email delivery is not configured."
                  >
                    Forgot password?
                  </span>
                )}
              </span>
              <span className="relative block">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isSignUp ? "At least 8 characters" : "Enter your password"}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  required
                  minLength={isSignUp ? 10 : 8}
                  maxLength={128}
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-600 transition hover:text-slate-300"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </span>
            </label>
            {isSignUp && (
              <label className="flex items-start gap-2.5 text-xs leading-5 text-slate-500">
                <input
                  type="checkbox"
                  required
                  className="mt-1 accent-violet-500"
                />
                <span>
                  I agree to the{" "}
                  <a href="/terms" className="text-slate-300 hover:text-white">
                    Terms
                  </a>{" "}
                  and{" "}
                  <a href="/privacy" className="text-slate-300 hover:text-white">
                    Privacy Policy
                  </a>
                  .
                </span>
              </label>
            )}
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-400/15 bg-rose-500/[0.07] px-3 py-2.5 text-xs text-rose-300"
              >
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <ArrowRight className="size-4" />
              )}
              {isSignUp ? "Create free account" : "Sign in"}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-600">
            {isSignUp ? "Already have an account?" : "New to ClipFlow?"}{" "}
            <Link
              href={isSignUp ? "/sign-in" : "/sign-up"}
              className="font-semibold text-violet-400 hover:text-violet-300"
            >
              {isSignUp ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
        <p className="text-[10px] text-slate-700">
          © 2026 ClipFlow AI. Secure by design.
        </p>
      </section>

      <section className="relative hidden overflow-hidden border-l border-white/[0.06] bg-[#0c0c13] lg:flex lg:items-center lg:justify-center">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(124,58,237,.2),transparent_35%),radial-gradient(circle_at_20%_80%,rgba(14,165,233,.12),transparent_35%)]" />
        <div className="page-grid absolute inset-0 opacity-70" />
        <div className="relative max-w-lg px-10">
          <div className="rounded-[28px] border border-white/10 bg-white/[0.045] p-3 shadow-[0_40px_120px_rgba(0,0,0,.45)] backdrop-blur-xl">
            <div className="rounded-2xl border border-white/[0.07] bg-[#0d0d14] p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">This month</p>
                  <p className="mt-1 text-xl font-semibold">Your growth engine</p>
                </div>
                <div className="rounded-xl bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300">
                  +28.4%
                </div>
              </div>
              <div className="mt-8 grid grid-cols-3 gap-3">
                {[
                  ["42", "Clips"],
                  ["1.2M", "Views"],
                  ["7.8%", "Engagement"],
                ].map(([value, label]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-4"
                  >
                    <p className="text-lg font-semibold">{value}</p>
                    <p className="mt-1 text-[10px] text-slate-600">{label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.025] p-4">
                <p className="text-xs font-semibold">Clip performance</p>
                <div className="mt-5 flex h-28 items-end gap-2">
                  {[32, 48, 42, 68, 58, 82, 72, 96].map((height, index) => (
                    <div
                      key={index}
                      style={{ height: `${height}%` }}
                      className="flex-1 rounded-t-sm bg-gradient-to-t from-violet-700/40 to-violet-400"
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-8 flex items-start gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-violet-500/15 text-violet-300">
              <Check className="size-4" />
            </span>
            <div>
              <p className="text-sm font-medium">
                Join 4,800+ creators working smarter
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Your free trial includes every Creator plan feature. No card needed.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
