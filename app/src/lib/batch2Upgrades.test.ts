import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { POST as BREAKDOWN_POST } from "@/app/api/ai-breakdown/route";
import { POST as SYLLABUS_POST } from "@/app/api/ai-import-syllabus/route";
import { AI_BULK_SYLLABUS_ERRORS } from "./aiBulkSyllabus";
import { importSyllabusFromFile } from "./aiBulkSyllabusServer";
import {
  AI_BREAKDOWN_ERRORS,
  loadCheckpointsMap,
  saveCheckpointsMap,
} from "./aiTaskBreakdown";
import { generateAssignmentBreakdown } from "./aiTaskBreakdownServer";
import { buildAssignmentIcs } from "./calendarExport";
import type { StorageLike } from "./storage";
import { createAssignmentsBatch } from "./supabaseData";
import type { Assignment } from "./types";
import {
  CRUNCH_WEEK_THRESHOLD_MINUTES,
  computeWeeklyWorkload,
} from "./workload";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe("Batch 2 upgrades: workload, ICS export, AI breakdown, bulk syllabus", () => {
  it("computes this week, next week, crunch flags, and overdue counts", () => {
    // 2026-12-09 is a Wednesday; week is Mon 2026-12-07 .. Sun 2026-12-13
    const assignments: Assignment[] = [
      {
        id: "overdue",
        title: "Late Quiz",
        type: "Exam",
        difficulty: "Low",
        dueDate: "2026-12-07", // Monday of this week (< Wed 12-09)
        estimatedMinutes: 60,
        loggedMinutes: 0,
        status: "Active",
        isCalibrated: false,
      },
      {
        id: "this-1",
        title: "Big Project",
        type: "Problem Set",
        difficulty: "High",
        dueDate: "2026-12-11",
        estimatedMinutes: CRUNCH_WEEK_THRESHOLD_MINUTES,
        loggedMinutes: 0,
        status: "Active",
        isCalibrated: false,
      },
      {
        id: "next-1",
        title: "Next Week Essay",
        type: "Essay",
        difficulty: "Medium",
        dueDate: "2026-12-16",
        estimatedMinutes: 180,
        loggedMinutes: 0,
        status: "Active",
        isCalibrated: false,
      },
      {
        id: "done-ignored",
        title: "Finished Lab",
        type: "Problem Set",
        difficulty: "Medium",
        dueDate: "2026-12-10",
        estimatedMinutes: 300,
        loggedMinutes: 300,
        status: "Completed",
        isCalibrated: false,
      },
    ];

    const summary = computeWeeklyWorkload(assignments, "2026-12-09");
    expect(summary.thisWeek.startDate).toBe("2026-12-07");
    expect(summary.thisWeek.endDate).toBe("2026-12-13");
    expect(summary.thisWeek.assignmentCount).toBe(2);
    expect(summary.thisWeek.totalEstimatedMinutes).toBe(
      CRUNCH_WEEK_THRESHOLD_MINUTES + 60,
    );
    expect(summary.thisWeek.isCrunch).toBe(true);

    expect(summary.nextWeek.assignmentCount).toBe(1);
    expect(summary.nextWeek.totalEstimatedMinutes).toBe(180);
    expect(summary.nextWeek.isCrunch).toBe(false);

    expect(summary.overdueCount).toBe(1);
    expect(summary.overdueMinutes).toBe(60);
  });

  it("generates a valid RFC 5545 .ics calendar event", () => {
    const ics = buildAssignmentIcs(
      {
        id: "a-99",
        courseCode: "BMIS 301",
        courseName: "Systems Analysis",
        title: "Design Spec, Part 1; Draft",
        type: "Essay",
        difficulty: "High",
        dueDate: "2026-12-12",
        estimatedMinutes: 90,
        loggedMinutes: 0,
        status: "Active",
        isCalibrated: false,
      },
      {
        startDate: "2026-12-10",
        startHour: 18,
        durationMinutes: 90,
        now: new Date("2026-12-09T12:00:00Z"),
      },
    );

    expect(ics).toContain("\r\nBEGIN:VEVENT\r\n");
    expect(ics).toContain("DTSTAMP:20261209T120000Z");
    expect(ics).toContain("DTSTART:20261210T180000");
    expect(ics).toContain("DTEND:20261210T193000");
    expect(ics).toContain("SUMMARY:Study: [BMIS 301] Design Spec\\, Part 1\\; Draft");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });

  it("handles AI task breakdown server validation, errors, and localStorage persistence", async () => {
    const missingKey = await generateAssignmentBreakdown(
      {
        title: "Term Paper",
        type: "Essay",
        difficulty: "High",
        estimatedMinutes: 240,
      },
      { apiKey: "" },
    );
    expect(missingKey).toEqual({
      ok: false,
      status: 503,
      error: AI_BREAKDOWN_ERRORS.MISSING_API_KEY,
    });

    const badSchema = await generateAssignmentBreakdown(
      {
        title: "Term Paper",
        type: "Essay",
        difficulty: "High",
        estimatedMinutes: 240,
      },
      {
        apiKey: "test-key",
        generate: async () => JSON.stringify({ checkpoints: [{ id: "1", label: "Only 1", estimatedMinutes: 30 }] }),
      },
    );
    expect(badSchema).toEqual({
      ok: false,
      status: 502,
      error: AI_BREAKDOWN_ERRORS.INVALID_SCHEMA,
    });

    const valid = await generateAssignmentBreakdown(
      {
        title: "Term Paper",
        type: "Essay",
        difficulty: "High",
        estimatedMinutes: 240,
      },
      {
        apiKey: "test-key",
        generate: async () =>
          JSON.stringify({
            checkpoints: [
              { id: "step-1", label: "Find 6 peer-reviewed sources", estimatedMinutes: 60 },
              { id: "step-2", label: "Draft thesis and outline", estimatedMinutes: 45 },
              { id: "step-3", label: "Write body sections", estimatedMinutes: 90 },
              { id: "step-4", label: "Revise and check citations", estimatedMinutes: 45 },
            ],
          }),
      },
    );
    expect(valid.ok).toBe(true);

    const badReqRes = await BREAKDOWN_POST(
      new Request("http://localhost/api/ai-breakdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "" }),
      }),
    );
    expect(badReqRes.status).toBe(400);

    const storage = createMemoryStorage();
    saveCheckpointsMap(
      {
        "a-1": [
          {
            id: "step-1",
            label: "Outline",
            estimatedMinutes: 45,
            completed: true,
          },
        ],
      },
      storage,
    );
    expect(loadCheckpointsMap(storage)["a-1"]).toHaveLength(1);
    storage.setItem("study-estimator:checkpoints:v1", "{bad");
    expect(loadCheckpointsMap(storage)).toEqual({});
  });

  it("handles bulk syllabus import validation, server extraction, and batch inserts", async () => {
    const missingKey = await importSyllabusFromFile(
      {
        fileName: "syllabus.txt",
        mimeType: "text/plain",
        bytes: new TextEncoder().encode("Exam 1 on 2026-12-15"),
      },
      { apiKey: "" },
    );
    expect(missingKey).toEqual({
      ok: false,
      status: 503,
      error: AI_BULK_SYLLABUS_ERRORS.MISSING_API_KEY,
    });

    const valid = await importSyllabusFromFile(
      {
        fileName: "syllabus.txt",
        mimeType: "text/plain",
        bytes: new TextEncoder().encode("Lab 1 Dec 12, Final Exam Dec 18"),
        defaultYear: 2026,
      },
      {
        apiKey: "test-key",
        generate: async () =>
          JSON.stringify({
            isOffTopic: false,
            summary: "Extracted 2 major deliverables.",
            items: [
              {
                title: "Lab 1",
                dueDate: "2026-12-12",
                type: "Problem Set",
                difficulty: "Medium",
                estimatedMinutes: 120,
              },
              {
                title: "Final Exam",
                dueDate: "2026-12-18",
                type: "Exam",
                difficulty: "High",
                estimatedMinutes: 300,
              },
            ],
          }),
      },
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.items).toHaveLength(2);
    }

    const emptyFormRes = await SYLLABUS_POST(
      new Request("http://localhost/api/ai-import-syllabus", {
        method: "POST",
        body: new FormData(),
      }),
    );
    expect(emptyFormRes.status).toBe(400);

    const insertMock = vi.fn(() => ({ error: null }));
    const mockClient = {
      from: vi.fn(() => ({ insert: insertMock })),
    } as unknown as SupabaseClient;

    await createAssignmentsBatch(mockClient, "u1", []);
    expect(insertMock).not.toHaveBeenCalled();

    await createAssignmentsBatch(mockClient, "u1", [
      {
        courseId: "c1",
        title: "Lab 1",
        dueDate: "2026-12-12",
        materialDensity: "Medium",
        estimatedMinutes: 90,
      },
    ]);
    expect(insertMock).toHaveBeenCalledWith([
      {
        user_id: "u1",
        course_id: "c1",
        title: "Lab 1",
        due_date: "2026-12-12",
        material_density: "Medium",
        estimated_hours: 1.5,
        status: "Active",
      },
    ]);
  });
});
