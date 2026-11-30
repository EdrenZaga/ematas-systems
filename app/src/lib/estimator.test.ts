import { describe, expect, it } from "vitest";
import { DEFAULT_PACE_PROFILE } from "./constants";
import {
  VALIDATION_ERROR_MESSAGE,
  calculateEstimate,
  calculateEstimateMinutes,
  formatDuration,
  formatHours,
  validateAssignmentInput,
} from "./estimator";
import { ASSIGNMENT_TYPES, type PaceProfile } from "./types";

describe("validateAssignmentInput (S1 AC 2)", () => {
  const today = "2026-11-29";

  it("rejects empty or whitespace-only titles", () => {
    expect(
      validateAssignmentInput({ title: "   ", dueDate: "2026-12-02" }, today),
    ).toEqual({
      valid: false,
      error: VALIDATION_ERROR_MESSAGE,
    });
  });

  it("rejects empty, invalid, or past due dates", () => {
    expect(
      validateAssignmentInput({ title: "BMIS Lab", dueDate: "" }, today),
    ).toEqual({
      valid: false,
      error: VALIDATION_ERROR_MESSAGE,
    });

    expect(
      validateAssignmentInput({ title: "BMIS Lab", dueDate: "2026-11-28" }, today),
    ).toEqual({
      valid: false,
      error: VALIDATION_ERROR_MESSAGE,
    });

    expect(
      validateAssignmentInput({ title: "BMIS Lab", dueDate: "2026-02-30" }, today),
    ).toEqual({
      valid: false,
      error: VALIDATION_ERROR_MESSAGE,
    });
  });

  it("accepts a non-empty title with today or a future due date", () => {
    expect(
      validateAssignmentInput({ title: "BMIS Lab", dueDate: "2026-11-29" }, today),
    ).toEqual({ valid: true });

    expect(
      validateAssignmentInput({ title: "BMIS Lab", dueDate: "2026-12-05" }, today),
    ).toEqual({ valid: true });
  });
});

describe("calculateEstimate (S1 AC 1, AC 3 & S3 AC 2, AC 3)", () => {
  it("increases High difficulty estimate by 50% compared to Medium for every type", () => {
    for (const type of ASSIGNMENT_TYPES) {
      const medium = calculateEstimateMinutes({ type, difficulty: "Medium" });
      const high = calculateEstimateMinutes({ type, difficulty: "High" });
      expect(high).toBe(Math.round(medium * 1.5));
    }
  });

  it("uses uncalibrated default baseline when completedCount is 0 (S3 AC 3)", () => {
    const profile: PaceProfile = {
      ...DEFAULT_PACE_PROFILE,
      Exam: { multiplier: 1.4, completedCount: 0 },
    };

    const result = calculateEstimate({
      type: "Exam",
      difficulty: "Medium",
      paceProfile: profile,
    });

    expect(result).toEqual({
      estimatedMinutes: 240,
      isCalibrated: false,
      appliedMultiplier: 1.0,
    });
  });

  it("applies saved personal pace multiplier when completedCount > 0 (S3 AC 2)", () => {
    const profile: PaceProfile = {
      ...DEFAULT_PACE_PROFILE,
      "Problem Set": { multiplier: 1.25, completedCount: 2 },
    };

    const result = calculateEstimate({
      type: "Problem Set",
      difficulty: "High",
      paceProfile: profile,
    });

    // 120m baseline * 1.5 High * 1.25 pace = 225m (3.8 hrs)
    expect(result).toEqual({
      estimatedMinutes: 225,
      isCalibrated: true,
      appliedMultiplier: 1.25,
    });
  });
});

describe("duration formatting helpers", () => {
  it("formats minutes and decimal hours clearly", () => {
    expect(formatDuration(0)).toBe("0m");
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(135)).toBe("2h 15m");
    expect(formatHours(225)).toBe("3.8 hrs");
  });
});
