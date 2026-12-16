import {
  BASELINE_MINUTES,
  DEFAULT_PACE_PROFILE,
  DIFFICULTY_MULTIPLIERS,
} from "./constants";
import type {
  AssignmentType,
  DetailedPaceProfile,
  Difficulty,
  PaceProfile,
} from "./types";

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

/**
 * Infers an assignment type from its title when no type column exists in Postgres.
 */
export function inferAssignmentType(title: string): AssignmentType {
  const lower = title.toLowerCase();
  if (/\b(exam|midterm|final|quiz|test)\b/.test(lower)) {
    return "Exam";
  }
  if (
    /\b(essay|paper|report|review|reflection|thesis|write-?up)\b/.test(lower)
  ) {
    return "Essay";
  }
  if (/\b(read|reading|chapter|skim|ch\.?\s*\d)\b/.test(lower)) {
    return "Reading";
  }
  return "Problem Set";
}

export type CalibrationSource =
  | "course-type"
  | "course"
  | "type"
  | "global"
  | "baseline";

export interface DetailedEstimateInput extends EstimateInput {
  courseId?: string;
  courseCode?: string;
  detailedPace?: DetailedPaceProfile;
}

export interface DetailedEstimateBreakdown extends EstimateBreakdown {
  calibrationSource: CalibrationSource;
  calibrationLabel: string;
  sampleCount: number;
}

/**
 * Calculates estimated study minutes using course+type, course, type, or global pace
 * multipliers, falling back cleanly to 1.00x baseline when no history exists.
 */
export function calculateDetailedEstimate({
  type,
  difficulty,
  paceProfile = DEFAULT_PACE_PROFILE,
  courseId,
  courseCode,
  detailedPace,
}: DetailedEstimateInput): DetailedEstimateBreakdown {
  const baseMinutes = BASELINE_MINUTES[type] * DIFFICULTY_MULTIPLIERS[difficulty];

  const courseTypeStats =
    courseId && detailedPace
      ? detailedPace.byCourseAndType[`${courseId}::${type}`]
      : undefined;
  const courseStats =
    courseId && detailedPace ? detailedPace.byCourse[courseId] : undefined;
  const typeStats = detailedPace?.byType[type] ?? paceProfile[type];
  const globalStats = detailedPace?.global;

  let appliedMultiplier = 1.0;
  let calibrationSource: CalibrationSource = "baseline";
  let calibrationLabel = "Baseline (1.00×)";
  let sampleCount = 0;

  if (courseTypeStats && courseTypeStats.completedCount > 0) {
    appliedMultiplier = courseTypeStats.multiplier;
    calibrationSource = "course-type";
    calibrationLabel = `${courseCode ? `${courseCode} · ` : ""}${type} pace`;
    sampleCount = courseTypeStats.completedCount;
  } else if (courseStats && courseStats.completedCount > 0) {
    appliedMultiplier = courseStats.multiplier;
    calibrationSource = "course";
    calibrationLabel = `${courseCode ? `${courseCode} ` : "Course "}pace`;
    sampleCount = courseStats.completedCount;
  } else if (typeStats && typeStats.completedCount > 0) {
    appliedMultiplier = typeStats.multiplier;
    calibrationSource = "type";
    calibrationLabel = `${type} pace`;
    sampleCount = typeStats.completedCount;
  } else if (globalStats && globalStats.completedCount > 0) {
    appliedMultiplier = globalStats.multiplier;
    calibrationSource = "global";
    calibrationLabel = "Global pace";
    sampleCount = globalStats.completedCount;
  }

  return {
    estimatedMinutes: Math.max(1, Math.round(baseMinutes * appliedMultiplier)),
    isCalibrated: calibrationSource !== "baseline",
    appliedMultiplier,
    calibrationSource,
    calibrationLabel,
    sampleCount,
  };
}
