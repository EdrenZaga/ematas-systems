import type { SupabaseClient } from "@supabase/supabase-js";
import { deriveDetailedPaceProfile } from "./calibration";
import { DEFAULT_PACE_PROFILE } from "./constants";
import { inferAssignmentType } from "./estimator";
import {
  ASSIGNMENT_TYPES,
  type Assignment,
  type AssignmentStatus,
  type Course,
  type DetailedPaceProfile,
  type Difficulty,
  type PaceProfile,
  type StudySession,
} from "./types";

interface DbCourseRow {
  id: string;
  user_id: string;
  name: string;
  code: string;
  term_season: string;
  term_year: number;
  created_at: string;
}

interface DbAssignmentRow {
  id: string;
  user_id: string;
  course_id: string;
  title: string;
  due_date: string;
  material_density: string;
  estimated_hours: number | string;
  status: string;
  created_at: string;
}

interface DbStudySessionRow {
  id: string;
  user_id: string;
  assignment_id: string;
  planned_date: string;
  duration_minutes: number;
  completed: boolean;
  created_at: string;
}

export interface CreateCourseInput {
  name: string;
  code: string;
  termSeason: string;
  termYear: number;
}

export interface CreateAssignmentDbInput {
  courseId: string;
  title: string;
  dueDate: string;
  materialDensity: Difficulty;
  estimatedMinutes: number;
}

export interface UpdateAssignmentDbInput {
  title: string;
  dueDate: string;
  materialDensity: Difficulty;
  estimatedMinutes: number;
}

export interface CreateStudySessionInput {
  assignmentId: string;
  plannedDate: string;
  durationMinutes: number;
  completed: boolean;
}

export interface WorkspaceSnapshot {
  courses: Course[];
  assignments: Assignment[];
  studySessions: StudySession[];
  paceProfile: PaceProfile;
  detailedPace: DetailedPaceProfile;
}

function normalizeDifficulty(value: string): Difficulty {
  if (value === "Low" || value === "Medium" || value === "High") {
    return value;
  }
  return "Medium";
}

function normalizeStatus(value: string): AssignmentStatus {
  return value === "Completed" ? "Completed" : "Active";
}

/**
 * Computes a calibrated PaceProfile directly from completed assignments stored
 * in Supabase by comparing actual logged minutes against estimated minutes.
 */
export function derivePaceProfileFromAssignments(
  assignments: Assignment[],
): PaceProfile {
  const completedWithTime = assignments.filter(
    (item) =>
      item.status === "Completed" &&
      item.loggedMinutes > 0 &&
      item.estimatedMinutes > 0,
  );

  if (completedWithTime.length === 0) {
    return { ...DEFAULT_PACE_PROFILE };
  }

  const ratioSum = completedWithTime.reduce(
    (sum, item) => sum + item.loggedMinutes / item.estimatedMinutes,
    0,
  );
  const rawAvg = ratioSum / completedWithTime.length;
  const clamped = Math.round(Math.min(3.0, Math.max(0.4, rawAvg)) * 100) / 100;

  const profile = { ...DEFAULT_PACE_PROFILE };
  for (const type of ASSIGNMENT_TYPES) {
    profile[type] = {
      multiplier: clamped,
      completedCount: completedWithTime.length,
    };
  }
  return profile;
}

export function mapRowsToWorkspaceSnapshot(
  courseRows: DbCourseRow[],
  assignmentRows: DbAssignmentRow[],
  sessionRows: DbStudySessionRow[],
): WorkspaceSnapshot {
  const courses: Course[] = courseRows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    name: row.name,
    code: row.code,
    termSeason: row.term_season,
    termYear: row.term_year,
    createdAt: row.created_at,
  }));

  const courseById = new Map(courses.map((c) => [c.id, c]));

  const studySessions: StudySession[] = sessionRows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    assignmentId: row.assignment_id,
    plannedDate: row.planned_date,
    durationMinutes: row.duration_minutes,
    completed: row.completed,
    createdAt: row.created_at,
  }));

  const loggedByAssignment = new Map<string, number>();
  for (const session of studySessions) {
    if (session.completed) {
      loggedByAssignment.set(
        session.assignmentId,
        (loggedByAssignment.get(session.assignmentId) ?? 0) +
          session.durationMinutes,
      );
    }
  }

  const assignments: Assignment[] = assignmentRows.map((row) => {
    const course = courseById.get(row.course_id);
    const hours = Number(row.estimated_hours);
    const estimatedMinutes = Math.max(1, Math.round(hours * 60));

    return {
      id: row.id,
      userId: row.user_id,
      courseId: row.course_id,
      courseCode: course?.code,
      courseName: course?.name,
      title: row.title,
      type: inferAssignmentType(row.title),
      difficulty: normalizeDifficulty(row.material_density),
      dueDate: row.due_date,
      estimatedMinutes,
      loggedMinutes: loggedByAssignment.get(row.id) ?? 0,
      status: normalizeStatus(row.status),
      isCalibrated: false,
      createdAt: row.created_at,
    };
  });

  const paceProfile = derivePaceProfileFromAssignments(assignments);
  const detailedPace = deriveDetailedPaceProfile(assignments);
  return { courses, assignments, studySessions, paceProfile, detailedPace };
}

export async function fetchWorkspaceData(
  supabase: SupabaseClient,
): Promise<WorkspaceSnapshot> {
  const [coursesRes, assignmentsRes, sessionsRes] = await Promise.all([
    supabase.from("courses").select("*").order("created_at", { ascending: true }),
    supabase
      .from("assignments")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("study_sessions")
      .select("*")
      .order("planned_date", { ascending: true }),
  ]);

  if (coursesRes.error) {
    throw new Error(coursesRes.error.message);
  }
  if (assignmentsRes.error) {
    throw new Error(assignmentsRes.error.message);
  }
  if (sessionsRes.error) {
    throw new Error(sessionsRes.error.message);
  }

  return mapRowsToWorkspaceSnapshot(
    (coursesRes.data ?? []) as DbCourseRow[],
    (assignmentsRes.data ?? []) as DbAssignmentRow[],
    (sessionsRes.data ?? []) as DbStudySessionRow[],
  );
}

export async function createCourse(
  supabase: SupabaseClient,
  userId: string,
  input: CreateCourseInput,
): Promise<Course> {
  const { data, error } = await supabase
    .from("courses")
    .insert({
      user_id: userId,
      name: input.name.trim(),
      code: input.code.trim(),
      term_season: input.termSeason.trim(),
      term_year: input.termYear,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to create course.");
  }

  const row = data as DbCourseRow;
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    code: row.code,
    termSeason: row.term_season,
    termYear: row.term_year,
    createdAt: row.created_at,
  };
}

function toEstimatedHours(minutes: number): number {
  return Math.max(0.05, Math.round((minutes / 60) * 100) / 100);
}

export async function createAssignment(
  supabase: SupabaseClient,
  userId: string,
  input: CreateAssignmentDbInput,
): Promise<void> {
  const { error } = await supabase.from("assignments").insert({
    user_id: userId,
    course_id: input.courseId,
    title: input.title.trim(),
    due_date: input.dueDate,
    material_density: input.materialDensity,
    estimated_hours: toEstimatedHours(input.estimatedMinutes),
    status: "Active",
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function createAssignmentsBatch(
  supabase: SupabaseClient,
  userId: string,
  inputs: CreateAssignmentDbInput[],
): Promise<void> {
  if (inputs.length === 0) {
    return;
  }

  const rows = inputs.map((input) => ({
    user_id: userId,
    course_id: input.courseId,
    title: input.title.trim(),
    due_date: input.dueDate,
    material_density: input.materialDensity,
    estimated_hours: toEstimatedHours(input.estimatedMinutes),
    status: "Active",
  }));

  const { error } = await supabase.from("assignments").insert(rows);
  if (error) {
    throw new Error(error.message);
  }
}

export async function updateAssignment(
  supabase: SupabaseClient,
  userId: string,
  assignmentId: string,
  input: UpdateAssignmentDbInput,
): Promise<void> {
  const { error } = await supabase
    .from("assignments")
    .update({
      title: input.title.trim(),
      due_date: input.dueDate,
      material_density: input.materialDensity,
      estimated_hours: toEstimatedHours(input.estimatedMinutes),
    })
    .eq("id", assignmentId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function reopenAssignment(
  supabase: SupabaseClient,
  userId: string,
  assignmentId: string,
): Promise<void> {
  const { error } = await supabase
    .from("assignments")
    .update({ status: "Active" })
    .eq("id", assignmentId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteAssignment(
  supabase: SupabaseClient,
  userId: string,
  assignmentId: string,
): Promise<void> {
  const { error } = await supabase
    .from("assignments")
    .delete()
    .eq("id", assignmentId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function createStudySession(
  supabase: SupabaseClient,
  userId: string,
  input: CreateStudySessionInput,
): Promise<void> {
  const { error } = await supabase.from("study_sessions").insert({
    user_id: userId,
    assignment_id: input.assignmentId,
    planned_date: input.plannedDate,
    duration_minutes: Math.max(1, Math.round(input.durationMinutes)),
    completed: input.completed,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function toggleStudySessionCompleted(
  supabase: SupabaseClient,
  userId: string,
  sessionId: string,
  completed: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("study_sessions")
    .update({ completed })
    .eq("id", sessionId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function markAssignmentCompleted(
  supabase: SupabaseClient,
  userId: string,
  assignmentId: string,
): Promise<void> {
  const { error } = await supabase
    .from("assignments")
    .update({ status: "Completed" })
    .eq("id", assignmentId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}
