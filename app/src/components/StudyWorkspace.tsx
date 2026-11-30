"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AssignmentForm } from "@/components/AssignmentForm";
import { AssignmentQueue } from "@/components/AssignmentQueue";
import { FocusTimerPane } from "@/components/FocusTimerPane";
import { updatePaceProfileOnComplete } from "@/lib/calibration";
import { formatDuration } from "@/lib/estimator";
import {
  getAssignmentsSnapshot,
  getPaceProfileSnapshot,
  getServerAssignmentsSnapshot,
  getServerPaceProfileSnapshot,
  saveAssignments,
  savePaceProfile,
  subscribeStorage,
} from "@/lib/storage";
import {
  SHORT_SESSION_ERROR,
  computeElapsedMs,
  getMinutesToLog,
} from "@/lib/timer";
import type { Assignment } from "@/lib/types";

const emptySubscribe = () => () => {};

/**
 * Split-Screen Focus Workspace matching design/mockups/option-2.html.
 * Uses useSyncExternalStore for hydration-safe localStorage access.
 */
export function StudyWorkspace() {
  const hasLoaded = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const assignments = useSyncExternalStore(
    subscribeStorage,
    getAssignmentsSnapshot,
    getServerAssignmentsSnapshot,
  );
  const paceProfile = useSyncExternalStore(
    subscribeStorage,
    getPaceProfileSnapshot,
    getServerPaceProfileSnapshot,
  );

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<
    string | null
  >(null);
  const [isRunning, setIsRunning] = useState(false);
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [accumulatedMs, setAccumulatedMs] = useState(0);
  const [nowMs, setNowMs] = useState(0);
  const [timerError, setTimerError] = useState<string | null>(null);
  const [timerNotice, setTimerNotice] = useState<string | null>(null);
  const [completionNotice, setCompletionNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const intervalId = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (
        timerError &&
        getMinutesToLog(
          computeElapsedMs(accumulatedMs, startedAtMs, true, current),
        ) !== null
      ) {
        setTimerError(null);
      }
    }, 250);
    return () => window.clearInterval(intervalId);
  }, [accumulatedMs, isRunning, startedAtMs, timerError]);

  const selectedAssignment =
    assignments.find(
      (item) => item.id === selectedAssignmentId && item.status === "Active",
    ) ?? null;

  const elapsedMs = computeElapsedMs(
    accumulatedMs,
    startedAtMs,
    isRunning,
    nowMs,
  );

  function handleAddAssignment(newAssignment: Assignment) {
    saveAssignments([newAssignment, ...assignments]);
  }

  function handleSelectAssignment(assignmentId: string) {
    if (
      assignmentId === selectedAssignmentId &&
      (isRunning || elapsedMs > 0)
    ) {
      return;
    }
    const now = Date.now();
    setSelectedAssignmentId(assignmentId);
    setAccumulatedMs(0);
    setStartedAtMs(now);
    setNowMs(now);
    setIsRunning(true);
    setTimerError(null);
    setTimerNotice(null);
  }

  function handleTogglePause() {
    if (!selectedAssignment) {
      return;
    }
    const now = Date.now();
    if (isRunning) {
      setAccumulatedMs(
        computeElapsedMs(accumulatedMs, startedAtMs, true, now),
      );
      setStartedAtMs(null);
      setNowMs(now);
      setIsRunning(false);
    } else {
      setStartedAtMs(now);
      setNowMs(now);
      setIsRunning(true);
      setTimerNotice(null);
    }
  }

  function handleLogSession() {
    if (!selectedAssignment) {
      return;
    }
    const now = Date.now();
    const currentElapsedMs = computeElapsedMs(
      accumulatedMs,
      startedAtMs,
      isRunning,
      now,
    );
    const minutesToLog = getMinutesToLog(currentElapsedMs);

    if (minutesToLog === null) {
      setTimerError(SHORT_SESSION_ERROR);
      return;
    }

    const updatedAssignments = assignments.map((item) =>
      item.id === selectedAssignment.id
        ? { ...item, loggedMinutes: item.loggedMinutes + minutesToLog }
        : item,
    );
    saveAssignments(updatedAssignments);

    setIsRunning(false);
    setStartedAtMs(null);
    setAccumulatedMs(0);
    setNowMs(now);
    setTimerError(null);
    setTimerNotice(
      `Logged ${formatDuration(minutesToLog)} to "${selectedAssignment.title}".`,
    );
  }

  function handleCompleteAssignment(assignmentId: string) {
    const target = assignments.find((item) => item.id === assignmentId);
    if (!target || target.status === "Completed") {
      return;
    }

    const outcome = updatePaceProfileOnComplete(target, paceProfile);
    const updatedAssignments = assignments.map((item) =>
      item.id === assignmentId ? outcome.completedAssignment : item,
    );

    saveAssignments(updatedAssignments);
    savePaceProfile(outcome.updatedProfile);

    if (selectedAssignmentId === assignmentId) {
      setSelectedAssignmentId(null);
      setIsRunning(false);
      setStartedAtMs(null);
      setAccumulatedMs(0);
      setNowMs(0);
      setTimerError(null);
      setTimerNotice(null);
    }

    if (outcome.paceUpdated) {
      const updatedStats = outcome.updatedProfile[target.type];
      setCompletionNotice(
        `Completed "${target.title}" — saved ${updatedStats.multiplier.toFixed(2)}× personal pace for ${target.type}s.`,
      );
    } else {
      setCompletionNotice(
        `Completed "${target.title}" with 0m logged — ${target.type} pace stays at baseline.`,
      );
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="bg-slate-900 text-slate-50 border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Study-Time Estimator
            </h1>
            <p className="text-sm text-slate-300">
              Estimate realistic study hours, time your sessions, and calibrate
              to your personal pace.
            </p>
          </div>
          <span className="text-xs text-slate-400">
            v1 &bull; Saved locally in this browser
          </span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-6 items-start">
        <aside className="lg:sticky lg:top-6 flex flex-col gap-5">
          <FocusTimerPane
            assignment={selectedAssignment}
            isRunning={isRunning}
            elapsedMs={elapsedMs}
            timerError={timerError}
            timerNotice={timerNotice}
            onTogglePause={handleTogglePause}
            onLogSession={handleLogSession}
            onCompleteAssignment={handleCompleteAssignment}
          />

          <AssignmentForm
            paceProfile={paceProfile}
            titleInputRef={titleInputRef}
            onAddAssignment={handleAddAssignment}
          />
        </aside>

        <AssignmentQueue
          assignments={assignments}
          paceProfile={paceProfile}
          hasLoaded={hasLoaded}
          selectedAssignmentId={selectedAssignmentId}
          completionNotice={completionNotice}
          onFocusForm={() => {
            titleInputRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
            titleInputRef.current?.focus();
          }}
          onSelectAssignment={handleSelectAssignment}
          onCompleteAssignment={handleCompleteAssignment}
        />
      </main>
    </div>
  );
}
