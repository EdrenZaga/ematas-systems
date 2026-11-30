import { describe, expect, it } from "vitest";
import { updatePaceProfileOnComplete } from "./calibration";
import { DEFAULT_PACE_PROFILE } from "./constants";
import {
  loadAssignments,
  loadPaceProfile,
  saveAssignments,
  savePaceProfile,
  type StorageLike,
} from "./storage";
import type { Assignment, PaceProfile } from "./types";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

const sampleAssignment: Assignment = {
  id: "a1",
  title: "BMIS 301: ERD Lab",
  type: "Problem Set",
  difficulty: "Medium",
  dueDate: "2026-12-03",
  estimatedMinutes: 120,
  loggedMinutes: 150,
  status: "Active",
  isCalibrated: false,
};

describe("updatePaceProfileOnComplete (S3 AC 1)", () => {
  it("computes and saves personal pace multiplier from actual vs estimated time", () => {
    const outcome = updatePaceProfileOnComplete(
      sampleAssignment,
      DEFAULT_PACE_PROFILE,
    );

    expect(outcome.paceUpdated).toBe(true);
    expect(outcome.completedAssignment.status).toBe("Completed");
    expect(outcome.updatedProfile["Problem Set"]).toEqual({
      multiplier: 1.25,
      completedCount: 1,
    });
    // Other types remain uncalibrated
    expect(outcome.updatedProfile.Exam).toEqual({
      multiplier: 1.0,
      completedCount: 0,
    });
  });

  it("blends subsequent calibrated completions smoothly", () => {
    const profileAfterOne: PaceProfile = {
      ...DEFAULT_PACE_PROFILE,
      "Problem Set": { multiplier: 1.25, completedCount: 1 },
    };

    // Second Problem Set calibrated at 1.25x (150m est) and finished in 150m
    const secondSamePace = updatePaceProfileOnComplete(
      {
        ...sampleAssignment,
        id: "a2",
        estimatedMinutes: 150,
        loggedMinutes: 150,
        isCalibrated: true,
      },
      profileAfterOne,
    );
    expect(secondSamePace.updatedProfile["Problem Set"]).toEqual({
      multiplier: 1.25,
      completedCount: 2,
    });

    // If they finish faster (120m actual vs 150m est -> 1.0x baseline pace), average moves to 1.13
    const secondFaster = updatePaceProfileOnComplete(
      {
        ...sampleAssignment,
        id: "a3",
        estimatedMinutes: 150,
        loggedMinutes: 120,
        isCalibrated: true,
      },
      profileAfterOne,
    );
    expect(secondFaster.updatedProfile["Problem Set"]).toEqual({
      multiplier: 1.13,
      completedCount: 2,
    });
  });

  it("does not corrupt multiplier when marked complete with 0 logged minutes", () => {
    const outcome = updatePaceProfileOnComplete(
      { ...sampleAssignment, loggedMinutes: 0 },
      DEFAULT_PACE_PROFILE,
    );

    expect(outcome.paceUpdated).toBe(false);
    expect(outcome.completedAssignment.status).toBe("Completed");
    expect(outcome.updatedProfile["Problem Set"]).toEqual({
      multiplier: 1.0,
      completedCount: 0,
    });
  });

  it("clamps extreme outliers within safe bounds [0.4, 3.0]", () => {
    const outcome = updatePaceProfileOnComplete(
      { ...sampleAssignment, estimatedMinutes: 60, loggedMinutes: 600 },
      DEFAULT_PACE_PROFILE,
    );
    expect(outcome.updatedProfile["Problem Set"].multiplier).toBe(3.0);
  });
});

describe("localStorage persistence helpers (S2 AC 2 & v1-spec Data)", () => {
  it("saves and reloads assignments and pace profile", () => {
    const storage = createMemoryStorage();
    saveAssignments([sampleAssignment], storage);
    savePaceProfile(
      {
        ...DEFAULT_PACE_PROFILE,
        "Problem Set": { multiplier: 1.25, completedCount: 1 },
      },
      storage,
    );

    expect(loadAssignments(storage)).toEqual([sampleAssignment]);
    expect(loadPaceProfile(storage)["Problem Set"]).toEqual({
      multiplier: 1.25,
      completedCount: 1,
    });
  });

  it("falls back safely on corrupted JSON or server environment", () => {
    const storage = createMemoryStorage();
    storage.setItem("study-estimator:assignments:v1", "{not valid json");
    storage.setItem("study-estimator:pace-profile:v1", "{bad");

    expect(loadAssignments(storage)).toEqual([]);
    expect(loadPaceProfile(storage)).toEqual(DEFAULT_PACE_PROFILE);
    expect(loadAssignments()).toEqual([]);
    expect(loadPaceProfile()).toEqual(DEFAULT_PACE_PROFILE);
  });
});
