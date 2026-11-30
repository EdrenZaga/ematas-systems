/** Supported assignment categories for estimation and pace calibration. */
export const ASSIGNMENT_TYPES = [
  "Reading",
  "Problem Set",
  "Essay",
  "Exam",
] as const;

export type AssignmentType = (typeof ASSIGNMENT_TYPES)[number];

/** Self-assessed difficulty levels affecting estimated study time. */
export const DIFFICULTIES = ["Low", "Medium", "High"] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];

export type AssignmentStatus = "Active" | "Completed";

/** A single assignment tracked in localStorage for v1. */
export interface Assignment {
  id: string;
  title: string;
  type: AssignmentType;
  difficulty: Difficulty;
  /** ISO calendar date (YYYY-MM-DD). */
  dueDate: string;
  estimatedMinutes: number;
  loggedMinutes: number;
  status: AssignmentStatus;
  isCalibrated: boolean;
}

/** Personal pace statistics saved per assignment type. */
export interface PaceStats {
  multiplier: number;
  completedCount: number;
}

export type PaceProfile = Record<AssignmentType, PaceStats>;
