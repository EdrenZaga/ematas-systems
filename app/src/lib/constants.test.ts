import { describe, expect, it } from "vitest";
import {
  BASELINE_MINUTES,
  DEFAULT_PACE_PROFILE,
  DIFFICULTY_MULTIPLIERS,
} from "./constants";
import { ASSIGNMENT_TYPES } from "./types";

describe("baseline and difficulty constants", () => {
  it("defines positive default baseline minutes for every assignment type", () => {
    for (const type of ASSIGNMENT_TYPES) {
      expect(BASELINE_MINUTES[type]).toBeGreaterThan(0);
    }
  });

  it("increases High difficulty by 50% compared to Medium (S1 AC 3)", () => {
    expect(DIFFICULTY_MULTIPLIERS.High).toBe(DIFFICULTY_MULTIPLIERS.Medium * 1.5);
  });

  it("starts every assignment type uncalibrated at 1.0x with 0 completed (S3 AC 3)", () => {
    for (const type of ASSIGNMENT_TYPES) {
      expect(DEFAULT_PACE_PROFILE[type]).toEqual({
        multiplier: 1.0,
        completedCount: 0,
      });
    }
  });
});
