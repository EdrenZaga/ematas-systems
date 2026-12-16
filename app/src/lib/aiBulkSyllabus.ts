import { z } from "zod";
import { ASSIGNMENT_TYPES, DIFFICULTIES } from "./types";

export const bulkSyllabusItemSchema = z.object({
  title: z.string().trim().min(1).max(120),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  type: z.enum(ASSIGNMENT_TYPES),
  difficulty: z.enum(DIFFICULTIES),
  estimatedMinutes: z.number().int().min(10).max(2400),
});

export const aiBulkSyllabusResponseSchema = z.object({
  isOffTopic: z.boolean(),
  summary: z.string().trim().min(1).max(240),
  items: z.array(bulkSyllabusItemSchema).max(25),
});

export type BulkSyllabusItem = z.infer<typeof bulkSyllabusItemSchema>;
export type AiBulkSyllabusResult = z.infer<typeof aiBulkSyllabusResponseSchema>;

export const AI_BULK_SYLLABUS_ERRORS = {
  MISSING_API_KEY:
    "Bulk syllabus import is unavailable because GEMINI_API_KEY is not configured.",
  INVALID_SCHEMA:
    "AI returned an unexpected format for this syllabus. Please try again or add assignments individually.",
  API_FAILURE:
    "Could not parse this syllabus with Gemini right now. Please try again.",
} as const;
