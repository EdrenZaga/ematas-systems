"use client";

import { useState } from "react";
import {
  AI_BREAKDOWN_ERRORS,
  aiBreakdownResponseSchema,
  loadCheckpointsMap,
  saveCheckpointsMap,
  type CheckpointsByAssignment,
} from "@/lib/aiTaskBreakdown";
import { computeEstimateAccuracySummary } from "@/lib/calibration";
import { downloadAssignmentIcs } from "@/lib/calendarExport";
import {
  formatDuration,
  formatHours,
  getTodayLocalDateString,
} from "@/lib/estimator";
import type {
  CreateStudySessionInput,
  UpdateAssignmentDbInput,
} from "@/lib/supabaseData";
import {
  ASSIGNMENT_TYPES,
  DIFFICULTIES,
  type Assignment,
  type DetailedPaceProfile,
  type Difficulty,
  type PaceProfile,
  type StudySession,
} from "@/lib/types";

interface AssignmentQueueProps {
  assignments: Assignment[];
  studySessions: StudySession[];
  paceProfile: PaceProfile;
  detailedPace?: DetailedPaceProfile;
  hasLoaded: boolean;
  selectedAssignmentId: string | null;
  completionNotice: string | null;
  onFocusForm: () => void;
  onSelectAssignment: (assignmentId: string) => void;
  onCompleteAssignment: (assignmentId: string) => Promise<void>;
  onReopenAssignment: (assignmentId: string) => Promise<void>;
  onUpdateAssignment: (
    assignmentId: string,
    input: UpdateAssignmentDbInput,
  ) => Promise<void>;
  onDeleteAssignment: (assignmentId: string) => Promise<void>;
  onLogManualTime: (
    assignmentId: string,
    minutes: number,
    date: string,
  ) => Promise<void>;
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

function formatDeltaLabel(deltaPercent: number): string {
  if (deltaPercent === 0) {
    return "On target (0%)";
  }
  return deltaPercent > 0
    ? `+${deltaPercent}% over est.`
    : `${deltaPercent}% faster`;
}

/**
 * Right-hand Assignment Queue showing pace summary, Estimated vs. Actual analytics,
 * Active & Completed tabs, inline editing, manual time logging, and planned sessions.
 */
export function AssignmentQueue({
  assignments,
  studySessions,
  paceProfile,
  detailedPace,
  hasLoaded,
  selectedAssignmentId,
  completionNotice,
  onFocusForm,
  onSelectAssignment,
  onCompleteAssignment,
  onReopenAssignment,
  onUpdateAssignment,
  onDeleteAssignment,
  onLogManualTime,
  onPlanSession,
  onToggleSessionCompleted,
}: AssignmentQueueProps) {
  const [activeTab, setActiveTab] = useState<"active" | "completed">("active");

  const [planningForId, setPlanningForId] = useState<string | null>(null);
  const [plannedDate, setPlannedDate] = useState(() =>
    getTodayLocalDateString(),
  );
  const [plannedMinutes, setPlannedMinutes] = useState(45);
  const [savingPlan, setSavingPlan] = useState(false);

  const [loggingForId, setLoggingForId] = useState<string | null>(null);
  const [manualDate, setManualDate] = useState(() => getTodayLocalDateString());
  const [manualMinutes, setManualMinutes] = useState(30);
  const [savingManual, setSavingManual] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editDifficulty, setEditDifficulty] = useState<Difficulty>("Medium");
  const [editMinutes, setEditMinutes] = useState(60);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [checkpointsMap, setCheckpointsMap] = useState<CheckpointsByAssignment>(
    () => loadCheckpointsMap(),
  );
  const [breakingDownId, setBreakingDownId] = useState<string | null>(null);
  const [breakdownErrors, setBreakdownErrors] = useState<Record<string, string>>(
    {},
  );

  const activeAssignments = assignments
    .filter((item) => item.status === "Active")
    .slice()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const completedAssignments = assignments
    .filter((item) => item.status === "Completed")
    .slice()
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));

  const accuracy = computeEstimateAccuracySummary(assignments);
  const globalPace = detailedPace?.global ?? paceProfile[ASSIGNMENT_TYPES[0]];
  const paceSampleCount = globalPace.completedCount;
  const paceMultiplier = globalPace.multiplier;

  function openEditForm(item: Assignment) {
    setPlanningForId(null);
    setLoggingForId(null);
    setConfirmDeleteId(null);
    setEditError(null);
    setActionError(null);
    if (editingId === item.id) {
      setEditingId(null);
      return;
    }
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditDueDate(item.dueDate);
    setEditDifficulty(item.difficulty);
    setEditMinutes(item.estimatedMinutes);
  }

  async function handleSaveEdit(assignmentId: string) {
    if (!editTitle.trim()) {
      setEditError("Enter a title before saving.");
      return;
    }
    if (!editDueDate) {
      setEditError("Choose a due date before saving.");
      return;
    }
    if (!Number.isFinite(editMinutes) || editMinutes < 5) {
      setEditError("Estimated minutes must be at least 5.");
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    setActionError(null);
    try {
      await onUpdateAssignment(assignmentId, {
        title: editTitle.trim(),
        dueDate: editDueDate,
        materialDensity: editDifficulty,
        estimatedMinutes: Math.round(editMinutes),
      });
      setEditingId(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Could not update assignment.",
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleSaveManualLog(assignmentId: string) {
    if (!manualDate || !Number.isFinite(manualMinutes) || manualMinutes < 1) {
      setActionError("Enter at least 1 minute and a valid date.");
      return;
    }
    setSavingManual(true);
    setActionError(null);
    try {
      await onLogManualTime(assignmentId, Math.round(manualMinutes), manualDate);
      setLoggingForId(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not log manual time.",
      );
    } finally {
      setSavingManual(false);
    }
  }

  async function handleSavePlan(assignmentId: string) {
    if (!plannedDate || plannedMinutes < 1) {
      return;
    }
    setSavingPlan(true);
    setActionError(null);
    try {
      await onPlanSession({
        assignmentId,
        plannedDate,
        durationMinutes: plannedMinutes,
        completed: false,
      });
      setPlanningForId(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not save planned session.",
      );
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleConfirmDelete(assignmentId: string) {
    setDeletingId(assignmentId);
    setActionError(null);
    try {
      await onDeleteAssignment(assignmentId);
      setConfirmDeleteId(null);
      if (editingId === assignmentId) {
        setEditingId(null);
      }
      if (checkpointsMap[assignmentId]) {
        const nextMap = { ...checkpointsMap };
        delete nextMap[assignmentId];
        setCheckpointsMap(nextMap);
        saveCheckpointsMap(nextMap);
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not delete assignment.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleBreakDownWithAi(item: Assignment) {
    setBreakingDownId(item.id);
    setBreakdownErrors((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    try {
      const response = await fetch("/api/ai-breakdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          courseCode: item.courseCode,
          type: item.type,
          difficulty: item.difficulty,
          estimatedMinutes: item.estimatedMinutes,
        }),
      });

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          payload &&
          typeof payload === "object" &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : AI_BREAKDOWN_ERRORS.API_FAILURE;
        setBreakdownErrors((prev) => ({ ...prev, [item.id]: message }));
        return;
      }

      const parsed = aiBreakdownResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setBreakdownErrors((prev) => ({
          ...prev,
          [item.id]: AI_BREAKDOWN_ERRORS.INVALID_SCHEMA,
        }));
        return;
      }

      const nextMap: CheckpointsByAssignment = {
        ...checkpointsMap,
        [item.id]: parsed.data.checkpoints.map((cp) => ({
          ...cp,
          completed: false,
        })),
      };
      setCheckpointsMap(nextMap);
      saveCheckpointsMap(nextMap);
    } catch {
      setBreakdownErrors((prev) => ({
        ...prev,
        [item.id]: AI_BREAKDOWN_ERRORS.API_FAILURE,
      }));
    } finally {
      setBreakingDownId(null);
    }
  }

  function handleToggleCheckpoint(assignmentId: string, checkpointId: string) {
    const existing = checkpointsMap[assignmentId];
    if (!existing) {
      return;
    }
    const nextMap: CheckpointsByAssignment = {
      ...checkpointsMap,
      [assignmentId]: existing.map((cp) =>
        cp.id === checkpointId ? { ...cp, completed: !cp.completed } : cp,
      ),
    };
    setCheckpointsMap(nextMap);
    saveCheckpointsMap(nextMap);
  }

  const displayedAssignments =
    activeTab === "active" ? activeAssignments : completedAssignments;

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
            ? `Personal Pace: ${paceMultiplier.toFixed(2)}× (${paceSampleCount} tracked)`
            : "Personal Pace: Baseline (1.00×)"}
        </span>
      </div>

      {accuracy.trackedCount > 0 && (
        <section
          aria-label="Estimated vs. Actual Summary"
          className="bg-white border border-slate-300 rounded-xl p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Estimated vs. Actual ({accuracy.trackedCount} completed)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {formatDuration(accuracy.totalActualMinutes)} actual vs.{" "}
                {formatDuration(accuracy.totalEstimatedMinutes)} estimated
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-teal-50 border border-teal-200 text-teal-800 px-2.5 py-1">
                {accuracy.averageAccuracyPercent}% avg accuracy
              </span>
              <span
                className={`rounded-full border px-2.5 py-1 ${
                  accuracy.deltaPercent > 10
                    ? "bg-amber-50 border-amber-200 text-amber-900"
                    : "bg-slate-50 border-slate-200 text-slate-700"
                }`}
              >
                {formatDeltaLabel(accuracy.deltaPercent)}
              </span>
            </div>
          </div>

          {(accuracy.byCourse.length > 0 || accuracy.byType.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200 text-xs">
              <div>
                <p className="font-semibold text-slate-500 mb-1">By Course</p>
                <div className="flex flex-wrap gap-1.5">
                  {accuracy.byCourse.map((group) => (
                    <span
                      key={group.label}
                      className="rounded-md bg-slate-100 border border-slate-200 px-2 py-1 text-slate-700"
                    >
                      <strong className="text-slate-900">{group.label}</strong>:{" "}
                      {formatDeltaLabel(group.deltaPercent)} ({group.count})
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="font-semibold text-slate-500 mb-1">By Type</p>
                <div className="flex flex-wrap gap-1.5">
                  {accuracy.byType.map((group) => (
                    <span
                      key={group.label}
                      className="rounded-md bg-slate-100 border border-slate-200 px-2 py-1 text-slate-700"
                    >
                      <strong className="text-slate-900">{group.label}</strong>:{" "}
                      {formatDeltaLabel(group.deltaPercent)} ({group.count})
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {completionNotice && (
        <div
          role="status"
          className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 text-sm font-medium text-teal-900"
        >
          {completionNotice}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700"
        >
          {actionError}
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
          <div
            role="tablist"
            aria-label="Assignment views"
            className="flex items-center gap-2 border-b border-slate-300 pb-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "active"}
              onClick={() => setActiveTab("active")}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === "active"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              Active ({activeAssignments.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "completed"}
              onClick={() => setActiveTab("completed")}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === "completed"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              Completed ({completedAssignments.length})
            </button>
          </div>

          {displayedAssignments.length === 0 ? (
            <div className="bg-white border border-slate-300 rounded-xl p-6 text-sm text-slate-600">
              {activeTab === "active"
                ? "All saved assignments are complete! Add a new assignment on the left to start your next study block."
                : "No completed assignments yet. Mark an assignment complete once you finish it to see your Estimated vs. Actual accuracy."}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {displayedAssignments.map((item) => {
                const isSelected =
                  item.status === "Active" && item.id === selectedAssignmentId;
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
                const deltaPct =
                  item.loggedMinutes > 0 && item.estimatedMinutes > 0
                    ? Math.round(
                        ((item.loggedMinutes - item.estimatedMinutes) /
                          item.estimatedMinutes) *
                          100,
                      )
                    : null;

                return (
                  <article
                    key={item.id}
                    className={`rounded-xl border p-4 sm:p-5 flex flex-col gap-3 transition-colors ${
                      isSelected
                        ? "border-teal-700 bg-teal-50/70 shadow-xs"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-2 text-[11px] font-semibold">
                          {item.courseCode && (
                            <span className="bg-slate-900 text-white px-2 py-0.5 rounded-md">
                              {item.courseCode}
                            </span>
                          )}
                          <span className="bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded-md">
                            {item.type}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md ${diffBadge.className}`}
                          >
                            {diffBadge.label}
                          </span>
                          {item.status === "Completed" && deltaPct !== null && (
                            <span className="bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 rounded-md">
                              {formatDeltaLabel(deltaPct)}
                            </span>
                          )}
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

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {item.status === "Active" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onSelectAssignment(item.id)}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                isSelected
                                  ? "bg-teal-700 text-white"
                                  : "bg-white border border-slate-300 text-slate-900 hover:bg-slate-50"
                              }`}
                            >
                              {isSelected ? "Timing Now" : "Start Timer"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPlanningForId(null);
                                setEditingId(null);
                                setConfirmDeleteId(null);
                                setLoggingForId((prev) =>
                                  prev === item.id ? null : item.id,
                                );
                              }}
                              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                            >
                              + Log Time
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLoggingForId(null);
                                setEditingId(null);
                                setConfirmDeleteId(null);
                                setPlanningForId((prev) =>
                                  prev === item.id ? null : item.id,
                                );
                              }}
                              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                            >
                              Plan
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditForm(item)}
                              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadAssignmentIcs(item)}
                              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                              title="Download .ics study block"
                            >
                              Add to Calendar
                            </button>
                            {item.estimatedMinutes > 120 && (
                              <button
                                type="button"
                                disabled={breakingDownId === item.id}
                                onClick={() => void handleBreakDownWithAi(item)}
                                className="rounded-lg border border-teal-700 bg-teal-50 hover:bg-teal-100 disabled:opacity-60 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition-colors cursor-pointer"
                              >
                                {breakingDownId === item.id
                                  ? "Breaking down..."
                                  : checkpointsMap[item.id]?.length
                                    ? "Re-split AI Steps"
                                    : "Break Down with AI"}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void onCompleteAssignment(item.id)}
                              className="rounded-lg border border-slate-300 bg-white hover:bg-emerald-50 hover:border-emerald-400 hover:text-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                            >
                              Complete
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(null);
                                setLoggingForId((prev) =>
                                  prev === item.id ? null : item.id,
                                );
                              }}
                              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                            >
                              + Log Time
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditForm(item)}
                              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void onReopenAssignment(item.id)}
                              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                            >
                              Reopen
                            </button>
                          </>
                        )}

                        {confirmDeleteId === item.id ? (
                          <>
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => void handleConfirmDelete(item.id)}
                              className="rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
                            >
                              {deletingId === item.id
                                ? "Deleting..."
                                : "Confirm Delete"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setPlanningForId(null);
                              setLoggingForId(null);
                              setEditingId(null);
                              setConfirmDeleteId(item.id);
                            }}
                            className="rounded-lg border border-slate-300 bg-white hover:bg-red-50 hover:border-red-300 hover:text-red-700 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    {loggingForId === item.id && (
                      <div className="rounded-lg bg-teal-50/60 border border-teal-200 p-3 flex flex-wrap items-end gap-2 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Study Date
                          </label>
                          <input
                            type="date"
                            value={manualDate}
                            onChange={(e) => setManualDate(e.target.value)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            Minutes Spent
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={1440}
                            value={manualMinutes}
                            onChange={(e) =>
                              setManualMinutes(Number(e.target.value) || 0)
                            }
                            className="w-24 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={savingManual}
                          onClick={() => void handleSaveManualLog(item.id)}
                          className="rounded-md bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold px-3 py-1.5 cursor-pointer"
                        >
                          {savingManual ? "Saving..." : "Log Time"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLoggingForId(null)}
                          className="rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold px-2.5 py-1.5 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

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
                        <button
                          type="button"
                          onClick={() =>
                            downloadAssignmentIcs(item, {
                              startDate: plannedDate,
                              durationMinutes: plannedMinutes,
                            })
                          }
                          className="rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold px-2.5 py-1.5 cursor-pointer"
                        >
                          Export .ics
                        </button>
                        <button
                          type="button"
                          onClick={() => setPlanningForId(null)}
                          className="rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold px-2.5 py-1.5 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {editingId === item.id && (
                      <div className="rounded-lg bg-slate-50 border border-slate-300 p-3 flex flex-col gap-2.5 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              Title
                            </label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              Due Date
                            </label>
                            <input
                              type="date"
                              value={editDueDate}
                              onChange={(e) => setEditDueDate(e.target.value)}
                              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              Material Density
                            </label>
                            <select
                              value={editDifficulty}
                              onChange={(e) =>
                                setEditDifficulty(e.target.value as Difficulty)
                              }
                              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                            >
                              {DIFFICULTIES.map((level) => (
                                <option key={level} value={level}>
                                  {level}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              Estimated Minutes
                            </label>
                            <input
                              type="number"
                              min={5}
                              max={2400}
                              value={editMinutes}
                              onChange={(e) =>
                                setEditMinutes(Number(e.target.value) || 0)
                              }
                              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900"
                            />
                          </div>
                        </div>

                        {editError && (
                          <p className="text-red-700 font-medium">{editError}</p>
                        )}

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => void handleSaveEdit(item.id)}
                            className="rounded-md bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold px-3 py-1.5 cursor-pointer"
                          >
                            {savingEdit ? "Saving..." : "Save Changes"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold px-2.5 py-1.5 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {breakdownErrors[item.id] && (
                      <div
                        role="alert"
                        className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700"
                      >
                        {breakdownErrors[item.id]}
                      </div>
                    )}

                    {checkpointsMap[item.id] &&
                      checkpointsMap[item.id].length > 0 && (
                        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 flex flex-col gap-1.5">
                          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <span>AI Study Checkpoints</span>
                            <span>
                              {
                                checkpointsMap[item.id].filter(
                                  (cp) => cp.completed,
                                ).length
                              }
                              /{checkpointsMap[item.id].length} done
                            </span>
                          </div>
                          <ul className="flex flex-col gap-1">
                            {checkpointsMap[item.id].map((cp) => (
                              <li key={cp.id}>
                                <label className="flex items-start gap-2 text-xs text-slate-800 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={cp.completed}
                                    onChange={() =>
                                      handleToggleCheckpoint(item.id, cp.id)
                                    }
                                    className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                                  />
                                  <span
                                    className={
                                      cp.completed
                                        ? "line-through text-slate-400 flex-1"
                                        : "flex-1"
                                    }
                                  >
                                    {cp.label}
                                  </span>
                                  <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                                    {formatDuration(cp.estimatedMinutes)}
                                  </span>
                                </label>
                              </li>
                            ))}
                          </ul>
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
        </>
      )}
    </section>
  );
}
