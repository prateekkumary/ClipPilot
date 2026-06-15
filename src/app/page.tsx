"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Captions,
  Check,
  ChevronRight,
  CircleHelp,
  Instagram,
  Layers3,
  Menu,
  Play,
  Quote,
  Rocket,
  Scissors,
  Sparkles,
  Users,
  WandSparkles,
  X,
  Youtube,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { ProductPreview } from "@/components/marketing/product-preview";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const features = [
  {
    icon: WandSparkles,
    title: "Viral moment detection",
    description:
      "AI scores every moment for hook strength, retention, clarity, and shareability.",
    iconClass: "border-violet-400/15 bg-violet-400/10 text-violet-300",
  },
  {
    icon: Captions,
    title: "Dynamic auto captions",
    description:
      "Word-perfect captions styled to match your brand and hold viewer attention.",
    iconClass: "border-sky-400/15 bg-sky-400/10 text-sky-300",
  },
  {
    icon: Layers3,
    title: "Smart vertical reframing",
    description:
      "Keep faces and key action centered with intelligent 9:16 subject tracking.",
    iconClass: "border-pink-400/15 bg-pink-400/10 text-pink-300",
  },
  {
    icon: Rocket,
    title: "Multi-platform posting",
    description:
      "Publish once to TikTok, Reels, and Shorts with optimized metadata for each.",
    iconClass: "border-orange-400/15 bg-orange-400/10 text-orange-300",
  },
  {
    icon: CalendarClock,
    title: "Smart scheduling",
    description:
      "Post when your audience is active with recommendations based on performance.",
    iconClass: "border-emerald-400/15 bg-emerald-400/10 text-emerald-300",
  },
  {
    icon: BarChart3,
    title: "Creator analytics",
    description:
      "Understand what hooks, topics, and formats consistently drive your growth.",
    iconClass: "border-blue-400/15 bg-blue-400/10 text-blue-300",
  },
  {
    icon: Users,
    title: "Team workspace",
    description:
      "Review, approve, and publish with clear roles for editors and collaborators.",
    iconClass: "border-indigo-400/15 bg-indigo-400/10 text-indigo-300",
  },
  {
    icon: Sparkles,
    title: "Brand presets",
    description:
      "Save caption styles, colors, logos, and platform defaults for every project.",
    iconClass: "border-fuchsia-400/15 bg-fuchsia-400/10 text-fuchsia-300",
  },
];

const faqs = [
  [
    "How does ClipFlow AI find viral moments?",
    "Our AI analyzes the transcript, pacing, emotion, topic shifts, and hook strength across your entire video. Each candidate moment receives a viral score so you can review the strongest clips first.",
  ],
  [
    "Do I need to upload every video manually?",
    "No. Connect your YouTube channel once and ClipFlow can monitor new uploads automatically. You can also choose individual videos or paste a YouTube URL.",
  ],
  [
    "Can I edit clips before they are posted?",
    "Yes. Every clip opens in a focused review editor where you can adjust timing, captions, title, description, hashtags, and target platforms.",
  ],
  [
    "Which social platforms are supported?",
    "The demo includes workflows for TikTok, Instagram Reels, and YouTube Shorts. Production API integrations can be enabled with your platform credentials.",
  ],
  [
    "Does ClipFlow post automatically?",
    "On Creator and Pro plans, you can schedule clips or enable auto-posting with platform-specific guardrails and approval rules.",
  ],
];

const steps = [
  {
    number: "01",
    icon: Youtube,
    title: "Connect YouTube",
    description: "Securely connect your channel once. No manual uploads required.",
  },
  {
    number: "02",
    icon: Zap,
    title: "Detect new uploads",
    description: "ClipFlow monitors your channel and starts working automatically.",
  },
  {
    number: "03",
    icon: Sparkles,
    title: "AI finds viral moments",
    description: "Every potential clip is scored for hooks, retention, and impact.",
  },
  {
    number: "04",
    icon: CalendarClock,
    title: "Review or auto-post",
    description: "Polish your clips, schedule them, or let your workflow run itself.",
  },
];

const plans = [
  {
    name: "Starter",
    price: "$19",
    description: "For creators building consistency.",
    features: ["20 clips per month", "1080p exports", "Auto captions", "1 workspace"],
    cta: "Start free",
  },
  {
    name: "Creator",
    price: "$49",
    description: "For creators ready to scale.",
    features: [
      "80 clips per month",
      "Smart scheduling",
      "3 social accounts",
      "Brand presets",
      "Advanced analytics",
    ],
    cta: "Start free",
    popular: true,
  },
  {
    name: "Pro",
    price: "$99",
    description: "For teams and content engines.",
    features: [
      "Unlimited workflows",
      "Auto-posting",
      "5 team members",
      "Priority rendering",
      "Full analytics suite",
    ],
    cta: "Start free",
  },
];

export default function LandingPage() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07070b] text-white">
      <div className="page-grid pointer-events-none absolute inset-x-0 top-0 h-[1000px]" />
      <div className="noise" />
      <div className="pointer-events-none absolute left-[5%] top-20 size-[420px] rounded-full bg-violet-700/10 blur-[120px]" />
      <div className="pointer-events-none absolute right-[3%] top-64 size-[360px] rounded-full bg-sky-600/8 blur-[120px]" />

      <nav className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#07070b]/75 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 lg:px-8">
          <Logo />
          <div className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
            <a href="#how-it-works" className="transition hover:text-white">
              How it works
            </a>
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#pricing" className="transition hover:text-white">
              Pricing
            </a>
            <a href="#faq" className="transition hover:text-white">
              FAQ
            </a>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="hidden sm:flex">
              <Link href="/sign-in">
                Sign in
              </Link>
            </Button>
            <Button asChild size="sm" className="rounded-lg">
              <Link href="/sign-up">
                Start free
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((current) => !current)}
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
          </div>
        </div>
        {mobileOpen && (
          <div className="border-t border-white/[0.06] px-5 py-3 md:hidden">
            <div
              role="navigation"
              aria-label="Mobile navigation"
              className="mx-auto grid max-w-7xl gap-1"
            >
              {[
                ["#how-it-works", "How it works"],
                ["#features", "Features"],
                ["#pricing", "Pricing"],
                ["#faq", "FAQ"],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-white/[0.04] hover:text-white"
                >
                  {label}
                </a>
              ))}
              <Link
                href="/sign-in"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-white/[0.04] hover:text-white sm:hidden"
              >
                Sign in
              </Link>
            </div>
          </div>
        )}
      </nav>

      <section className="relative mx-auto max-w-7xl px-5 pb-28 pt-20 text-center sm:pt-28 lg:px-8 lg:pt-32">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/[0.08] px-3 py-1.5 text-xs font-medium text-violet-200"
        >
          <Sparkles className="size-3.5" />
          Your content engine, now on autopilot
          <ChevronRight className="size-3.5" />
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.08 }}
          className="text-gradient mx-auto mt-7 max-w-5xl text-balance text-5xl font-semibold leading-[1.03] tracking-[-0.045em] sm:text-6xl lg:text-[78px]"
        >
          Turn long videos into viral clips automatically
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.16 }}
          className="mx-auto mt-6 max-w-2xl text-balance text-base leading-7 text-slate-400 sm:text-lg"
        >
          ClipFlow detects new YouTube uploads, finds the moments your audience
          will love, and turns them into ready-to-post Shorts, Reels, and TikToks.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.24 }}
          className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <Button asChild size="lg" className="min-w-44">
            <Link href="/sign-up">
              Start free trial
              <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="min-w-40">
            <a href="#demo">
              <span className="grid size-6 place-items-center rounded-full bg-white/10">
                <Play className="size-2.5 fill-white text-white" />
              </span>
              Watch demo
            </a>
          </Button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.45 }}
          className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] text-slate-600"
        >
          {["7-day free trial", "No credit card", "Cancel anytime"].map((item) => (
            <span key={item} className="flex items-center gap-1.5">
              <Check className="size-3 text-emerald-400" />
              {item}
            </span>
          ))}
        </motion.div>

        <div id="demo">
          <ProductPreview />
        </div>

        <div className="mt-16 border-t border-white/[0.06] pt-9">
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-600">
            Built for the next generation of creators
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-12 gap-y-5 text-sm font-semibold text-slate-500">
            <span className="flex items-center gap-2">
              <Youtube className="size-4" /> YouTube
            </span>
            <span className="flex items-center gap-2">
              <Instagram className="size-4" /> Instagram
            </span>
            <span className="flex items-center gap-2">
              <span className="font-black">♪</span> TikTok
            </span>
            <span className="flex items-center gap-2">
              <Scissors className="size-4" /> Creator Studio
            </span>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="relative border-y border-white/[0.05] bg-white/[0.012] py-28">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <SectionHeading
            eyebrow="One workflow. Endless output."
            title="From upload to everywhere"
            description="Connect your channel once. ClipFlow handles the repetitive work while you stay in control of every post."
          />
          <div className="relative mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="absolute left-[12%] right-[12%] top-7 hidden border-t border-dashed border-violet-500/25 lg:block" />
            {steps.map((step, index) => (
              <motion.div
                key={step.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ delay: index * 0.08 }}
                className="relative"
              >
                <div className="relative z-10 mb-6 grid size-14 place-items-center rounded-2xl border border-violet-400/20 bg-[#12121b] text-violet-300 shadow-[0_0_40px_rgba(124,58,237,0.12)]">
                  <step.icon className="size-5" />
                </div>
                <p className="text-[10px] font-semibold tracking-[0.18em] text-violet-400">
                  STEP {step.number}
                </p>
                <h3 className="mt-2 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 max-w-xs text-sm leading-6 text-slate-500">
                  {step.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="relative py-28">
        <div className="pointer-events-none absolute left-1/2 top-24 h-64 w-[700px] -translate-x-1/2 rounded-full bg-violet-600/8 blur-[120px]" />
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <SectionHeading
            eyebrow="Everything your content needs"
            title="More reach. Less repetition."
            description="A complete system for finding, polishing, publishing, and learning from your best content."
          />
          <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: (index % 4) * 0.07 }}
                whileHover={{ y: -4 }}
              >
                <Card className="group h-full p-5 transition duration-300 hover:border-white/15 hover:bg-white/[0.045]">
                  <div
                    className={`grid size-11 place-items-center rounded-xl border ${feature.iconClass}`}
                  >
                    <feature.icon className="size-5" />
                  </div>
                  <h3 className="mt-5 font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {feature.description}
                  </p>
                  <div className="mt-5 flex items-center gap-1 text-xs font-medium text-slate-600 transition group-hover:text-violet-300">
                    Learn more <ArrowRight className="size-3" />
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-white/[0.05] bg-white/[0.012] py-28">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[.8fr_1.2fr] lg:items-center lg:px-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/15 bg-violet-400/[0.07] px-3 py-1.5 text-[11px] font-semibold text-violet-300">
              <BarChart3 className="size-3.5" />
              Intelligence that compounds
            </div>
            <h2 className="mt-6 max-w-xl text-balance text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">
              Know exactly what makes your audience stop scrolling
            </h2>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-500">
              Connect viral scores to real performance. ClipFlow shows which hooks,
              topics, lengths, and caption styles consistently drive reach.
            </p>
            <div className="mt-8 space-y-4">
              {[
                "Compare AI predictions with real platform results",
                "Identify repeatable formats across your top clips",
                "Turn performance insights into smarter future edits",
              ].map((item) => (
                <div key={item} className="flex items-center gap-3 text-sm text-slate-300">
                  <span className="grid size-6 place-items-center rounded-full bg-emerald-400/10 text-emerald-400">
                    <Check className="size-3.5" />
                  </span>
                  {item}
                </div>
              ))}
            </div>
          </div>

          <Card className="overflow-hidden p-3">
            <div className="rounded-xl border border-white/[0.06] bg-[#0b0b11] p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">Content performance</p>
                  <p className="mt-1 text-2xl font-semibold">2,438,290 views</p>
                </div>
                <div className="rounded-lg bg-emerald-400/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300">
                  +28.4%
                </div>
              </div>
              <div className="mt-9 flex h-52 items-end gap-2">
                {[35, 48, 42, 62, 56, 74, 66, 83, 72, 92, 84, 100].map(
                  (height, index) => (
                    <motion.div
                      key={index}
                      initial={{ height: 0 }}
                      whileInView={{ height: `${height}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.6, delay: index * 0.04 }}
                      className="flex-1 rounded-t-md bg-gradient-to-t from-violet-600/30 to-violet-400"
                    />
                  ),
                )}
              </div>
              <div className="mt-4 flex justify-between text-[9px] text-slate-700">
                <span>May 13</span>
                <span>May 20</span>
                <span>May 27</span>
                <span>Jun 3</span>
                <span>Jun 13</span>
              </div>
            </div>
          </Card>
        </div>
      </section>

      <section className="py-28">
        <div className="mx-auto max-w-5xl px-5 text-center lg:px-8">
          <Quote className="mx-auto size-8 fill-violet-400/20 text-violet-400" />
          <blockquote className="mx-auto mt-7 max-w-4xl text-balance text-2xl font-medium leading-relaxed tracking-[-0.02em] text-slate-200 sm:text-3xl">
            “ClipFlow turned one weekly podcast into a full content calendar. We
            went from posting when we had time to publishing our best moments
            every single day.”
          </blockquote>
          <div className="mt-8 flex items-center justify-center gap-3">
            <div className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-sky-400 text-sm font-bold">
              JM
            </div>
            <div className="text-left">
              <p className="text-sm font-semibold">Jordan Miller</p>
              <p className="text-xs text-slate-600">Host, The Next Build</p>
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" className="border-y border-white/[0.05] bg-white/[0.012] py-28">
        <div className="mx-auto max-w-6xl px-5 lg:px-8">
          <SectionHeading
            eyebrow="Simple, transparent pricing"
            title="Start creating. Scale when you’re ready."
            description="Every plan includes AI clipping, automatic captions, and high-quality exports."
          />
          <div className="mt-16 grid gap-4 lg:grid-cols-3">
            {plans.map((plan) => (
              <Card
                key={plan.name}
                className={`relative p-6 ${
                  plan.popular
                    ? "border-violet-400/35 bg-gradient-to-b from-violet-500/[0.09] to-[#101018] shadow-[0_0_60px_rgba(124,58,237,0.12)]"
                    : ""
                }`}
              >
                {plan.popular && (
                  <span className="absolute right-5 top-5 rounded-full bg-violet-500 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider">
                    Most popular
                  </span>
                )}
                <p className="font-semibold">{plan.name}</p>
                <p className="mt-2 text-sm text-slate-500">{plan.description}</p>
                <div className="mt-7 flex items-end gap-1">
                  <span className="text-4xl font-semibold tracking-tight">
                    {plan.price}
                  </span>
                  <span className="pb-1 text-sm text-slate-600">/ month</span>
                </div>
                <Button
                  asChild
                  variant={plan.popular ? "secondary" : "outline"}
                  className="mt-6 w-full"
                >
                  <Link href="/sign-up">
                    {plan.cta}
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <div className="mt-7 space-y-3">
                  {plan.features.map((feature) => (
                    <div
                      key={feature}
                      className="flex items-center gap-2.5 text-sm text-slate-400"
                    >
                      <Check className="size-4 text-emerald-400" />
                      {feature}
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="py-28">
        <div className="mx-auto max-w-3xl px-5 lg:px-8">
          <SectionHeading
            eyebrow="Questions, answered"
            title="Everything you need to know"
            description="Can’t find your answer? Reach our team at hello@clipflow.ai."
          />
          <div className="mt-14 divide-y divide-white/[0.07] border-y border-white/[0.07]">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-slate-200">
                  <span className="flex items-center gap-3">
                    <CircleHelp className="size-4 text-violet-400" />
                    {question}
                  </span>
                  <ChevronRight className="size-4 text-slate-600 transition group-open:rotate-90" />
                </summary>
                <p className="max-w-2xl pb-1 pl-7 pt-4 text-sm leading-6 text-slate-500">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 pb-20 lg:px-8">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[30px] border border-violet-400/20 bg-gradient-to-br from-violet-600/20 via-[#141320] to-sky-500/10 px-6 py-16 text-center shadow-[0_30px_100px_rgba(76,29,149,0.18)] sm:px-12">
          <div className="page-grid absolute inset-0 opacity-50" />
          <div className="absolute left-1/2 top-0 h-40 w-96 -translate-x-1/2 rounded-full bg-violet-400/20 blur-[90px]" />
          <div className="relative">
            <h2 className="text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-5xl">
              Your next viral clip is already in your library
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
              Connect your channel and let ClipFlow find it. Start free for 7 days.
            </p>
            <Button asChild size="lg" className="mt-8">
              <Link href="/sign-up">
                Start creating for free
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06]">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(3,1fr)] lg:px-8">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-6 text-slate-600">
              Turn every long-form video into a reliable engine for audience growth.
            </p>
          </div>
          {[
            {
              title: "Product",
              links: [
                ["Features", "/#features"],
                ["Pricing", "/#pricing"],
                ["How it works", "/#how-it-works"],
              ],
            },
            {
              title: "Resources",
              links: [
                ["Demo", "/#demo"],
                ["FAQ", "/#faq"],
                ["Sign in", "/sign-in"],
              ],
            },
            {
              title: "Legal",
              links: [
                ["Privacy", "/privacy"],
                ["Terms", "/terms"],
                ["Security", "/security"],
              ],
            },
          ].map(({ title, links }) => (
            <div key={title}>
              <p className="text-xs font-semibold text-slate-300">{title}</p>
              <div className="mt-4 space-y-3">
                {links.map(([label, href]) => (
                  <Link
                    key={label}
                    href={href}
                    className="block text-xs text-slate-600 transition hover:text-slate-300"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mx-auto flex max-w-7xl flex-col gap-3 border-t border-white/[0.05] px-5 py-6 text-[11px] text-slate-700 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <p>© 2026 ClipFlow AI. All rights reserved.</p>
          <p>Designed for creators who value their time.</p>
        </div>
      </footer>
    </main>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-400">
        {eyebrow}
      </p>
      <h2 className="mt-4 text-balance text-3xl font-semibold tracking-[-0.035em] sm:text-5xl">
        {title}
      </h2>
      <p className="mx-auto mt-5 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
        {description}
      </p>
    </div>
  );
}
