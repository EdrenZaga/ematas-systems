"use client";

import { useState } from "react";
import { formatDuration, formatHours, getTodayLocalDateString } from "@/lib/estimator";
import type { CreateStudySessionInput } from "@/lib/supabaseData";
import {
  ASSIGNMENT_TYPES,
  type Assignment,
  type Difficulty,
  type PaceProfile,
  type StudySession,
} from "@/lib/types";

interface AssignmentQueueProps {
  assignments: Assignment[];
  studySessions: StudySession[];
  paceProfile: PaceProfile;
  hasLoaded: boolean;
  selectedAssignmentId: string | null;
  completionNotice: string | null;
  onFocusForm: () => void;
  onSelectAssignment: (assignmentId: string) => void;
  onCompleteAssignment: (assignmentId: string) => Promise<void>;
  onPlanSession: (input: CreateStudySessionInput) => Promise<void>;
  onToggleSessionCompleted: (
    sessionId: string,
    completed: boolean,
  ) => Promise<void>;
}

const DIFFICULTY_BADGE: Record<Difficulty, { label: string; className: string }> = {
  Low: {
    label: "Low Density",
    className: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  },
  Medium: {
    label: "Medium Density",
    className: "bg-amber-50 text-amber-800 border border-amber-200",
  },
  High: {
    label: "High Density (+50%)",
    className: "bg-rose-50 text-rose-800 border border-rose-200",
  },
};

/**
 * Right-hand Assignment Queue showing pace summary, active tasks with
 * course tags, progress bars, planned study sessions, and completed items.
 */
export function AssignmentQueue({
  assignments,
  studySessions,
  paceProfile,
  hasLoaded,
  selectedAssignmentId,
  completionNotice,
  onFocusForm,
  onSelectAssignment,
  onCompleteAssignment,
  onPlanSession,
  onToggleSessionCompleted,
}: AssignmentQueueProps) {
  const [planningForId, setPlanningForId] = useState<string | null>(null);
  const [plannedDate, setPlannedDate] = useState(() =>
    getTodayLocalDateString(),
  );
  const [plannedMinutes, setPlannedMinutes] = useState(45);
  const [savingPlan, setSavingPlan] = useState(false);

  const activeAssignments = assignments
    .filter((item) => item.status === "Active")
    .slice()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const completedAssignments = assignments.filter(
    (item) => item.status === "Completed",
  );

  const paceSampleCount = paceProfile[ASSIGNMENT_TYPES[0]].completedCount;
  const paceMultiplier = paceProfile[ASSIGNMENT_TYPES[0]].multiplier;

  async function handleSavePlan(assignmentId: string) {
    if (!plannedDate || plannedMinutes < 1) {
      return;
    }
    setSavingPlan(true);
    try {
      await onPlanSession({
        assignmentId,
        plannedDate,
        durationMinutes: plannedMinutes,
        completed: false,
      });
      setPlanningForId(null);
    } finally {
      setSavingPlan(false);
    }
  }

  return (
    <section aria-label="Assignment Queue" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-slate-900">Assignment Queue</h2>
        <span
          className={`text-xs font-semibold rounded-full px-3 py-1 border ${
            paceSampleCount > 0
              ? "bg-teal-50 border-teal-300 text-teal-800"
              : "bg-white border-slate-300 text-slate-700"
          }`}
        >
          {paceSampleCount > 0
            ? `Personal Pace: ${paceMultiplier.toFixed(2)}× (${paceSampleCount} completed)`
            : "Personal Pace: Baseline (1.00×)"}
        </span>
      </div>

      {completionNotice && (
        <div
          role="status"
          className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 text-sm font-medium text-teal-900"
        >
          {completionNotice}
        </div>
      )}

      {!hasLoaded ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          Loading your saved assignments from Supabase...
        </div>
      ) : assignments.length === 0 ? (
        <div className="bg-white border-2 border-dashed border-slate-300 rounded-xl p-10 text-center">
          <button
            type="button"
            onClick={onFocusForm}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm px-4 py-2.5 mb-3 transition-colors cursor-pointer"
          >
            <span aria-hidden="true" className="text-base leading-none">
              +
            </span>
            Add your first assignment
          </button>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Add a course and fill out{" "}
            <strong className="text-slate-800">Estimate New Assignment</strong>{" "}
            on the left to save tasks to your Supabase database.
          </p>
        </div>
      ) : (
        <>
          {activeAssignments.length === 0 ? (
            <div className="bg-white border border-slate-300 rounded-xl p-6 text-sm text-slate-600">
              All saved assignments are complete! Add a new assignment on the
              left to start your next study block.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {activeAssignments.map((item) => {
                const isSelected = item.id === selectedAssignmentId;
                const progressPct = Math.min(
                  100,
                  Math.round(
                    (item.loggedMinutes / Math.max(1, item.estimatedMinutes)) *
                      100,
                  ),
                );
                const isOverEstimate =
                  item.loggedMinutes > item.estimatedMinutes;
                const diffBadge = DIFFICULTY_BADGE[item.difficulty];
                const itemSessions = studySessions.filter(
                  (s) => s.assignmentId === item.id,
                );

                return (
                  <article
                    key={item.id}
                    className={`rounded-xl border p-4 sm:p-5 flex flex-col gap-3 transition-colors ${
                      isSelected
                        ? "border-teal-700 bg-teal-50/70 shadow-xs"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-2 text-[11px] font-semibold">
                          {item.courseCode && (
                            <span className="bg-slate-900 text-white px-2 py-0.5 rounded-md">
                              {item.courseCode}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-md ${diffBadge.className}`}
                          >
                            {diffBadge.label}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-slate-900 truncate">
                          {item.title}
                        </h3>
                        <p className="text-sm text-slate-600 mt-0.5">
                          Due <span className="font-medium">{item.dueDate}</span>{" "}
                          &bull; {formatDuration(item.loggedMinutes)} logged of{" "}
                          <span className="font-semibold text-slate-800">
                            {formatHours(item.estimatedMinutes)}
                          </span>{" "}
                          ({formatDuration(item.estimatedMinutes)}) est.
                        </p>

                        <div className="mt-2.5 flex items-center gap-3 max-w-sm">
                          <div
                            role="progressbar"
                            aria-label={`Progress for ${item.title}`}
                            aria-valuenow={progressPct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="h-2 flex-1 rounded-full bg-slate-200 overflow-hidden"
                          >
                            <div
                              className={`h-full rounded-full transition-all ${
                                isOverEstimate ? "bg-amber-600" : "bg-teal-700"
                              }`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-slate-600 tabular-nums">
                            {progressPct}%
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectAssignment(item.id)}
                          className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-teal-700 text-white"
                              : "bg-white border border-slate-300 text-slate-900 hover:bg-slate-50"
                          }`}
                        >
                          {isSelected ? "Timing Now" : "Start Timer"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPlanningForId((prev) =>
                              prev === item.id ? null : item.id,
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
                        >
                          Plan
                        </button>
                        <button
                          type="button"
                          onClick={() => void onCompleteAssignment(item.id)}
                          className="rounded-lg border border-slate-300 bg-white hover:bg-emerald-50 hover:border-emerald-400 hover:text-emerald-800 px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
                        >
                          Complete
                        </button>
                      </div>
                    </div>

                    {planningForId === item.id && (
                      <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-end gap-2 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">
                            Planned Date
                          </label>
                          <input
                            type="date"
                            value={plannedDate}
                            onChange={(e) => setPlannedDate(e.target.value)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">
                            Minutes
                          </label>
                          <input
                            type="number"
                            min={10}
                            max={240}
                            step={5}
                            value={plannedMinutes}
                            onChange={(e) =>
                              setPlannedMinutes(Number(e.target.value) || 30)
                            }
                            className="w-24 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={savingPlan}
                          onClick={() => void handleSavePlan(item.id)}
                          className="rounded-md bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold px-3 py-1.5 cursor-pointer"
                        >
                          {savingPlan ? "Saving..." : "Save Session"}
                        </button>
                      </div>
                    )}

                    {itemSessions.length > 0 && (
                      <div className="border-t border-slate-200 pt-2.5 flex flex-wrap gap-2">
                        {itemSessions.map((session) => (
                          <button
                            key={session.id}
                            type="button"
                            onClick={() =>
                              void onToggleSessionCompleted(
                                session.id,
                                !session.completed,
                              )
                            }
                            className={`text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${
                              session.completed
                                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                            }`}
                            title="Click to toggle completed"
                          >
                            {session.completed ? "✓" : "○"} {session.plannedDate}{" "}
                            ({session.durationMinutes}m)
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {completedAssignments.length > 0 && (
            <section
              aria-label="Recently Completed"
              className="mt-2 bg-white border border-dashed border-slate-300 rounded-xl p-4"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Recently Completed
              </h3>
              <ul className="flex flex-col gap-1.5 text-sm text-slate-600">
                {completedAssignments.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>
                      <strong className="text-slate-900">{item.title}</strong>
                      {item.courseCode ? ` (${item.courseCode})` : ""}
                    </span>
                    <span>
                      Estimated {formatDuration(item.estimatedMinutes)} &rarr;
                      Actual {formatDuration(item.loggedMinutes)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}
