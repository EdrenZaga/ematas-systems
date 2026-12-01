import { describe, expect, it } from "vitest";
import {
  derivePaceProfileFromAssignments,
  mapRowsToWorkspaceSnapshot,
} from "./supabaseData";

describe("supabaseData mapping and calibration", () => {
  it("maps course, assignment, and completed study_session rows into workspace view models", () => {
    const snapshot = mapRowsToWorkspaceSnapshot(
      [
        {
          id: "course-1",
          user_id: "user-1",
          name: "Systems Analysis",
          code: "BMIS 301",
          term_season: "Fall",
          term_year: 2026,
          created_at: "2026-12-01T10:00:00Z",
        },
      ],
      [
        {
          id: "assign-1",
          user_id: "user-1",
          course_id: "course-1",
          title: "ERD Lab",
          due_date: "2026-12-05",
          material_density: "High",
          estimated_hours: "2.50",
          status: "Active",
          created_at: "2026-12-01T11:00:00Z",
        },
      ],
      [
        {
          id: "sess-1",
          user_id: "user-1",
          assignment_id: "assign-1",
          planned_date: "2026-12-01",
          duration_minutes: 45,
          completed: true,
          created_at: "2026-12-01T12:00:00Z",
        },
        {
          id: "sess-2",
          user_id: "user-1",
          assignment_id: "assign-1",
          planned_date: "2026-12-02",
          duration_minutes: 60,
          completed: false,
          created_at: "2026-12-01T12:05:00Z",
        },
      ],
    );

    expect(snapshot.courses).toHaveLength(1);
    expect(snapshot.assignments).toEqual([
      expect.objectContaining({
        id: "assign-1",
        courseId: "course-1",
        courseCode: "BMIS 301",
        courseName: "Systems Analysis",
        difficulty: "High",
        estimatedMinutes: 150,
        loggedMinutes: 45,
        status: "Active",
      }),
    ]);
  });

  it("derives calibrated pace multiplier from completed assignments", () => {
    const profile = derivePaceProfileFromAssignments([
      {
        id: "a1",
        title: "Done task",
        type: "Problem Set",
        difficulty: "Medium",
        dueDate: "2026-12-01",
        estimatedMinutes: 100,
        loggedMinutes: 150,
        status: "Completed",
        isCalibrated: false,
      },
    ]);

    expect(profile["Problem Set"]).toEqual({
      multiplier: 1.5,
      completedCount: 1,
    });
  });
});
