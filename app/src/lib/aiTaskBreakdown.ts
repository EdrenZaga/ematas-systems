import { z } from "zod";
import type { StorageLike } from "./storage";
import { ASSIGNMENT_TYPES, DIFFICULTIES } from "./types";

export const CHECKPOINTS_STORAGE_KEY = "study-estimator:checkpoints:v1";

export const aiBreakdownRequestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Assignment title is required.")
    .max(200, "Title is too long."),
  courseCode: z.string().trim().max(40).optional(),
  type: z.enum(ASSIGNMENT_TYPES),
  difficulty: z.enum(DIFFICULTIES),
  estimatedMinutes: z.number().int().min(30).max(2400),
});

export const aiBreakdownCheckpointSchema = z.object({
  id: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1).max(160),
  estimatedMinutes: z.number().int().min(10).max(600),
});

export const aiBreakdownResponseSchema = z.object({
  checkpoints: z.array(aiBreakdownCheckpointSchema).min(3).max(4),
});

export type AiBreakdownRequest = z.infer<typeof aiBreakdownRequestSchema>;
export type AiBreakdownCheckpoint = z.infer<typeof aiBreakdownCheckpointSchema>;
export type AiBreakdownResult = z.infer<typeof aiBreakdownResponseSchema>;

export interface StoredCheckpoint extends AiBreakdownCheckpoint {
  completed: boolean;
}

export type CheckpointsByAssignment = Record<string, StoredCheckpoint[]>;

export const AI_BREAKDOWN_ERRORS = {
  MISSING_API_KEY:
    "AI task breakdown is unavailable because GEMINI_API_KEY is not configured.",
  INVALID_REQUEST: "Invalid assignment details for task breakdown.",
  INVALID_SCHEMA:
    "AI returned an unexpected breakdown format. Please try again.",
  API_FAILURE: "Could not reach Gemini right now to generate checkpoints.",
} as const;

function getBrowserStorage(storage?: StorageLike): StorageLike | null {
  if (storage) {
    return storage;
  }
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage;
}

export function loadCheckpointsMap(
  storage?: StorageLike,
): CheckpointsByAssignment {
  const target = getBrowserStorage(storage);
  if (!target) {
    return {};
  }
  try {
    const raw = target.getItem(CHECKPOINTS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const clean: CheckpointsByAssignment = {};
    for (const [assignmentId, list] of Object.entries(parsed)) {
      if (!Array.isArray(list)) {
        continue;
      }
      const validItems = list.filter(
        (item): item is StoredCheckpoint =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as StoredCheckpoint).id === "string" &&
          typeof (item as StoredCheckpoint).label === "string" &&
          typeof (item as StoredCheckpoint).estimatedMinutes === "number" &&
          typeof (item as StoredCheckpoint).completed === "boolean",
      );
      if (validItems.length > 0) {
        clean[assignmentId] = validItems;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveCheckpointsMap(
  map: CheckpointsByAssignment,
  storage?: StorageLike,
): void {
  const target = getBrowserStorage(storage);
  if (!target) {
    return;
  }
  target.setItem(CHECKPOINTS_STORAGE_KEY, JSON.stringify(map));
}
