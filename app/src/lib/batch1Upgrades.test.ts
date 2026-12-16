import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  computeEstimateAccuracySummary,
  deriveDetailedPaceProfile,
} from "./calibration";
import { calculateDetailedEstimate, inferAssignmentType } from "./estimator";
import {
  deleteAssignment,
  mapRowsToWorkspaceSnapshot,
  reopenAssignment,
  updateAssignment,
} from "./supabaseData";
import type { Assignment } from "./types";

const sampleCompleted: Assignment[] = [
  {
    id: "a1",
    courseId: "c1",
    courseCode: "BMIS 301",
    title: "Chapter 3 Reading",
    type: "Reading",
    difficulty: "Medium",
    dueDate: "2026-12-01",
    estimatedMinutes: 100,
    loggedMinutes: 120,
    status: "Completed",
    isCalibrated: false,
  },
  {
    id: "a2",
    courseId: "c1",
    courseCode: "BMIS 301",
    title: "ERD Lab 2",
    type: "Problem Set",
    difficulty: "Medium",
    dueDate: "2026-12-03",
    estimatedMinutes: 100,
    loggedMinutes: 140,
    status: "Completed",
    isCalibrated: false,
  },
  {
    id: "a3",
    courseId: "c2",
    courseCode: "HIST 201",
    title: "Reflection Essay",
    type: "Essay",
    difficulty: "Low",
    dueDate: "2026-12-04",
    estimatedMinutes: 100,
    loggedMinutes: 80,
    status: "Completed",
    isCalibrated: false,
  },
  {
    id: "a4",
    courseId: "c2",
    courseCode: "HIST 201",
    title: "Skipped log",
    type: "Essay",
    difficulty: "Low",
    dueDate: "2026-12-05",
    estimatedMinutes: 100,
    loggedMinutes: 0,
    status: "Completed",
    isCalibrated: false,
  },
];

describe("Batch 1 upgrades: calibration, accuracy summary, and CRUD helpers", () => {
  it("infers assignment types cleanly from titles without schema migration", () => {
    expect(inferAssignmentType("Midterm Exam Study Guide")).toBe("Exam");
    expect(inferAssignmentType("Literature Review Essay")).toBe("Essay");
    expect(inferAssignmentType("Skim Chapter 4")).toBe("Reading");
    expect(inferAssignmentType("SQL Normalization Lab")).toBe("Problem Set");
  });

  it("derives per-course, per-type, and global pace multipliers and applies precedence fallback", () => {
    const detailedPace = deriveDetailedPaceProfile(sampleCompleted);

    expect(detailedPace.byCourseAndType["c1::Reading"]).toEqual({
      multiplier: 1.2,
      completedCount: 1,
    });
    expect(detailedPace.byCourse.c1).toEqual({
      multiplier: 1.3,
      completedCount: 2,
    });
    expect(detailedPace.byCourse.c2).toEqual({
      multiplier: 0.8,
      completedCount: 1,
    });
    expect(detailedPace.global).toEqual({
      multiplier: 1.13,
      completedCount: 3,
    });

    // 1. Course + type match
    const courseTypeEst = calculateDetailedEstimate({
      type: "Reading",
      difficulty: "Medium",
      courseId: "c1",
      courseCode: "BMIS 301",
      detailedPace,
    });
    expect(courseTypeEst.calibrationSource).toBe("course-type");
    expect(courseTypeEst.appliedMultiplier).toBe(1.2);
    expect(courseTypeEst.estimatedMinutes).toBe(108);

    // 2. Course fallback when course exists but not that type
    const courseFallbackEst = calculateDetailedEstimate({
      type: "Exam",
      difficulty: "Medium",
      courseId: "c1",
      courseCode: "BMIS 301",
      detailedPace,
    });
    expect(courseFallbackEst.calibrationSource).toBe("course");
    expect(courseFallbackEst.appliedMultiplier).toBe(1.3);

    // 3. Type fallback when new course has no history
    const typeFallbackEst = calculateDetailedEstimate({
      type: "Essay",
      difficulty: "Medium",
      courseId: "c-new",
      courseCode: "MATH 202",
      detailedPace,
    });
    expect(typeFallbackEst.calibrationSource).toBe("type");
    expect(typeFallbackEst.appliedMultiplier).toBe(0.8);

    // 4. Global fallback when neither course nor type has history
    const globalFallbackEst = calculateDetailedEstimate({
      type: "Exam",
      difficulty: "Medium",
      courseId: "c-new",
      courseCode: "MATH 202",
      detailedPace,
    });
    expect(globalFallbackEst.calibrationSource).toBe("global");
    expect(globalFallbackEst.appliedMultiplier).toBe(1.13);
  });

  it("computes Estimated vs. Actual accuracy and group breakdowns", () => {
    const summary = computeEstimateAccuracySummary(sampleCompleted);

    expect(summary.completedCount).toBe(4);
    expect(summary.trackedCount).toBe(3);
    expect(summary.totalEstimatedMinutes).toBe(300);
    expect(summary.totalActualMinutes).toBe(340);
    expect(summary.deltaPercent).toBe(13);
    expect(summary.averageAccuracyPercent).toBe(73);
    expect(summary.byCourse).toEqual([
      {
        label: "BMIS 301",
        count: 2,
        estimatedMinutes: 200,
        actualMinutes: 260,
        deltaPercent: 30,
      },
      {
        label: "HIST 201",
        count: 1,
        estimatedMinutes: 100,
        actualMinutes: 80,
        deltaPercent: -20,
      },
    ]);
  });

  it("populates detailedPace and inferred types in mapRowsToWorkspaceSnapshot", () => {
    const snapshot = mapRowsToWorkspaceSnapshot(
      [
        {
          id: "c1",
          user_id: "u1",
          name: "Systems",
          code: "BMIS 301",
          term_season: "Fall",
          term_year: 2026,
          created_at: "2026-12-01T00:00:00Z",
        },
      ],
      [
        {
          id: "a1",
          user_id: "u1",
          course_id: "c1",
          title: "Final Exam Prep",
          due_date: "2026-12-10",
          material_density: "High",
          estimated_hours: "4.00",
          status: "Completed",
          created_at: "2026-12-01T00:00:00Z",
        },
      ],
      [
        {
          id: "s1",
          user_id: "u1",
          assignment_id: "a1",
          planned_date: "2026-12-05",
          duration_minutes: 300,
          completed: true,
          created_at: "2026-12-05T00:00:00Z",
        },
      ],
    );

    expect(snapshot.assignments[0].type).toBe("Exam");
    expect(snapshot.detailedPace.byCourse.c1).toEqual({
      multiplier: 1.25,
      completedCount: 1,
    });
  });

  it("issues scoped update, reopen, and delete queries for user-owned assignments", async () => {
    const eqCalls: Array<[string, string]> = [];
    const chain = {
      eq: vi.fn((col: string, val: string) => {
        eqCalls.push([col, val]);
        return chain;
      }),
      error: null,
    };
    const updateMock = vi.fn(() => chain);
    const deleteMock = vi.fn(() => chain);
    const fromMock = vi.fn(() => ({
      update: updateMock,
      delete: deleteMock,
    }));
    const mockClient = { from: fromMock } as unknown as SupabaseClient;

    await updateAssignment(mockClient, "u1", "a1", {
      title: "  Updated Lab ",
      dueDate: "2026-12-15",
      materialDensity: "High",
      estimatedMinutes: 150,
    });
    expect(updateMock).toHaveBeenCalledWith({
      title: "Updated Lab",
      due_date: "2026-12-15",
      material_density: "High",
      estimated_hours: 2.5,
    });

    await reopenAssignment(mockClient, "u1", "a1");
    expect(updateMock).toHaveBeenLastCalledWith({ status: "Active" });

    await deleteAssignment(mockClient, "u1", "a1");
    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(eqCalls).toContainEqual(["id", "a1"]);
    expect(eqCalls).toContainEqual(["user_id", "u1"]);
  });
});
