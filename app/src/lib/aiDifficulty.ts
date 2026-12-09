import { z } from "zod";

export const AI_DIFFICULTY_VALUES = [
  "Low",
  "Medium",
  "High",
  "Off-Topic",
] as const;

export const aiClassifyRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Enter an assignment description before classifying.")
    .max(2000, "Description must be 2000 characters or fewer."),
});

export const aiClassifyResponseSchema = z.object({
  difficulty: z.enum(AI_DIFFICULTY_VALUES),
  reason: z
    .string()
    .trim()
    .min(1, "Classifier response did not include a reason."),
});

export type AiDifficultyResult = z.infer<typeof aiClassifyResponseSchema>;

export const AI_CLASSIFIER_ERRORS = {
  MISSING_API_KEY:
    "AI classification is unavailable because GEMINI_API_KEY is not configured. Select Material Density manually.",
  INVALID_REQUEST_BODY:
    "Please enter an assignment description to classify, or select Material Density manually.",
  INVALID_SCHEMA:
    "AI returned an unexpected format. Please try again or select Material Density manually.",
  API_FAILURE:
    "Could not reach Gemini right now. Please select Material Density manually.",
} as const;
