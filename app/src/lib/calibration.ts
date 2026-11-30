import type { Assignment, PaceProfile } from "./types";

const MIN_PACE_MULTIPLIER = 0.4;
const MAX_PACE_MULTIPLIER = 3.0;

export interface CalibrationOutcome {
  completedAssignment: Assignment;
  updatedProfile: PaceProfile;
  paceUpdated: boolean;
}

function clampMultiplier(value: number): number {
  const clamped = Math.min(
    MAX_PACE_MULTIPLIER,
    Math.max(MIN_PACE_MULTIPLIER, value),
  );
  return Math.round(clamped * 100) / 100;
}

/**
 * Updates the saved pace multiplier for an assignment's type upon completion (S3 AC 1).
 * Compares actual logged time to estimated time and averages into the running pace.
 * Skips calibration if loggedMinutes is 0 so untracked completions never zero out estimates.
 */
export function updatePaceProfileOnComplete(
  assignment: Assignment,
  paceProfile: PaceProfile,
): CalibrationOutcome {
  const completedAssignment: Assignment = {
    ...assignment,
    status: "Completed",
  };

  if (assignment.loggedMinutes <= 0 || assignment.estimatedMinutes <= 0) {
    return {
      completedAssignment,
      updatedProfile: paceProfile,
      paceUpdated: false,
    };
  }

  const current = paceProfile[assignment.type];
  const baseMultiplier = assignment.isCalibrated ? current.multiplier : 1.0;
  const actualToEstimatedRatio =
    assignment.loggedMinutes / assignment.estimatedMinutes;
  const observedPace = baseMultiplier * actualToEstimatedRatio;

  const nextCount = current.completedCount + 1;
  const blendedMultiplier =
    current.completedCount === 0
      ? observedPace
      : (current.multiplier * current.completedCount + observedPace) / nextCount;

  const updatedProfile: PaceProfile = {
    ...paceProfile,
    [assignment.type]: {
      multiplier: clampMultiplier(blendedMultiplier),
      completedCount: nextCount,
    },
  };

  return {
    completedAssignment,
    updatedProfile,
    paceUpdated: true,
  };
}
