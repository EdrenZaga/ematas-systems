"use client";

import { formatHours } from "@/lib/estimator";
import {
  CRUNCH_WEEK_THRESHOLD_MINUTES,
  computeWeeklyWorkload,
  type WeekWorkloadBucket,
} from "@/lib/workload";
import type { Assignment } from "@/lib/types";

interface WeeklyWorkloadCardProps {
  assignments: Assignment[];
}

function WeekRow({
  heading,
  bucket,
}: {
  heading: string;
  bucket: WeekWorkloadBucket;
}) {
  const fillPct = Math.min(
    100,
    Math.round(
      (bucket.totalEstimatedMinutes / CRUNCH_WEEK_THRESHOLD_MINUTES) * 100,
    ),
  );

  return (
    <div
      className={`rounded-lg border px-3 py-2.5 text-xs ${
        bucket.isCrunch
          ? "bg-amber-50/70 border-amber-300"
          : "bg-slate-50 border-slate-200"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="font-semibold text-slate-900">{heading}</span>
          <span className="text-slate-500 ml-1.5">({bucket.label})</span>
        </div>
        <div className="flex items-center gap-1.5">
          {bucket.isCrunch && (
            <span className="rounded-full bg-amber-100 border border-amber-300 text-amber-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
              Crunch Week
            </span>
          )}
          <span className="font-bold text-slate-900 tabular-nums">
            {formatHours(bucket.totalEstimatedMinutes)}
          </span>
        </div>
      </div>

      <div className="mt-1.5 flex items-center gap-2">
        <div className="h-1.5 flex-1 rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              bucket.isCrunch ? "bg-amber-600" : "bg-teal-700"
            }`}
            style={{ width: `${fillPct}%` }}
          />
        </div>
        <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
          {bucket.assignmentCount}{" "}
          {bucket.assignmentCount === 1 ? "task" : "tasks"}
        </span>
      </div>
    </div>
  );
}

/**
 * Compact Weekly Workload / Crunch-Week card paired with Upcoming Days Off.
 */
export function WeeklyWorkloadCard({ assignments }: WeeklyWorkloadCardProps) {
  const summary = computeWeeklyWorkload(assignments);

  return (
    <section
      aria-label="Weekly Workload"
      className="bg-white border border-slate-300 rounded-xl p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Weekly Workload</h2>
          <p className="text-xs text-slate-500">
            Crunch warning at 12+ estimated hrs/week
          </p>
        </div>
        {summary.overdueCount > 0 && (
          <span className="rounded-full bg-rose-50 border border-rose-200 text-rose-800 px-2 py-0.5 text-[11px] font-semibold">
            {summary.overdueCount} overdue
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-2">
        <WeekRow heading="This Week" bucket={summary.thisWeek} />
        <WeekRow heading="Next Week" bucket={summary.nextWeek} />
      </div>
    </section>
  );
}
