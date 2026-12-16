import type { Assignment } from "./types";
import { getTodayLocalDateString } from "./estimator";

export const CRUNCH_WEEK_THRESHOLD_MINUTES = 12 * 60; // 12 hours

export interface WeekWorkloadBucket {
  label: string;
  startDate: string;
  endDate: string;
  totalEstimatedMinutes: number;
  assignmentCount: number;
  isCrunch: boolean;
}

export interface WeeklyWorkloadSummary {
  thisWeek: WeekWorkloadBucket;
  nextWeek: WeekWorkloadBucket;
  overdueCount: number;
  overdueMinutes: number;
}

function parseIsoLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatIsoLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function formatShortRange(startIso: string, endIso: string): string {
  const start = parseIsoLocalDate(startIso);
  const end = parseIsoLocalDate(endIso);
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${fmt(start)} – ${fmt(end)}`;
}

/**
 * Computes Monday–Sunday workload totals for this week and next week
 * from active assignments, flagging crunch weeks (>= 12 estimated hours).
 */
export function computeWeeklyWorkload(
  assignments: Assignment[],
  todayIso: string = getTodayLocalDateString(),
): WeeklyWorkloadSummary {
  const today = parseIsoLocalDate(todayIso);
  // Shift Monday=0 .. Sunday=6
  const dayOffsetFromMonday = (today.getDay() + 6) % 7;
  const thisWeekStartDate = addDays(today, -dayOffsetFromMonday);
  const thisWeekEndDate = addDays(thisWeekStartDate, 6);
  const nextWeekStartDate = addDays(thisWeekStartDate, 7);
  const nextWeekEndDate = addDays(nextWeekStartDate, 6);

  const thisStart = formatIsoLocalDate(thisWeekStartDate);
  const thisEnd = formatIsoLocalDate(thisWeekEndDate);
  const nextStart = formatIsoLocalDate(nextWeekStartDate);
  const nextEnd = formatIsoLocalDate(nextWeekEndDate);

  let thisMinutes = 0;
  let thisCount = 0;
  let nextMinutes = 0;
  let nextCount = 0;
  let overdueCount = 0;
  let overdueMinutes = 0;

  for (const item of assignments) {
    if (item.status !== "Active") {
      continue;
    }
    if (item.dueDate < todayIso) {
      overdueCount += 1;
      overdueMinutes += item.estimatedMinutes;
    }
    if (item.dueDate >= thisStart && item.dueDate <= thisEnd) {
      thisCount += 1;
      thisMinutes += item.estimatedMinutes;
    } else if (item.dueDate >= nextStart && item.dueDate <= nextEnd) {
      nextCount += 1;
      nextMinutes += item.estimatedMinutes;
    }
  }

  return {
    thisWeek: {
      label: formatShortRange(thisStart, thisEnd),
      startDate: thisStart,
      endDate: thisEnd,
      totalEstimatedMinutes: thisMinutes,
      assignmentCount: thisCount,
      isCrunch: thisMinutes >= CRUNCH_WEEK_THRESHOLD_MINUTES,
    },
    nextWeek: {
      label: formatShortRange(nextStart, nextEnd),
      startDate: nextStart,
      endDate: nextEnd,
      totalEstimatedMinutes: nextMinutes,
      assignmentCount: nextCount,
      isCrunch: nextMinutes >= CRUNCH_WEEK_THRESHOLD_MINUTES,
    },
    overdueCount,
    overdueMinutes,
  };
}
