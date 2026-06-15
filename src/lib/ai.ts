import "server-only";

import { z } from "zod";
import { ApiError } from "@/lib/api";
import { env, isDemoMode } from "@/lib/env";
import {
  defaultGenerationPreferences,
  targetDurationRanges,
  type GenerationPreferences,
} from "@/lib/generation-preferences";

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface HighlightCandidate {
  startTime: number;
  endTime: number;
  title: string;
  description: string;
  viralScore: number;
  hookScore: number;
  retentionScore: number;
  rationale: string;
}

const transcriptSchema = z.object({
  segments: z.array(
    z
      .object({
        start: z.number().nonnegative(),
        end: z.number().positive(),
        text: z.string().min(1),
      })
      .refine(
        (segment) => segment.end > segment.start,
        "Transcript segment end must be after its start.",
      ),
  ).min(1),
});

const highlightsSchema = z.object({
  highlights: z.array(
    z.object({
      startTime: z.number().nonnegative(),
      endTime: z.number().positive(),
      title: z.string().min(1).max(120),
      description: z.string().min(1).max(500),
      viralScore: z.number().int().min(0).max(100),
      hookScore: z.number().int().min(0).max(100),
      retentionScore: z.number().int().min(0).max(100),
      rationale: z.string().min(1).max(500),
    }),
  ),
});

export async function extractTranscript(
  sourceUrl: string,
): Promise<TranscriptSegment[]> {
  if (isDemoMode) {
    return [
      {
        start: 42,
        end: 84,
        text: `Mock transcript segment for ${sourceUrl}: the idea is not the hard part.`,
      },
    ];
  }

  const payload = await callMediaWorker("/v1/transcript", { sourceUrl });
  return transcriptSchema.parse(payload).segments;
}

export async function transcribeWithWhisper(
  sourceUrl: string,
): Promise<TranscriptSegment[]> {
  return extractTranscript(sourceUrl);
}

export async function detectHighlights(
  transcript: TranscriptSegment[],
  requestedCount: number,
  preferences: GenerationPreferences = defaultGenerationPreferences,
): Promise<HighlightCandidate[]> {
  const duration = targetDurationRanges[preferences.targetDuration];
  if (isDemoMode) {
    return Array.from({ length: requestedCount }, (_, index) => ({
      startTime: 42 + index * 90,
      endTime:
        42 +
        index * 90 +
        Math.min(duration.max, Math.max(duration.min, 42)),
      title:
        index === 0
          ? "The idea is not the hard part"
          : `Strong moment ${index + 1}`,
      description: transcript[0]?.text ?? "A high-potential moment.",
      viralScore: 94 - index * 2,
      hookScore: 97 - index * 2,
      retentionScore: 91 - index,
      rationale: "Clear hook, standalone context, and a concise payoff.",
    }));
  }

  if (!env.OPENAI_API_KEY) {
    throw new ApiError(
      503,
      "OpenAI integration is not configured.",
      "INTEGRATION_NOT_CONFIGURED",
    );
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: env.OPENAI_HIGHLIGHT_MODEL,
      store: false,
      input: [
        {
          role: "system",
          content:
            "You are a short-form video editor. Select distinct, self-contained moments using only the supplied transcript. Every timestamp must be inside the transcript, every clip must open strongly and deliver a clear payoff, and no dialogue may be invented.",
        },
        {
          role: "user",
          content: [
            `Return exactly ${requestedCount} highlights.`,
            `Each highlight must be ${duration.min}-${duration.max} seconds long.`,
            `Optimize primarily for ${focusDescription(preferences.contentFocus)}.`,
            `Timestamped transcript: ${JSON.stringify(transcript)}`,
          ].join("\n"),
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "clip_highlights",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["highlights"],
            properties: {
              highlights: {
                type: "array",
                minItems: requestedCount,
                maxItems: requestedCount,
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: [
                    "startTime",
                    "endTime",
                    "title",
                    "description",
                    "viralScore",
                    "hookScore",
                    "retentionScore",
                    "rationale",
                  ],
                  properties: {
                    startTime: { type: "number", minimum: 0 },
                    endTime: { type: "number", minimum: 0 },
                    title: { type: "string" },
                    description: { type: "string" },
                    viralScore: { type: "integer", minimum: 0, maximum: 100 },
                    hookScore: { type: "integer", minimum: 0, maximum: 100 },
                    retentionScore: {
                      type: "integer",
                      minimum: 0,
                      maximum: 100,
                    },
                    rationale: { type: "string" },
                  },
                },
              },
            },
          },
        },
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(120_000),
  });
  const payload = (await response.json()) as {
    output?: Array<{
      content?: Array<{ type?: string; text?: string }>;
    }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new ApiError(
      502,
      payload.error?.message ?? "Highlight detection failed.",
      "OPENAI_API_ERROR",
    );
  }
  const outputText = payload.output
    ?.flatMap((item) => item.content ?? [])
    .find((item) => item.type === "output_text")?.text;
  if (!outputText) {
    throw new ApiError(
      502,
      "Highlight detection returned no structured output.",
      "OPENAI_EMPTY_RESPONSE",
    );
  }
  let structuredOutput: unknown;
  try {
    structuredOutput = JSON.parse(outputText);
  } catch {
    throw new ApiError(
      502,
      "Highlight detection returned invalid structured output.",
      "OPENAI_INVALID_RESPONSE",
    );
  }
  const parsed = highlightsSchema.safeParse(structuredOutput);
  if (!parsed.success) {
    throw new ApiError(
      502,
      "Highlight detection returned an unexpected response shape.",
      "OPENAI_INVALID_RESPONSE",
    );
  }
  const transcriptStart = Math.min(...transcript.map((segment) => segment.start));
  const transcriptEnd = Math.max(...transcript.map((segment) => segment.end));
  const validHighlights = parsed.data.highlights.filter((highlight) => {
    const clipDuration = highlight.endTime - highlight.startTime;
    return (
      highlight.startTime >= transcriptStart &&
      highlight.endTime <= transcriptEnd &&
      clipDuration >= duration.min &&
      clipDuration <= duration.max
    );
  });
  if (validHighlights.length !== requestedCount) {
    throw new ApiError(
      502,
      "Highlight detection returned timestamps outside the requested duration or transcript.",
      "OPENAI_INVALID_HIGHLIGHTS",
    );
  }
  return validHighlights;
}

export async function generateSocialMetadata(highlight: HighlightCandidate) {
  return {
    title: highlight.title,
    description: highlight.description,
    hashtags: ["#creatoreconomy", "#buildinpublic", "#growth"],
  };
}

async function callMediaWorker(path: string, body: unknown) {
  if (!env.MEDIA_WORKER_URL || !env.MEDIA_WORKER_SECRET) {
    throw new ApiError(
      503,
      "Media worker is not configured.",
      "MEDIA_WORKER_NOT_CONFIGURED",
    );
  }
  const response = await fetch(new URL(path, env.MEDIA_WORKER_URL), {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.MEDIA_WORKER_SECRET}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(240_000),
  });
  const payload = (await response.json()) as {
    error?: string;
    [key: string]: unknown;
  };
  if (!response.ok) {
    throw new ApiError(
      502,
      payload.error ?? "Media worker request failed.",
      "MEDIA_WORKER_ERROR",
    );
  }
  return payload;
}

function focusDescription(
  focus: GenerationPreferences["contentFocus"],
) {
  if (focus === "educational") {
    return "clear, useful teaching moments with an actionable takeaway";
  }
  if (focus === "storytelling") {
    return "complete story beats with tension, progression, and payoff";
  }
  return "viral potential, immediate hooks, emotional contrast, and shareability";
}
