"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarClock,
  Copy,
  Download,
  Hash,
  Instagram,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  Youtube,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useRuntime } from "@/components/runtime-provider";
import { clips as demoClips } from "@/lib/mock-data";
import type { Clip } from "@/lib/types";
import { cn } from "@/lib/utils";

type EditableClip = Clip & {
  videoId?: string;
  durationSeconds?: number;
  captions?: Array<{
    text: string;
    startTime: number;
    endTime: number;
  }>;
};

export default function ClipEditorPage() {
  const { demo, canWorkspace } = useRuntime();
  const canEdit = canWorkspace("clips:update");
  const canGenerate = canWorkspace("generation:start");
  const canSchedule = canWorkspace("scheduler:create");
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [clip, setClip] = useState<EditableClip | null>(
    demo
      ? {
          ...(demoClips.find((item) => item.id === params.id) ?? demoClips[0]),
          videoId: "v-1",
          durationSeconds: 42,
          captions: [
            {
              text: "The idea is not the hard part. Building the system that gets it to people is.",
              startTime: 0,
              endTime: 8,
            },
          ],
        }
      : null,
  );
  const [playing, setPlaying] = useState(false);
  const [captionStyle, setCaptionStyle] = useState("Impact");
  const [captionText, setCaptionText] = useState(
    "The idea is not the hard part. Building the system that gets it to people is.",
  );
  const [editingCaptions, setEditingCaptions] = useState(false);
  const [title, setTitle] = useState(clip?.title ?? "");
  const [description, setDescription] = useState(
    clip?.description ??
      "Most people obsess over finding the perfect idea. The real advantage is building a system that consistently gets good ideas in front of the right people.",
  );
  const [hashtagsText, setHashtagsText] = useState(
    (clip?.hashtags ?? [
      "#creatoreconomy",
      "#buildinpublic",
      "#startups",
      "#growth",
    ]).join(", "),
  );
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    if (demo) return;
    let cancelled = false;
    fetch(`/api/clips/${params.id}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Unable to load clip.");
        if (!cancelled) {
          setClip(payload.clip);
          setTitle(payload.clip.title);
          setDescription(payload.clip.description ?? "");
          setHashtagsText((payload.clip.hashtags ?? []).join(", "));
          setCaptionText(
            payload.clip.captions
              ?.map((caption: { text: string }) => caption.text)
              .join("\n") ?? "",
          );
          setCaptionStyle(
            `${payload.clip.captionStyle?.charAt(0).toUpperCase()}${payload.clip.captionStyle?.slice(1)}` ||
              "Impact",
          );
        }
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(
            error instanceof Error ? error.message : "Unable to load clip.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [demo, params.id]);

  async function save() {
    if (!clip) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/clips/${clip.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          hashtags: parseHashtags(hashtagsText),
          captionStyle: captionStyle.toLowerCase(),
          captions: buildCaptionTrack(
            captionText,
            clip.captions ?? [],
            clip.durationSeconds ?? parseDuration(clip.duration),
          ),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Unable to save clip.");
      setClip((current) => (current ? { ...current, title, description } : current));
      toast.success("Clip changes saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save clip.");
    } finally {
      setSaving(false);
    }
  }

  async function regenerate() {
    if (!clip?.videoId) {
      toast.error("The source video is unavailable.");
      return;
    }
    const videoId = clip.videoId;
    setRegenerating(true);
    try {
      const response = await fetch("/api/clips/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          videoId,
          requestedCount: 1,
          preferences: {
            targetDuration: "30-60",
            captionStyle: captionStyle.toLowerCase(),
            contentFocus: "viral",
            faceTracking: true,
          },
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to regenerate this clip.");
      }
      router.push(
        `/clips/generate?video=${encodeURIComponent(videoId)}&job=${encodeURIComponent(payload.job.id)}`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to regenerate this clip.",
      );
      setRegenerating(false);
    }
  }

  function download() {
    if (clip?.videoUrl) {
      window.open(clip.videoUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (demo) {
      toast.success("Demo download started");
    } else {
      toast.error("This clip does not have a rendered video file.");
    }
  }

  async function togglePlayback() {
    const video = videoRef.current;
    if (!video) {
      setPlaying((value) => !value);
      return;
    }
    if (video.paused) {
      await video.play();
    } else {
      video.pause();
    }
  }

  async function toggleFullscreen() {
    if (!previewRef.current?.requestFullscreen) {
      toast.error("Fullscreen is not available in this browser.");
      return;
    }
    await previewRef.current.requestFullscreen();
  }

  if (!clip) {
    return (
      <Card className="mx-auto max-w-xl p-10 text-center">
        <Sparkles className="mx-auto size-8 animate-pulse text-violet-400" />
        <p className="mt-4 text-sm font-semibold">Loading clip editor</p>
      </Card>
    );
  }

  return (
    <div className="-mx-4 -my-6 min-h-[calc(100vh-4rem)] sm:-mx-6 lg:-mx-8 lg:-my-8">
      <header className="flex min-h-16 flex-col gap-3 border-b border-white/[0.07] bg-[#0b0b11] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="icon">
            <Link href={canGenerate ? "/clips/generate" : "/videos"}>
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <div className="h-7 w-px bg-white/[0.08]" />
          <div>
            <div className="flex items-center gap-2">
              <p className="max-w-[230px] truncate text-xs font-semibold sm:max-w-md">
                {clip.title}
              </p>
              <Badge variant="purple">
                <Zap className="size-2.5 fill-violet-300" />
                {clip.viralScore}
              </Badge>
            </div>
            <p className="mt-1 text-[9px] text-slate-600">
              {saving
                ? "Saving changes..."
                : canEdit
                  ? "Ready to edit"
                  : "Read-only access"}{" "}
              · {clip.duration}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={download}
          >
            <Download className="size-3.5" />
            <span className="hidden sm:inline">Download</span>
          </Button>
          {canSchedule && (
            <Button asChild size="sm">
              <Link href={`/scheduler?clip=${clip.id}`}>
                <CalendarClock className="size-3.5" />
                Schedule
              </Link>
            </Button>
          )}
        </div>
      </header>

      <div className="grid min-h-[calc(100vh-8rem)] xl:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col bg-[#08080d]">
          <div className="editor-grid relative flex min-h-[590px] flex-1 items-center justify-center overflow-hidden p-5">
            <div
              ref={previewRef}
              className={cn(
                "relative aspect-[9/16] h-[540px] max-h-[72vh] overflow-hidden rounded-[22px] bg-gradient-to-br shadow-[0_30px_100px_rgba(0,0,0,.55)]",
                clip.accent,
              )}
            >
              {clip.videoUrl && (
                <video
                  ref={videoRef}
                  src={clip.videoUrl}
                  className="absolute inset-0 size-full object-cover"
                  muted
                  playsInline
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  onEnded={() => setPlaying(false)}
                />
              )}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_35%_22%,rgba(255,255,255,.28),transparent_24%),linear-gradient(to_bottom,transparent_42%,rgba(0,0,0,.48))]" />
              <div className="absolute left-1/2 top-[22%] h-[42%] w-[72%] -translate-x-1/2 rounded-[45%_45%_34%_34%] bg-black/25 blur-sm" />
              <div className="absolute left-1/2 top-[20%] h-28 w-28 -translate-x-1/2 rounded-full bg-white/20 shadow-[0_45px_0_25px_rgba(255,255,255,.13)]" />
              <div className="absolute inset-x-5 bottom-[20%] text-center">
                <span
                  className={cn(
                    "box-decoration-clone px-2 py-1.5 text-xl font-black uppercase leading-[1.65] tracking-[-0.02em]",
                    captionStyle === "Impact" &&
                      "bg-black/80 text-white shadow-[4px_4px_0_rgba(124,58,237,.8)]",
                    captionStyle === "Minimal" &&
                      "rounded bg-black/50 text-white backdrop-blur",
                    captionStyle === "Karaoke" &&
                      "text-white [text-shadow:0_2px_8px_rgba(0,0,0,.9)]",
                  )}
                >
                  {captionText.split("\n")[0]?.trim() || "Add your captions"}
                </span>
              </div>
              <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/35 px-2.5 py-1.5 backdrop-blur">
                <div className="grid size-5 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-sky-400 text-[7px] font-bold">
                  JM
                </div>
                <span className="text-[8px] font-semibold">@jordancreates</span>
              </div>
              <button
                onClick={() => void togglePlayback()}
                aria-label={playing ? "Pause clip preview" : "Play clip preview"}
                className="absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-white/20 bg-black/35 text-white opacity-0 backdrop-blur transition hover:scale-105 group-hover:opacity-100"
              >
                {playing ? (
                  <Pause className="size-5 fill-white" />
                ) : (
                  <Play className="ml-1 size-5 fill-white" />
                )}
              </button>
              <div className="absolute inset-x-4 bottom-4 flex items-center gap-2">
                <button
                  onClick={() => void togglePlayback()}
                  aria-label={playing ? "Pause clip preview" : "Play clip preview"}
                  className="cursor-pointer"
                >
                  {playing ? (
                    <Pause className="size-3.5 fill-white" />
                  ) : (
                    <Play className="size-3.5 fill-white" />
                  )}
                </button>
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                  <div className="h-full w-[38%] rounded-full bg-white" />
                </div>
                <span className="text-[8px]">0:16 / 0:42</span>
                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  aria-label="Open fullscreen preview"
                  className="cursor-pointer"
                >
                  <Maximize2 className="size-3" />
                </button>
              </div>
            </div>

            <div className="absolute right-5 top-5 hidden rounded-xl border border-white/[0.07] bg-[#111119]/90 p-2 lg:block">
              <p className="text-[8px] text-slate-600">Preview</p>
              <p className="mt-1 text-[9px] font-semibold">1080 × 1920</p>
            </div>
          </div>

          <div className="border-t border-white/[0.07] bg-[#0c0c12] p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[9px] text-slate-600">Timeline</span>
              </div>
              <div className="flex items-center gap-2 text-[8px] text-slate-700">
                <span>0:00</span>
                <span>0:42</span>
              </div>
            </div>
            <div className="relative h-20 overflow-hidden rounded-xl border border-white/[0.07] bg-[#08080d]">
              <div className="absolute inset-x-3 top-3 flex h-9 gap-0.5 overflow-hidden rounded-md">
                {Array.from({ length: 24 }).map((_, index) => (
                  <div
                    key={index}
                    className={cn(
                      "min-w-5 flex-1 bg-gradient-to-br",
                      clip.accent,
                      index % 3 === 0 ? "opacity-90" : "opacity-60",
                    )}
                  />
                ))}
              </div>
              <div className="absolute inset-x-3 bottom-2 flex h-4 items-center gap-px">
                {Array.from({ length: 48 }).map((_, index) => (
                  <span
                    key={index}
                    className="flex-1 rounded-full bg-violet-400/45"
                    style={{ height: `${20 + ((index * 17) % 80)}%` }}
                  />
                ))}
              </div>
              <div className="absolute bottom-0 left-[38%] top-0 w-px bg-white shadow-[0_0_8px_white]">
                <span className="absolute -left-1 top-0 size-2 rotate-45 bg-white" />
              </div>
            </div>
            <div className="mt-3 overflow-x-auto">
              <div className="flex min-w-max gap-1">
                {captionText.split(/\s+/).filter(Boolean).map((word, index) => (
                  <span
                    key={`${word}-${index}`}
                    className={cn(
                      "rounded px-1.5 py-1 text-[8px]",
                      index >= 5 && index <= 8
                        ? "bg-violet-500/20 text-violet-200"
                        : "bg-white/[0.035] text-slate-600",
                    )}
                  >
                    {word}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <aside className="border-t border-white/[0.07] bg-[#0d0d14] xl:border-l xl:border-t-0">
          <div className="border-b border-white/[0.07] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Clip intelligence</h2>
              <Sparkles className="size-4 text-violet-400" />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                ["Viral", clip.viralScore, "text-violet-300"],
                ["Hook", clip.hookScore, "text-sky-300"],
                ["Retention", clip.retentionScore, "text-emerald-300"],
              ].map(([label, value, color]) => (
                <div
                  key={label as string}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5"
                >
                  <p className="text-[8px] text-slate-700">{label as string}</p>
                  <p className={cn("mt-1.5 text-lg font-semibold", color as string)}>
                    {value as number}
                  </p>
                  <Progress value={value as number} className="mt-2 h-1" />
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-xl bg-emerald-400/[0.05] p-3 text-[9px] leading-4 text-emerald-200/70">
              Strong opening and clear contrarian insight. The payoff lands within
              the first 8 seconds.
            </div>
          </div>

          <div className="border-b border-white/[0.07] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold">Caption style</h2>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setEditingCaptions((current) => !current)}
                className="cursor-pointer text-[9px] font-semibold text-violet-400 disabled:cursor-not-allowed disabled:text-slate-700"
              >
                {editingCaptions ? "Hide editor" : "Edit captions"}
              </button>
            </div>
            {editingCaptions && (
              <label className="mt-3 block">
                <span className="mb-2 block text-[8px] text-slate-600">
                  One timed caption segment per line
                </span>
                <textarea
                  value={captionText}
                  readOnly={!canEdit}
                  onChange={(event) => setCaptionText(event.target.value)}
                  rows={5}
                  className="w-full resize-y rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 text-[10px] leading-5 text-slate-300 outline-none transition focus:border-violet-400/40"
                />
              </label>
            )}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {["Impact", "Minimal", "Karaoke"].map((style) => (
                <button
                  key={style}
                  disabled={!canEdit}
                  onClick={() => setCaptionStyle(style)}
                  className={cn(
                    "cursor-pointer rounded-xl border p-2 text-center transition",
                    captionStyle === style
                      ? "border-violet-400/35 bg-violet-500/10"
                      : "border-white/[0.07] bg-white/[0.02] hover:border-white/15",
                  )}
                >
                  <div
                    className={cn(
                      "mx-auto grid h-12 place-items-center rounded-lg bg-slate-800 text-[7px] font-black",
                      style === "Impact" && "text-amber-300",
                      style === "Minimal" && "font-medium text-white",
                      style === "Karaoke" && "text-sky-300",
                    )}
                  >
                    WORDS
                  </div>
                  <p className="mt-2 text-[8px] text-slate-500">{style}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 p-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-[9px] font-medium text-slate-500">
                  Suggested title
                </label>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(title);
                    toast.success("Title copied");
                  }}
                  aria-label="Copy suggested title"
                  className="cursor-pointer text-slate-700 hover:text-slate-400"
                >
                  <Copy className="size-3" />
                </button>
              </div>
              <Input
                value={title}
                readOnly={!canEdit}
                onChange={(event) => setTitle(event.target.value)}
                className="text-xs"
              />
            </div>

            <div>
              <label className="mb-2 block text-[9px] font-medium text-slate-500">
                Suggested description
              </label>
              <textarea
                value={description}
                readOnly={!canEdit}
                onChange={(event) => setDescription(event.target.value)}
                rows={4}
                className="w-full resize-none rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 text-[10px] leading-5 text-slate-300 outline-none transition focus:border-violet-400/40"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center gap-1.5 text-[9px] font-medium text-slate-500">
                <Hash className="size-3" />
                Hashtags
              </div>
              <Input
                value={hashtagsText}
                readOnly={!canEdit}
                onChange={(event) => setHashtagsText(event.target.value)}
                placeholder="#creator, #growth"
                aria-label="Clip hashtags"
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {canGenerate && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={regenerating}
                  onClick={() => void regenerate()}
                >
                  <RotateCcw className="size-3.5" />
                  {regenerating ? "Queuing..." : "Regenerate"}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={download}
              >
                <Download className="size-3.5" />
                Download
              </Button>
              {canSchedule && (
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/scheduler?clip=${clip.id}`}>
                    <CalendarClock className="size-3.5" />
                    Schedule post
                  </Link>
                </Button>
              )}
              {canEdit && (
                <Button
                  size="sm"
                  onClick={save}
                  disabled={saving}
                >
                  <Save className="size-3.5" />
                  Save changes
                </Button>
              )}
            </div>

            <div className="flex items-center justify-center gap-3 pt-1 text-slate-700">
              <Instagram className="size-3.5" />
              <Youtube className="size-3.5" />
              <span className="text-xs font-black">♪</span>
              <span className="text-[8px]">
                Publishing is configured from the scheduler
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function buildCaptionTrack(
  value: string,
  existing: NonNullable<EditableClip["captions"]>,
  duration: number,
) {
  const lines = value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const segmentDuration = Math.max(0.1, duration / Math.max(lines.length, 1));
  return lines.map((text, index) => ({
    text,
    startTime: existing[index]?.startTime ?? index * segmentDuration,
    endTime:
      existing[index]?.endTime ??
      Math.min(duration, (index + 1) * segmentDuration),
  }));
}

function parseDuration(value: string) {
  const parts = value.split(":").map(Number);
  if (parts.some(Number.isNaN)) return 60;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

function parseHashtags(value: string) {
  return value
    .split(/[\s,]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
    .filter((tag, index, tags) => tags.indexOf(tag) === index)
    .slice(0, 30);
}
