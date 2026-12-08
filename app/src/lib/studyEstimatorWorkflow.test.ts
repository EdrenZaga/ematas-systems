import { describe, expect, it } from "vitest";
import { updatePaceProfileOnComplete } from "./calibration";
import { DEFAULT_PACE_PROFILE } from "./constants";
import {
  VALIDATION_ERROR_MESSAGE,
  calculateEstimate,
  formatHours,
  validateAssignmentInput,
} from "./estimator";
import {
  SHORT_SESSION_ERROR,
  computeElapsedMs,
  getMinutesToLog,
} from "./timer";
import type { Assignment } from "./types";

describe("Study-Time Estimator acceptance criteria", () => {
  it("S1: validates title/future due date and scales High difficulty by +50% over Medium", () => {
    const today = "2026-12-08";

    expect(
      validateAssignmentInput({ title: "", dueDate: "2026-12-10" }, today),
    ).toEqual({ valid: false, error: VALIDATION_ERROR_MESSAGE });

    expect(
      validateAssignmentInput(
        { title: "History Essay", dueDate: "2026-12-07" },
        today,
      ),
    ).toEqual({ valid: false, error: VALIDATION_ERROR_MESSAGE });

    expect(
      validateAssignmentInput(
        { title: "History Essay", dueDate: "2026-12-12" },
        today,
      ),
    ).toEqual({ valid: true });

    const mediumEstimate = calculateEstimate({
      type: "Essay",
      difficulty: "Medium",
    });
    const highEstimate = calculateEstimate({
      type: "Essay",
      difficulty: "High",
    });

    expect(mediumEstimate.estimatedMinutes).toBe(180);
    expect(formatHours(mediumEstimate.estimatedMinutes)).toBe("3.0 hrs");
    expect(highEstimate.estimatedMinutes).toBe(999);
    expect(formatHours(highEstimate.estimatedMinutes)).toBe("4.5 hrs");
  });

  it("S2: prevents logging sessions under 1 minute and logs elapsed minutes once >= 1 minute", () => {
    const underOneMinuteMs = computeElapsedMs(0, 1_000, true, 46_000);
    expect(getMinutesToLog(underOneMinuteMs)).toBeNull();
    expect(SHORT_SESSION_ERROR).toBe(
      "Study at least 1 minute to log a session.",
    );

    // 25m accumulated + 20m active segment = 45m elapsed
    const fortyFiveMinutesMs = computeElapsedMs(
      25 * 60_000,
      100_000,
      true,
      100_000 + 20 * 60_000,
    );
    expect(getMinutesToLog(fortyFiveMinutesMs)).toBe(45);
  });

  it("S3: calibrates future estimates for a completed assignment type while leaving others uncalibrated", () => {
    const initialReading = calculateEstimate({
      type: "Reading",
      difficulty: "Medium",
      paceProfile: DEFAULT_PACE_PROFILE,
    });
    expect(initialReading).toEqual({
      estimatedMinutes: 90,
      isCalibrated: false,
      appliedMultiplier: 1.0,
    });

    const completedReading: Assignment = {
      id: "reading-1",
      title: "Chapter 5 Summary",
      type: "Reading",
      difficulty: "Medium",
      dueDate: "2026-12-15",
      estimatedMinutes: initialReading.estimatedMinutes,
      loggedMinutes: 135,
      status: "Active",
      isCalibrated: initialReading.isCalibrated,
    };

    const { updatedProfile, paceUpdated } = updatePaceProfileOnComplete(
      completedReading,
      DEFAULT_PACE_PROFILE,
    );
    expect(paceUpdated).toBe(true);
    expect(updatedProfile.Reading).toEqual({
      multiplier: 1.5,
      completedCount: 1,
    });

    const nextReading = calculateEstimate({
      type: "Reading",
      difficulty: "Medium",
      paceProfile: updatedProfile,
    });
    expect(nextReading).toEqual({
      estimatedMinutes: 135,
      isCalibrated: true,
      appliedMultiplier: 1.5,
    });

    const uncalibratedExam = calculateEstimate({
      type: "Exam",
      difficulty: "Medium",
      paceProfile: updatedProfile,
    });
    expect(uncalibratedExam.isCalibrated).toBe(false);
    expect(uncalibratedExam.appliedMultiplier).toBe(1.0);
  });
});
