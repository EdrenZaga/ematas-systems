/** Supported assignment categories for estimation and pace calibration. */
export const ASSIGNMENT_TYPES = [
  "Reading",
  "Problem Set",
  "Essay",
  "Exam",
] as const;

export type AssignmentType = (typeof ASSIGNMENT_TYPES)[number];

/** Self-assessed difficulty / material density levels affecting estimated study time. */
export const DIFFICULTIES = ["Low", "Medium", "High"] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];

export type AssignmentStatus = "Active" | "Completed";

/** Course row stored in public.courses. */
export interface Course {
  id: string;
  userId: string;
  name: string;
  code: string;
  termSeason: string;
  termYear: number;
  createdAt?: string;
}

/** Planned or logged study session row stored in public.study_sessions. */
export interface StudySession {
  id: string;
  userId: string;
  assignmentId: string;
  plannedDate: string;
  durationMinutes: number;
  completed: boolean;
  createdAt?: string;
}

/** Assignment view model backed by public.assignments and related courses/study_sessions. */
export interface Assignment {
  id: string;
  userId?: string;
  courseId?: string;
  courseCode?: string;
  courseName?: string;
  title: string;
  type: AssignmentType;
  difficulty: Difficulty;
  /** ISO calendar date (YYYY-MM-DD). */
  dueDate: string;
  estimatedMinutes: number;
  loggedMinutes: number;
  status: AssignmentStatus;
  isCalibrated: boolean;
  createdAt?: string;
}

/** Personal pace statistics saved per assignment type. */
export interface PaceStats {
  multiplier: number;
  completedCount: number;
}

export type PaceProfile = Record<AssignmentType, PaceStats>;

/** Course/type/global granularity derived from completed Supabase assignments. */
export interface DetailedPaceProfile {
  byType: PaceProfile;
  byCourse: Record<string, PaceStats>;
  byCourseAndType: Record<string, PaceStats>;
  global: PaceStats;
}
