import { z } from "zod";

export const generationPreferencesSchema = z.object({
  targetDuration: z.enum(["15-30", "30-60", "45-90"]),
  captionStyle: z.enum(["impact", "minimal", "karaoke"]),
  contentFocus: z.enum(["viral", "educational", "storytelling"]),
  faceTracking: z.boolean(),
});

export type GenerationPreferences = z.infer<
  typeof generationPreferencesSchema
>;

export const defaultGenerationPreferences: GenerationPreferences = {
  targetDuration: "30-60",
  captionStyle: "impact",
  contentFocus: "viral",
  faceTracking: true,
};

export const targetDurationRanges: Record<
  GenerationPreferences["targetDuration"],
  { min: number; max: number }
> = {
  "15-30": { min: 15, max: 30 },
  "30-60": { min: 30, max: 60 },
  "45-90": { min: 45, max: 90 },
};

export function parseGenerationPreferences(
  value: unknown,
): GenerationPreferences {
  const parsed = generationPreferencesSchema.safeParse(value);
  return parsed.success ? parsed.data : defaultGenerationPreferences;
}
