"use client";

import { formatDuration, formatHours } from "@/lib/estimator";
import { formatClock } from "@/lib/timer";
import type { Assignment } from "@/lib/types";

interface FocusTimerPaneProps {
  assignment: Assignment | null;
  isRunning: boolean;
  elapsedMs: number;
  timerError: string | null;
  timerNotice: string | null;
  onTogglePause: () => void;
  onLogSession: () => void;
  onCompleteAssignment: (assignmentId: string) => void;
}

/**
 * Sticky dark Focus Timer Studio in the left pane (S2 AC 1-3 & S3 AC 1).
 */
export function FocusTimerPane({
  assignment,
  isRunning,
  elapsedMs,
  timerError,
  timerNotice,
  onTogglePause,
  onLogSession,
  onCompleteAssignment,
}: FocusTimerPaneProps) {
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const progressPct = assignment
    ? Math.min(
        100,
        Math.round(
          (assignment.loggedMinutes / Math.max(1, assignment.estimatedMinutes)) *
            100,
        ),
      )
    : 0;

  const pauseButtonLabel = isRunning
    ? "Pause"
    : elapsedMs > 0
      ? "Resume"
      : "Start Timer";

  return (
    <section
      aria-label="Active Study Session"
      className="bg-slate-900 text-slate-50 rounded-xl p-6 shadow-lg"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] uppercase tracking-wider font-bold text-teal-300">
          Active Study Session
        </span>
        {assignment && (
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              isRunning
                ? "bg-teal-500/20 text-teal-300"
                : "bg-slate-800 text-slate-300"
            }`}
          >
            {isRunning ? "Running" : elapsedMs > 0 ? "Paused" : "Ready"}
          </span>
        )}
      </div>

      {assignment ? (
        <>
          <h2 className="text-lg font-semibold mt-2">{assignment.title}</h2>
          <p className="text-sm text-slate-300 mt-1">
            {assignment.courseCode ?? assignment.type} &bull;{" "}
            {assignment.difficulty} &bull; Due {assignment.dueDate}
          </p>

          <div
            aria-live="off"
            className="mt-4 rounded-lg bg-white/5 border border-white/15 py-4 px-3 text-center font-mono text-4xl font-bold tracking-wide text-slate-100 tabular-nums"
          >
            {formatClock(elapsedSeconds)}
          </div>

          <div className="mt-4 text-xs text-slate-300">
            <div className="flex justify-between">
              <span>Logged: {formatDuration(assignment.loggedMinutes)}</span>
              <span>
                Est: {formatHours(assignment.estimatedMinutes)} (
                {formatDuration(assignment.estimatedMinutes)})
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Focus session progress"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-1.5 h-2 rounded-full bg-slate-800 overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-teal-400 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onTogglePause}
              className="rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-50 py-2.5 px-3 text-sm font-semibold transition-colors cursor-pointer"
            >
              {pauseButtonLabel}
            </button>
            <button
              type="button"
              onClick={onLogSession}
              className="rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 py-2.5 px-3 text-sm font-semibold transition-colors cursor-pointer"
            >
              Log Session
            </button>
          </div>

          <button
            type="button"
            onClick={() => onCompleteAssignment(assignment.id)}
            className="mt-2.5 w-full rounded-lg border border-slate-600 hover:border-teal-400 hover:text-teal-300 text-slate-200 py-2 px-3 text-sm font-semibold transition-colors cursor-pointer"
          >
            Mark Assignment Complete
          </button>

          {timerError && (
            <div
              role="alert"
              className="mt-3 rounded-lg bg-rose-950/70 border border-rose-500/40 px-3 py-2 text-xs font-medium text-rose-200 text-center"
            >
              {timerError}
            </div>
          )}

          {timerNotice && !timerError && (
            <div
              role="status"
              className="mt-3 rounded-lg bg-emerald-950/70 border border-emerald-500/40 px-3 py-2 text-xs font-medium text-emerald-200 text-center"
            >
              {timerNotice}
            </div>
          )}
        </>
      ) : (
        <>
          <h2 className="text-lg font-semibold mt-2">
            No active assignment selected
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Click Start Timer on any assignment on the right to begin timing
            your study session.
          </p>

          <div className="mt-4 rounded-lg bg-white/5 border border-white/15 py-4 px-3 text-center font-mono text-4xl font-bold tracking-wide text-slate-200">
            00:00:00
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled
              className="rounded-lg bg-slate-700/60 text-slate-400 py-2.5 px-3 text-sm font-semibold cursor-not-allowed"
            >
              Pause
            </button>
            <button
              type="button"
              disabled
              className="rounded-lg bg-teal-500/30 text-teal-200/60 py-2.5 px-3 text-sm font-semibold cursor-not-allowed"
            >
              Log Session
            </button>
          </div>
          <p className="mt-2.5 text-xs text-slate-400 text-center">
            Step 1: Add an assignment below. Step 2: Click{" "}
            <strong className="text-slate-200">Start Timer</strong> on a task to
            enable Pause and Log Session.
          </p>
        </>
      )}
    </section>
  );
}
