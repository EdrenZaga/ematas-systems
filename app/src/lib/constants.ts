import type { AssignmentType, Difficulty, PaceProfile } from "./types";

/**
 * Default Medium-difficulty baseline minutes per assignment type
 * before any assignments of that type have been completed (S3 AC 3).
 */
export const BASELINE_MINUTES: Record<AssignmentType, number> = {
  Reading: 90,
  "Problem Set": 120,
  Essay: 180,
  Exam: 240,
};

/**
 * Difficulty multipliers relative to Medium (S1 AC 3: High is +50% vs Medium).
 */
export const DIFFICULTY_MULTIPLIERS: Record<Difficulty, number> = {
  Low: 0.75,
  Medium: 1.0,
  High: 1.5,
};

/** Initial pace profile with default 1.0x multiplier and 0 completed tasks. */
export const DEFAULT_PACE_PROFILE: PaceProfile = {
  Reading: { multiplier: 1.0, completedCount: 0 },
  "Problem Set": { multiplier: 1.0, completedCount: 0 },
  Essay: { multiplier: 1.0, completedCount: 0 },
  Exam: { multiplier: 1.0, completedCount: 0 },
};

/** Browser localStorage keys for v1 persistence. */
export const STORAGE_KEYS = {
  ASSIGNMENTS: "study-estimator:assignments:v1",
  PACE_PROFILE: "study-estimator:pace-profile:v1",
} as const;
