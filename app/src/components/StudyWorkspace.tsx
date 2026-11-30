"use client";

import { useSyncExternalStore } from "react";
import { AssignmentForm } from "@/components/AssignmentForm";
import { formatDuration, formatHours } from "@/lib/estimator";
import {
  getAssignmentsSnapshot,
  getPaceProfileSnapshot,
  getServerAssignmentsSnapshot,
  getServerPaceProfileSnapshot,
  saveAssignments,
  subscribeStorage,
} from "@/lib/storage";
import { ASSIGNMENT_TYPES, type Assignment } from "@/lib/types";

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
            <h2 className="text-lg font-semibold mt-2">
              No active assignment selected
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Add an assignment and click Start Timer to track your study
              session here.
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
          </section>

          <AssignmentForm
            paceProfile={paceProfile}
            onAddAssignment={handleAddAssignment}
          />
        </aside>

        {/* Right Pane: Assignment Queue & Empty State */}
        <section aria-label="Assignment Queue" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900">
              Assignment Queue
            </h2>
            <div className="flex flex-wrap gap-2">
              {ASSIGNMENT_TYPES.map((type) => {
                const stats = paceProfile[type];
                const label =
                  stats.completedCount > 0
                    ? `${stats.multiplier.toFixed(2)}×`
                    : "Baseline";
                return (
                  <span
                    key={type}
                    className="text-xs font-semibold bg-white border border-slate-300 rounded-full px-3 py-1 text-slate-700"
                  >
                    {type}: {label}
                  </span>
                );
              })}
            </div>
          </div>

          {!hasLoaded ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              Loading your saved assignments...
            </div>
          ) : assignments.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-slate-300 rounded-xl p-10 text-center">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-teal-50 text-teal-700 font-bold text-lg mb-3">
                +
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Add your first assignment
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto mt-1.5">
                You don&apos;t have any assignments saved yet. Enter an
                assignment&apos;s title, type, difficulty, and due date on the
                left to get a realistic study-time estimate.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {assignments.map((item) => (
                <article
                  key={item.id}
                  className="bg-white border border-slate-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5 text-[11px] font-semibold">
                      <span className="bg-slate-200 text-slate-800 px-2 py-0.5 rounded-md">
                        {item.type}
                      </span>
                      <span className="bg-slate-200 text-slate-800 px-2 py-0.5 rounded-md">
                        {item.difficulty}
                      </span>
                      {item.isCalibrated && (
                        <span className="bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 rounded-full">
                          Adjusted based on your past pace
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600">
                      Due {item.dueDate} &bull; Estimated{" "}
                      <strong>{formatHours(item.estimatedMinutes)}</strong> (
                      {formatDuration(item.estimatedMinutes)})
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    Timer &amp; progress bar coming in Task 7–8
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
