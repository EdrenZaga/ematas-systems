"use client";

import { useState, useSyncExternalStore } from "react";
import { AssignmentForm } from "@/components/AssignmentForm";
import { AssignmentQueue } from "@/components/AssignmentQueue";
import { formatDuration, formatHours } from "@/lib/estimator";
import {
  getAssignmentsSnapshot,
  getPaceProfileSnapshot,
  getServerAssignmentsSnapshot,
  getServerPaceProfileSnapshot,
  saveAssignments,
  subscribeStorage,
} from "@/lib/storage";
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
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<
    string | null
  >(null);

  const selectedAssignment =
    assignments.find(
      (item) => item.id === selectedAssignmentId && item.status === "Active",
    ) ?? null;

  const selectedProgressPct = selectedAssignment
    ? Math.min(
        100,
        Math.round(
          (selectedAssignment.loggedMinutes /
            Math.max(1, selectedAssignment.estimatedMinutes)) *
            100,
        ),
      )
    : 0;

  function handleAddAssignment(newAssignment: Assignment) {
    saveAssignments([newAssignment, ...assignments]);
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
          <span className="text-xs font-medium bg-slate-800 text-teal-300 px-3 py-1 rounded-full border border-slate-700">
            Split-Screen Focus Workspace
          </span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-6 items-start">
        {/* Left Pane: Sticky Focus Studio & Estimator */}
        <aside className="lg:sticky lg:top-6 flex flex-col gap-5">
          <section
            aria-label="Active Study Session"
            className="bg-slate-900 text-slate-50 rounded-xl p-6 shadow-lg"
          >
            <div className="text-[11px] uppercase tracking-wider font-bold text-teal-300">
              Active Study Session
            </div>
            {selectedAssignment ? (
              <>
                <h2 className="text-lg font-semibold mt-2">
                  {selectedAssignment.title}
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  {selectedAssignment.type} &bull; {selectedAssignment.difficulty}{" "}
                  &bull; Due {selectedAssignment.dueDate}
                </p>

                <div className="mt-4 rounded-lg bg-white/5 border border-white/15 py-4 px-3 text-center font-mono text-4xl font-bold tracking-wide text-slate-100">
                  00:00:00
                </div>

                <div className="mt-4 text-xs text-slate-300">
                  <div className="flex justify-between">
                    <span>
                      Logged: {formatDuration(selectedAssignment.loggedMinutes)}
                    </span>
                    <span>
                      Est: {formatHours(selectedAssignment.estimatedMinutes)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-400 transition-all"
                      style={{ width: `${selectedProgressPct}%` }}
                    />
                  </div>
                </div>

                <p className="mt-3 text-xs text-teal-200/80 text-center">
                  Live timer ticking, Pause, and Log Session controls will be
                  activated in Task 8.
                </p>
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold mt-2">
                  No active assignment selected
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  Click Start Timer on any assignment on the right to load it
                  into your focus studio.
                </p>

                <div className="mt-4 rounded-lg bg-white/5 border border-white/15 py-4 px-3 text-center font-mono text-4xl font-bold tracking-wide text-slate-200">
                  00:00:00
                </div>
              </>
            )}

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
          </section>

          <AssignmentForm
            paceProfile={paceProfile}
            onAddAssignment={handleAddAssignment}
          />
        </aside>

        <AssignmentQueue
          assignments={assignments}
          paceProfile={paceProfile}
          hasLoaded={hasLoaded}
          selectedAssignmentId={selectedAssignmentId}
          onSelectAssignment={setSelectedAssignmentId}
        />
      </main>
    </div>
  );
}
