"use client";

import { motion } from "framer-motion";
import {
  Check,
  ChevronRight,
  Play,
  Scissors,
  Sparkles,
  Youtube,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function ProductPreview() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.8, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto mt-16 max-w-6xl"
    >
      <div className="absolute -inset-10 -z-10 bg-[radial-gradient(circle_at_center,rgba(124,58,237,0.18),transparent_62%)] blur-2xl" />
      <div className="overflow-hidden rounded-[26px] border border-white/12 bg-[#0d0d14]/92 p-2 shadow-[0_40px_140px_rgba(0,0,0,0.55),0_0_80px_rgba(124,58,237,0.08)] backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
          <div className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-rose-400/70" />
            <span className="size-2.5 rounded-full bg-amber-400/70" />
            <span className="size-2.5 rounded-full bg-emerald-400/70" />
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 py-1.5 text-[10px] text-slate-500">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            app.clipflow.ai
          </div>
          <div className="w-12" />
        </div>

        <div className="grid min-h-[430px] grid-cols-[64px_1fr] md:grid-cols-[190px_1fr]">
          <div className="border-r border-white/[0.07] p-3">
            <div className="mb-8 flex items-center gap-2 px-1.5 py-2">
              <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-sky-400">
                <Sparkles className="size-3.5 text-white" />
              </span>
              <span className="hidden text-xs font-bold md:block">ClipFlow AI</span>
            </div>
            {["Overview", "Videos", "AI clips", "Schedule"].map((item, index) => (
              <div
                key={item}
                className={`mb-1 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[10px] ${
                  index === 0
                    ? "bg-violet-500/12 text-violet-300"
                    : "text-slate-600"
                }`}
              >
                <span
                  className={`size-2 rounded-sm ${
                    index === 0 ? "bg-violet-400" : "bg-slate-700"
                  }`}
                />
                <span className="hidden md:block">{item}</span>
              </div>
            ))}
          </div>

          <div className="overflow-hidden p-4 md:p-7">
            <div className="mb-6 flex items-start justify-between">
              <div>
                <p className="text-[10px] text-slate-500">Welcome back, Jordan</p>
                <h3 className="mt-1 text-base font-semibold md:text-xl">
                  Your content engine
                </h3>
              </div>
              <div className="hidden rounded-lg bg-white px-3 py-2 text-[9px] font-bold text-slate-950 sm:block">
                + Generate clips
              </div>
            </div>

            <div className="mb-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {[
                ["Clips generated", "148", "+12%"],
                ["Total views", "2.4M", "+28%"],
                ["Scheduled", "12", "This week"],
                ["Engagement", "7.8%", "+1.4%"],
              ].map(([label, value, trend]) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3"
                >
                  <p className="truncate text-[8px] text-slate-500">{label}</p>
                  <div className="mt-2 flex items-end justify-between gap-2">
                    <p className="text-sm font-semibold md:text-lg">{value}</p>
                    <p className="text-[7px] text-emerald-400">{trend}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 lg:grid-cols-[1.3fr_.7fr]">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-[10px] font-semibold">Recent AI clips</p>
                  <p className="text-[8px] text-violet-400">View all</p>
                </div>
                <div className="space-y-2.5">
                  {[
                    ["The idea is not the hard part", "94", "Ready"],
                    ["Stop chasing more followers", "91", "Rendering"],
                    ["This system saved me 20 hours", "88", "Posted"],
                  ].map(([title, score, status], index) => (
                    <div
                      key={title}
                      className="flex items-center gap-3 rounded-lg border border-white/[0.05] bg-[#0b0b11] p-2"
                    >
                      <div
                        className={`grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br ${
                          [
                            "from-violet-600 to-orange-400",
                            "from-blue-600 to-cyan-400",
                            "from-amber-500 to-rose-500",
                          ][index]
                        }`}
                      >
                        <Play className="size-2.5 fill-white text-white" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[9px] font-medium">{title}</p>
                        <p className="mt-1 text-[7px] text-slate-600">
                          Viral score {score}
                        </p>
                      </div>
                      <Badge
                        variant={status === "Posted" ? "success" : "purple"}
                        className="hidden px-1.5 py-0.5 text-[7px] sm:flex"
                      >
                        {status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
                <p className="text-[10px] font-semibold">AI processing</p>
                <div className="mt-5 flex justify-center">
                  <div className="relative grid size-24 place-items-center rounded-full bg-[conic-gradient(#8b5cf6_0deg,#38bdf8_266deg,rgba(255,255,255,.05)_266deg)]">
                    <div className="grid size-[82px] place-items-center rounded-full bg-[#111119]">
                      <div className="text-center">
                        <p className="text-lg font-bold">74%</p>
                        <p className="text-[7px] text-slate-500">Analyzing</p>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-5 space-y-2">
                  {["Transcript extracted", "Hooks detected", "Cutting clips"].map(
                    (step, index) => (
                      <div
                        key={step}
                        className="flex items-center gap-2 text-[8px] text-slate-500"
                      >
                        <span
                          className={`grid size-3.5 place-items-center rounded-full ${
                            index < 2
                              ? "bg-emerald-400/15 text-emerald-400"
                              : "bg-violet-400/15 text-violet-400"
                          }`}
                        >
                          {index < 2 ? (
                            <Check className="size-2" />
                          ) : (
                            <span className="size-1 rounded-full bg-violet-400" />
                          )}
                        </span>
                        {step}
                      </div>
                    ),
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -left-3 top-[34%] hidden w-52 rounded-2xl border border-white/10 bg-[#14141e]/90 p-3.5 shadow-2xl backdrop-blur-xl md:block lg:-left-16"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-red-500/12">
            <Youtube className="size-4 text-red-400" />
          </span>
          <div>
            <p className="text-[10px] font-semibold">New upload detected</p>
            <p className="mt-1 text-[8px] text-slate-500">Processing automatically</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, 9, 0] }}
        transition={{
          duration: 5.5,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 0.7,
        }}
        className="absolute -right-3 bottom-[18%] hidden w-52 rounded-2xl border border-white/10 bg-[#14141e]/90 p-3.5 shadow-2xl backdrop-blur-xl md:block lg:-right-16"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-violet-500/12">
            <Scissors className="size-4 text-violet-300" />
          </span>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold">6 clips ready</p>
              <ChevronRight className="size-3 text-slate-600" />
            </div>
            <p className="mt-1 text-[8px] text-emerald-400">Top score: 94</p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
