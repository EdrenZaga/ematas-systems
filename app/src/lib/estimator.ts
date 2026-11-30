import {
  BASELINE_MINUTES,
  DEFAULT_PACE_PROFILE,
  DIFFICULTY_MULTIPLIERS,
} from "./constants";
import type { AssignmentType, Difficulty, PaceProfile } from "./types";

export const VALIDATION_ERROR_MESSAGE =
  "Enter a title and a future due date.";

export interface AssignmentValidationInput {
  title: string;
  dueDate: string;
}

export type ValidationResult =
  | { valid: true }
  | { valid: false; error: string };

export interface EstimateInput {
  type: AssignmentType;
  difficulty: Difficulty;
  paceProfile?: PaceProfile;
}

export interface EstimateBreakdown {
  estimatedMinutes: number;
  isCalibrated: boolean;
  appliedMultiplier: number;
}

/** Returns local calendar date as YYYY-MM-DD to avoid UTC day-shift bugs. */
export function getTodayLocalDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

/**
 * Validates assignment title and due date against S1 AC 2.
 * Rejects empty titles, invalid dates, and dates strictly in the past (< today).
 */
export function validateAssignmentInput(
  input: AssignmentValidationInput,
  todayDate: string = getTodayLocalDateString(),
): ValidationResult {
  if (input.title.trim().length === 0) {
    return { valid: false, error: VALIDATION_ERROR_MESSAGE };
  }

  if (!isValidCalendarDate(input.dueDate) || input.dueDate < todayDate) {
    return { valid: false, error: VALIDATION_ERROR_MESSAGE };
  }

  return { valid: true };
}

/**
 * Calculates estimated study minutes and whether personal pace calibration applied.
 */
export function calculateEstimate({
  type,
  difficulty,
  paceProfile = DEFAULT_PACE_PROFILE,
}: EstimateInput): EstimateBreakdown {
  const baseMinutes = BASELINE_MINUTES[type] * DIFFICULTY_MULTIPLIERS[difficulty];
  const pace = paceProfile[type];
  const isCalibrated = Boolean(pace && pace.completedCount > 0);
  const appliedMultiplier = isCalibrated ? pace.multiplier : 1.0;

  return {
    estimatedMinutes: Math.max(1, Math.round(baseMinutes * appliedMultiplier)),
    isCalibrated,
    appliedMultiplier,
  };
}

/** Returns only the estimated minutes for convenience. */
export function calculateEstimateMinutes(input: EstimateInput): number {
  return calculateEstimate(input).estimatedMinutes;
}

/** Formats minutes as human-readable hours and minutes (e.g. "2h 15m" or "45m"). */
export function formatDuration(totalMinutes: number): string {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;

  if (hours === 0) {
    return `${minutes}m`;
  }
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

/** Formats minutes as decimal hours for S1 estimate summaries (e.g. "3.8 hrs"). */
export function formatHours(totalMinutes: number): string {
  const hours = Math.max(0, totalMinutes) / 60;
  const rounded = Math.round(hours * 10) / 10;
  return `${rounded.toFixed(1)} hrs`;
}
