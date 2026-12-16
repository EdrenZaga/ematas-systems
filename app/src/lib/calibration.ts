import { DEFAULT_PACE_PROFILE } from "./constants";
import {
  ASSIGNMENT_TYPES,
  type Assignment,
  type DetailedPaceProfile,
  type PaceProfile,
  type PaceStats,
} from "./types";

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

function summarizePaceRatios(ratios: number[]): PaceStats {
  if (ratios.length === 0) {
    return { multiplier: 1.0, completedCount: 0 };
  }
  const average = ratios.reduce((sum, r) => sum + r, 0) / ratios.length;
  return {
    multiplier: clampMultiplier(average),
    completedCount: ratios.length,
  };
}

/**
 * Derives global, per-type, per-course, and per-course+type pace multipliers
 * from completed assignments that have logged study time.
 */
export function deriveDetailedPaceProfile(
  assignments: Assignment[],
): DetailedPaceProfile {
  const tracked = assignments.filter(
    (item) =>
      item.status === "Completed" &&
      item.loggedMinutes > 0 &&
      item.estimatedMinutes > 0,
  );

  const globalRatios: number[] = [];
  const typeBuckets = new Map<string, number[]>();
  const courseBuckets = new Map<string, number[]>();
  const courseTypeBuckets = new Map<string, number[]>();

  for (const item of tracked) {
    const ratio = item.loggedMinutes / item.estimatedMinutes;
    globalRatios.push(ratio);

    const typeList = typeBuckets.get(item.type) ?? [];
    typeList.push(ratio);
    typeBuckets.set(item.type, typeList);

    if (item.courseId) {
      const courseList = courseBuckets.get(item.courseId) ?? [];
      courseList.push(ratio);
      courseBuckets.set(item.courseId, courseList);

      const courseTypeKey = `${item.courseId}::${item.type}`;
      const courseTypeList = courseTypeBuckets.get(courseTypeKey) ?? [];
      courseTypeList.push(ratio);
      courseTypeBuckets.set(courseTypeKey, courseTypeList);
    }
  }

  const byType: PaceProfile = { ...DEFAULT_PACE_PROFILE };
  for (const assignmentType of ASSIGNMENT_TYPES) {
    byType[assignmentType] = summarizePaceRatios(
      typeBuckets.get(assignmentType) ?? [],
    );
  }

  const byCourse: Record<string, PaceStats> = {};
  for (const [courseId, ratios] of courseBuckets.entries()) {
    byCourse[courseId] = summarizePaceRatios(ratios);
  }

  const byCourseAndType: Record<string, PaceStats> = {};
  for (const [key, ratios] of courseTypeBuckets.entries()) {
    byCourseAndType[key] = summarizePaceRatios(ratios);
  }

  return {
    byType,
    byCourse,
    byCourseAndType,
    global: summarizePaceRatios(globalRatios),
  };
}

export interface AccuracyGroupSummary {
  label: string;
  count: number;
  estimatedMinutes: number;
  actualMinutes: number;
  /** Positive means actual took longer than estimated; negative means faster. */
  deltaPercent: number;
}

export interface EstimateAccuracySummary {
  completedCount: number;
  trackedCount: number;
  totalEstimatedMinutes: number;
  totalActualMinutes: number;
  averageAccuracyPercent: number;
  deltaPercent: number;
  byCourse: AccuracyGroupSummary[];
  byType: AccuracyGroupSummary[];
}

function buildGroupSummaries(
  groups: Map<string, { count: number; est: number; actual: number }>,
): AccuracyGroupSummary[] {
  return Array.from(groups.entries())
    .map(([label, stats]) => ({
      label,
      count: stats.count,
      estimatedMinutes: stats.est,
      actualMinutes: stats.actual,
      deltaPercent:
        stats.est > 0
          ? Math.round(((stats.actual - stats.est) / stats.est) * 100)
          : 0,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/**
 * Summarizes Estimated vs. Actual performance across completed assignments.
 */
export function computeEstimateAccuracySummary(
  assignments: Assignment[],
): EstimateAccuracySummary {
  const completed = assignments.filter((item) => item.status === "Completed");
  const tracked = completed.filter(
    (item) => item.loggedMinutes > 0 && item.estimatedMinutes > 0,
  );

  if (tracked.length === 0) {
    return {
      completedCount: completed.length,
      trackedCount: 0,
      totalEstimatedMinutes: 0,
      totalActualMinutes: 0,
      averageAccuracyPercent: 0,
      deltaPercent: 0,
      byCourse: [],
      byType: [],
    };
  }

  let totalEst = 0;
  let totalActual = 0;
  let accuracySum = 0;

  const courseGroups = new Map<
    string,
    { count: number; est: number; actual: number }
  >();
  const typeGroups = new Map<
    string,
    { count: number; est: number; actual: number }
  >();

  for (const item of tracked) {
    totalEst += item.estimatedMinutes;
    totalActual += item.loggedMinutes;
    const errorRatio =
      Math.abs(item.loggedMinutes - item.estimatedMinutes) /
      item.estimatedMinutes;
    accuracySum += Math.max(0, 1 - errorRatio);

    const courseLabel = item.courseCode || item.courseName || "Unassigned";
    const cEntry = courseGroups.get(courseLabel) ?? {
      count: 0,
      est: 0,
      actual: 0,
    };
    cEntry.count += 1;
    cEntry.est += item.estimatedMinutes;
    cEntry.actual += item.loggedMinutes;
    courseGroups.set(courseLabel, cEntry);

    const tEntry = typeGroups.get(item.type) ?? { count: 0, est: 0, actual: 0 };
    tEntry.count += 1;
    tEntry.est += item.estimatedMinutes;
    tEntry.actual += item.loggedMinutes;
    typeGroups.set(item.type, tEntry);
  }

  return {
    completedCount: completed.length,
    trackedCount: tracked.length,
    totalEstimatedMinutes: totalEst,
    totalActualMinutes: totalActual,
    averageAccuracyPercent: Math.round((accuracySum / tracked.length) * 100),
    deltaPercent:
      totalEst > 0
        ? Math.round(((totalActual - totalEst) / totalEst) * 100)
        : 0,
    byCourse: buildGroupSummaries(courseGroups),
    byType: buildGroupSummaries(typeGroups),
  };
}
