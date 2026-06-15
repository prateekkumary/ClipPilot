"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Captions,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  Film,
  Play,
  Scissors,
  Settings2,
  Sparkles,
  WandSparkles,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/dashboard/page-header";
import { VideoThumbnail } from "@/components/dashboard/video-thumbnail";
import { useRuntime } from "@/components/runtime-provider";
import {
  clips as demoClips,
  videos as demoVideos,
} from "@/lib/mock-data";
import type { GenerationPreferences } from "@/lib/generation-preferences";
import type { Clip, Video } from "@/lib/types";
import { cn } from "@/lib/utils";

const processingStages = [
  { label: "Fetching video metadata", icon: Film, detail: "Reading channel and video data" },
  { label: "Extracting transcript", icon: FileText, detail: "Building a timestamped transcript" },
  { label: "Detecting hooks", icon: Zap, detail: "Finding high-impact openings" },
  { label: "Scoring viral moments", icon: Sparkles, detail: "Ranking moments by potential" },
  { label: "Cutting clips", icon: Scissors, detail: "Creating precise social cuts" },
  { label: "Adding captions", icon: Captions, detail: "Styling dynamic word captions" },
  { label: "Rendering final clips", icon: WandSparkles, detail: "Exporting platform-ready video" },
];

type WorkflowState = "setup" | "processing" | "complete";

export default function GenerateClipsPage() {
  const { demo } = useRuntime();
  const params = useSearchParams();
  const initialJobId = params.get("job");
  const [videos, setVideos] = useState<Video[]>(demo ? demoVideos : []);
  const initialVideo = params.get("video") ?? (demo ? demoVideos[0].id : "");
  const [selectedId, setSelectedId] = useState(initialVideo);
  const [state, setState] = useState<WorkflowState>(
    initialJobId ? "processing" : "setup",
  );
  const [progress, setProgress] = useState(0);
  const [clipCount, setClipCount] = useState(initialJobId ? 1 : 6);
  const [targetDuration, setTargetDuration] =
    useState<GenerationPreferences["targetDuration"]>("30-60");
  const [captionStyle, setCaptionStyle] =
    useState<GenerationPreferences["captionStyle"]>("impact");
  const [contentFocus, setContentFocus] =
    useState<GenerationPreferences["contentFocus"]>("viral");
  const [faceTracking, setFaceTracking] = useState(true);
  const [jobId, setJobId] = useState<string | null>(initialJobId);
  const [resultClips, setResultClips] = useState<Clip[]>(
    demo ? demoClips : [],
  );
  const selectedVideo = useMemo(
    () => videos.find((video) => video.id === selectedId) ?? videos[0],
    [selectedId, videos],
  );

  useEffect(() => {
    if (demo) return;
    let cancelled = false;
    fetch("/api/youtube/videos", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Unable to load videos.");
        if (!cancelled) {
          const items = (payload.videos ?? []) as Video[];
          setVideos(items);
          setSelectedId((current) => current || items[0]?.id || "");
        }
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(
            error instanceof Error ? error.message : "Unable to load videos.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [demo]);

  useEffect(() => {
    if (!jobId || state !== "processing") return;
    let cancelled = false;
    const poll = async () => {
      try {
        const response = await fetch(`/api/clips/status/${jobId}`, {
          cache: "no-store",
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Unable to read generation status.");
        }
        if (cancelled) return;
        setProgress(payload.job.progress ?? 0);
        if (payload.job.status === "failed" || payload.job.stage === "failed") {
          setState("setup");
          setJobId(null);
          toast.error(payload.job.error ?? "Clip generation failed.");
          return;
        }
        if (
          payload.job.status === "completed" ||
          payload.job.stage === "complete"
        ) {
          const clipIds = (payload.job.clipIds ?? []) as string[];
          const generated = await Promise.all(
            clipIds.map(async (id) => {
              const clipResponse = await fetch(`/api/clips/${id}`, {
                cache: "no-store",
              });
              const clipPayload = await clipResponse.json();
              if (!clipResponse.ok) {
                throw new Error(clipPayload.error ?? "Unable to load a clip.");
              }
              return clipPayload.clip as Clip;
            }),
          );
          if (!cancelled) {
            setResultClips(generated);
            setProgress(100);
            setState("complete");
            setJobId(null);
            toast.success(`${generated.length} clips are ready to review`);
          }
        }
      } catch (error) {
        if (!cancelled) {
          setState("setup");
          setJobId(null);
          toast.error(
            error instanceof Error
              ? error.message
              : "Unable to monitor clip generation.",
          );
        }
      }
    };
    void poll();
    const timer = window.setInterval(poll, 1500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [jobId, state]);

  async function start() {
    if (!selectedVideo) return;
    setProgress(0);
    try {
      const response = await fetch("/api/clips/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          videoId: selectedVideo.id,
          requestedCount: clipCount,
          preferences: {
            targetDuration,
            captionStyle,
            contentFocus,
            faceTracking,
          },
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to start clip generation.");
      }
      setJobId(payload.job.id);
      setState("processing");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to start clip generation.",
      );
    }
  }

  const currentStage = Math.min(
    processingStages.length - 1,
    Math.floor((progress / 100) * processingStages.length),
  );

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="AI clip studio"
        title={
          state === "setup"
            ? "Create clips from any video"
            : state === "processing"
              ? "Finding your best moments"
              : "Your clips are ready"
        }
        description={
          state === "setup"
            ? "Choose a source video and tell ClipFlow how you want your clips prepared."
            : state === "processing"
              ? "Our pipeline is analyzing the full video, scoring moments, and rendering your clips."
              : `ClipFlow found ${clipCount} strong moments. Review, refine, and publish your favorites.`
        }
      />

      {!selectedVideo && (
        <Card className="p-10 text-center">
          <Film className="mx-auto size-8 text-slate-600" />
          <h2 className="mt-4 text-sm font-semibold">No source video available</h2>
          <p className="mx-auto mt-2 max-w-md text-[10px] leading-5 text-slate-600">
            Connect and sync a YouTube channel before starting a generation job.
          </p>
          <Button asChild size="sm" className="mt-5">
            <Link href="/connections/youtube">Connect YouTube</Link>
          </Button>
        </Card>
      )}

      {selectedVideo && state === "setup" && (
        <div className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]">
          <div className="space-y-5">
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-xl bg-violet-500/10 text-xs font-bold text-violet-300">
                  1
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Select a source video</h2>
                  <p className="mt-1 text-[10px] text-slate-600">
                    Choose from your connected YouTube library
                  </p>
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {videos.slice(0, 4).map((video) => (
                  <button
                    key={video.id}
                    onClick={() => setSelectedId(video.id)}
                    className={cn(
                      "group cursor-pointer rounded-2xl border p-2 text-left transition",
                      selectedId === video.id
                        ? "border-violet-400/40 bg-violet-500/[0.07] shadow-[0_0_30px_rgba(124,58,237,.08)]"
                        : "border-white/[0.07] bg-white/[0.02] hover:border-white/15",
                    )}
                  >
                    <div className="relative">
                      <VideoThumbnail
                        accent={video.accent}
                        duration={video.duration}
                        className="aspect-video w-full"
                      />
                      {selectedId === video.id && (
                        <span className="absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-violet-500 text-white shadow-lg">
                          <Check className="size-3.5" />
                        </span>
                      )}
                    </div>
                    <p className="mt-3 truncate px-1 text-[11px] font-medium text-slate-300">
                      {video.title}
                    </p>
                    <p className="mb-1 mt-1 px-1 text-[9px] text-slate-700">
                      {video.uploadedAt} · {video.views} views
                    </p>
                  </button>
                ))}
              </div>
              <Link
                href="/videos"
                className="mt-4 flex items-center justify-center gap-1.5 text-[10px] font-semibold text-violet-400"
              >
                View full video library <ArrowRight className="size-3" />
              </Link>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-xl bg-sky-500/10 text-xs font-bold text-sky-300">
                  2
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Set your clip preferences</h2>
                  <p className="mt-1 text-[10px] text-slate-600">
                    ClipFlow will optimize around these goals
                  </p>
                </div>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <SettingSelect
                  label="Number of clips"
                  value={String(clipCount)}
                  onChange={(value) => setClipCount(Number(value))}
                  options={[
                    ["4", "4 best moments"],
                    ["6", "6 best moments"],
                    ["8", "8 best moments"],
                    ["10", "10 best moments"],
                  ]}
                />
                <SettingSelect
                  label="Target duration"
                  value={targetDuration}
                  onChange={(value) =>
                    setTargetDuration(
                      value as GenerationPreferences["targetDuration"],
                    )
                  }
                  options={[
                    ["30-60", "30–60 seconds"],
                    ["15-30", "15–30 seconds"],
                    ["45-90", "45–90 seconds"],
                  ]}
                />
                <SettingSelect
                  label="Caption style"
                  value={captionStyle}
                  onChange={(value) =>
                    setCaptionStyle(
                      value as GenerationPreferences["captionStyle"],
                    )
                  }
                  options={[
                    ["impact", "High impact"],
                    ["minimal", "Minimal"],
                    ["karaoke", "Karaoke"],
                  ]}
                />
                <SettingSelect
                  label="Content focus"
                  value={contentFocus}
                  onChange={(value) =>
                    setContentFocus(
                      value as GenerationPreferences["contentFocus"],
                    )
                  }
                  options={[
                    ["viral", "Viral potential"],
                    ["educational", "Educational value"],
                    ["storytelling", "Storytelling"],
                  ]}
                />
              </div>
              <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={faceTracking}
                    onChange={(event) => setFaceTracking(event.target.checked)}
                    className="mt-0.5 accent-violet-500"
                  />
                  <span>
                    <span className="block text-[11px] font-medium text-slate-300">
                      Smart face tracking
                    </span>
                    <span className="mt-1 block text-[9px] leading-4 text-slate-600">
                      Automatically keep the active speaker centered in the 9:16 frame.
                    </span>
                  </span>
                </label>
              </div>
            </Card>
          </div>

          <div className="space-y-5">
            <Card className="sticky top-24 overflow-hidden">
              <div className="border-b border-white/[0.07] p-5">
                <div className="flex items-center gap-2">
                  <Settings2 className="size-4 text-violet-400" />
                  <h2 className="text-sm font-semibold">Generation summary</h2>
                </div>
              </div>
              <div className="p-5">
                <VideoThumbnail
                  accent={selectedVideo.accent}
                  duration={selectedVideo.duration}
                  className="aspect-video w-full"
                />
                <h3 className="mt-4 text-sm font-semibold leading-5">
                  {selectedVideo.title}
                </h3>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {[
                    ["Output", `${clipCount} clips`],
                    ["Format", "9:16 HD"],
                    [
                      "Duration",
                      targetDuration === "15-30"
                        ? "15–30 sec"
                        : targetDuration === "45-90"
                          ? "45–90 sec"
                          : "30–60 sec",
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5 text-center"
                    >
                      <p className="text-[8px] text-slate-700">{label}</p>
                      <p className="mt-1 text-[10px] font-semibold text-slate-300">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="my-5 space-y-3 border-y border-white/[0.06] py-5">
                  {[
                    "Transcript and context analysis",
                    "Viral, hook, and retention scoring",
                    "Auto reframing and dynamic captions",
                    "Platform-ready 1080p exports",
                  ].map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-2 text-[10px] text-slate-500"
                    >
                      <CheckCircle2 className="size-3.5 text-emerald-400" />
                      {item}
                    </div>
                  ))}
                </div>
                <Button className="w-full" size="lg" onClick={start}>
                  <Sparkles className="size-4" />
                  Generate {clipCount} clips
                </Button>
                <p className="mt-3 text-center text-[9px] text-slate-700">
                  Plan limits are checked before the job is queued.
                </p>
              </div>
            </Card>
          </div>
        </div>
      )}

      {selectedVideo && state === "processing" && (
        <Card className="mx-auto max-w-4xl overflow-hidden">
          <div className="grid lg:grid-cols-[.8fr_1.2fr]">
            <div className="relative min-h-[360px] overflow-hidden border-b border-white/[0.07] bg-[#0b0b11] p-7 lg:border-b-0 lg:border-r">
              <div className="page-grid absolute inset-0 opacity-60" />
              <div className="relative flex h-full flex-col items-center justify-center">
                <div className="relative grid size-44 place-items-center">
                  <div className="absolute inset-0 rounded-full border border-violet-400/10" />
                  <div className="absolute inset-5 animate-[spin_8s_linear_infinite] rounded-full border border-dashed border-violet-400/25" />
                  <div
                    className="absolute inset-9 rounded-full"
                    style={{
                      background: `conic-gradient(#8b5cf6 0deg, #38bdf8 ${progress * 3.6}deg, rgba(255,255,255,.05) ${progress * 3.6}deg)`,
                    }}
                  />
                  <div className="relative grid size-[92px] place-items-center rounded-full bg-[#101018] shadow-2xl">
                    <div className="text-center">
                      <Sparkles className="mx-auto size-5 text-violet-300" />
                      <p className="mt-2 text-xl font-semibold">{progress}%</p>
                    </div>
                  </div>
                </div>
                <p className="mt-7 text-sm font-semibold">
                  {processingStages[currentStage].label}
                </p>
                <p className="mt-2 text-center text-[10px] text-slate-600">
                  Keep this tab open. Your clips will appear here when ready.
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-7">
              <div className="flex items-start gap-3 border-b border-white/[0.07] pb-5">
                <VideoThumbnail
                  accent={selectedVideo.accent}
                  className="aspect-video w-24 shrink-0"
                  showPlay={false}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{selectedVideo.title}</p>
                  <p className="mt-1 text-[9px] text-slate-600">
                    {selectedVideo.duration} · {clipCount} clips requested
                  </p>
                  <Badge variant="purple" className="mt-2">
                    <span className="size-1.5 animate-pulse rounded-full bg-violet-300" />
                    AI working
                  </Badge>
                </div>
              </div>

              <div className="mt-5 space-y-1">
                {processingStages.map((stage, index) => {
                  const complete = index < currentStage || progress === 100;
                  const active = index === currentStage && progress < 100;
                  return (
                    <div
                      key={stage.label}
                      className={cn(
                        "flex items-center gap-3 rounded-xl p-3 transition",
                        active && "bg-violet-500/[0.07]",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-xl",
                          complete && "bg-emerald-400/10 text-emerald-300",
                          active && "bg-violet-500/15 text-violet-300",
                          !complete && !active && "bg-white/[0.03] text-slate-700",
                        )}
                      >
                        {complete ? (
                          <Check className="size-4" />
                        ) : (
                          <stage.icon className="size-3.5" />
                        )}
                      </span>
                      <div className="flex-1">
                        <p
                          className={cn(
                            "text-[11px] font-medium",
                            complete
                              ? "text-slate-400"
                              : active
                                ? "text-white"
                                : "text-slate-700",
                          )}
                        >
                          {stage.label}
                        </p>
                        {active && (
                          <p className="mt-1 text-[9px] text-slate-600">
                            {stage.detail}
                          </p>
                        )}
                      </div>
                      {complete && (
                        <span className="text-[8px] text-emerald-500">Done</span>
                      )}
                      {active && (
                        <span className="size-3 animate-spin rounded-full border border-violet-300 border-t-transparent" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      )}

      {selectedVideo && state === "complete" && (
        <div>
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.045] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-emerald-400/12 text-emerald-300">
                <CheckCircle2 className="size-5" />
              </span>
              <div>
                <p className="text-sm font-semibold">Generation complete</p>
                <p className="mt-1 text-[10px] text-slate-500">
                  {resultClips.length} clips rendered · Highest viral score:{" "}
                  {Math.max(...resultClips.map((clip) => clip.viralScore), 0)}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setState("setup")}
            >
              <ArrowLeft className="size-3.5" />
              New generation
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {resultClips
              .slice(0, Math.min(clipCount, resultClips.length))
              .map((clip, index) => (
              <Card
                key={clip.id}
                className="group overflow-hidden transition hover:-translate-y-0.5 hover:border-white/15"
              >
                <div className="relative m-2 mb-0 overflow-hidden rounded-xl">
                  <VideoThumbnail
                    accent={clip.accent}
                    className="aspect-[9/12] w-full"
                    showPlay={false}
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/10 transition group-hover:bg-black/25">
                    <span className="grid size-12 place-items-center rounded-full border border-white/20 bg-black/35 opacity-0 backdrop-blur transition group-hover:opacity-100">
                      <Play className="ml-0.5 size-4 fill-white text-white" />
                    </span>
                  </div>
                  <div className="absolute inset-x-5 bottom-9 text-center">
                    <span className="box-decoration-clone bg-black/75 px-2 py-1 text-sm font-black uppercase leading-7 text-white shadow-lg">
                      {index % 2 === 0
                        ? "THE IDEA IS NOT THE HARD PART"
                        : "STOP CHASING MORE FOLLOWERS"}
                    </span>
                  </div>
                  <Badge className="absolute left-3 top-3 border-black/10 bg-black/45 text-white backdrop-blur">
                    {clip.duration}
                  </Badge>
                  <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-violet-500 px-2 py-1 text-[9px] font-bold text-white">
                    <Zap className="size-2.5 fill-white" />
                    {clip.viralScore}
                  </div>
                </div>
                <div className="p-4">
                  <h2 className="truncate text-xs font-semibold">{clip.title}</h2>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {[
                      ["Hook", clip.hookScore],
                      ["Retention", clip.retentionScore],
                      ["Viral", clip.viralScore],
                    ].map(([label, value]) => (
                      <div key={label as string}>
                        <div className="flex items-center justify-between text-[8px]">
                          <span className="text-slate-700">{label as string}</span>
                          <span className="text-slate-400">{value as number}</span>
                        </div>
                        <Progress value={value as number} className="mt-1 h-1" />
                      </div>
                    ))}
                  </div>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="mt-4 w-full"
                  >
                    <Link href={`/clips/${clip.id}`}>
                      Review & edit
                      <ArrowRight className="size-3" />
                    </Link>
                  </Button>
                </div>
              </Card>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SettingSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[][];
  onChange?: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-[10px] font-medium text-slate-500">
        {label}
      </span>
      <span className="relative block">
        <select
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
          className="h-11 w-full appearance-none rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 text-xs text-slate-300 outline-none transition focus:border-violet-400/40"
        >
          {options.map(([optionValue, optionLabel]) => (
            <option key={optionValue} value={optionValue}>
              {optionLabel}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-600" />
      </span>
    </label>
  );
}
