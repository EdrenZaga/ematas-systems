"use client";

import { useState, type FormEvent, type RefObject } from "react";
import { BASELINE_MINUTES, DIFFICULTY_MULTIPLIERS } from "@/lib/constants";
import {
  calculateEstimate,
  formatDuration,
  formatHours,
  validateAssignmentInput,
} from "@/lib/estimator";
import {
  ASSIGNMENT_TYPES,
  DIFFICULTIES,
  type Assignment,
  type AssignmentType,
  type Difficulty,
  type PaceProfile,
} from "@/lib/types";

interface AssignmentFormProps {
  paceProfile: PaceProfile;
  titleInputRef?: RefObject<HTMLInputElement | null>;
  onAddAssignment: (assignment: Assignment) => void;
}

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  Low: "Low (-25%)",
  Medium: "Medium (Baseline)",
  High: "High (+50% vs Medium)",
};

function createAssignmentId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Form for adding a new assignment and calculating its study-time estimate (S1 & S3).
 */
export function AssignmentForm({
  paceProfile,
  titleInputRef,
  onAddAssignment,
}: AssignmentFormProps) {
  const [title, setTitle] = useState("");
  const [type, setType] = useState<AssignmentType>("Problem Set");
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lastEstimateNotice, setLastEstimateNotice] = useState<string | null>(
    null,
  );

  const preview = calculateEstimate({ type, difficulty, paceProfile });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validation = validateAssignmentInput({ title, dueDate });
    if (!validation.valid) {
      setError(validation.error);
      setLastEstimateNotice(null);
      return;
    }

    const estimate = calculateEstimate({ type, difficulty, paceProfile });
    const trimmedTitle = title.trim();

    const newAssignment: Assignment = {
      id: createAssignmentId(),
      title: trimmedTitle,
      type,
      difficulty,
      dueDate,
      estimatedMinutes: estimate.estimatedMinutes,
      loggedMinutes: 0,
      status: "Active",
      isCalibrated: estimate.isCalibrated,
    };

    onAddAssignment(newAssignment);
    setError(null);
    setLastEstimateNotice(
      `Added "${trimmedTitle}" — estimated ${formatHours(estimate.estimatedMinutes)} (${formatDuration(estimate.estimatedMinutes)}).`,
    );
    setTitle("");
    setDueDate("");
  }

  return (
    <section
      aria-label="Estimate New Assignment"
      className="bg-white border border-slate-300 rounded-xl p-5 shadow-xs"
    >
      <h2 className="text-base font-bold text-slate-900">
        Estimate New Assignment
      </h2>

      <form onSubmit={handleSubmit} noValidate className="mt-3 flex flex-col gap-3">
        <div>
          <label
            htmlFor="assignment-title"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            Title
          </label>
          <input
            ref={titleInputRef}
            id="assignment-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g., BMIS 301 ERD Lab"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="assignment-type"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Type
            </label>
            <select
              id="assignment-type"
              value={type}
              onChange={(e) => setType(e.target.value as AssignmentType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {ASSIGNMENT_TYPES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="assignment-difficulty"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Difficulty
            </label>
            <select
              id="assignment-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {DIFFICULTIES.map((level) => (
                <option key={level} value={level}>
                  {DIFFICULTY_LABELS[level]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="assignment-due-date"
            className="block text-xs font-semibold text-slate-600 mb-1"
          >
            Due Date
          </label>
          <input
            id="assignment-due-date"
            type="date"
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              if (error) setError(null);
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        {/* Live estimate preview + calibration indicator (S1 AC 3 & S3 AC 2/3) */}
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs text-slate-700">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-600">Preview estimate:</span>
            <span className="font-bold text-sm text-slate-900">
              {formatHours(preview.estimatedMinutes)} (
              {formatDuration(preview.estimatedMinutes)})
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            How it&apos;s calculated: {formatHours(BASELINE_MINUTES[type])} (
            {type} baseline) &times;{" "}
            {DIFFICULTY_MULTIPLIERS[difficulty].toFixed(2)} ({difficulty})
            {preview.isCalibrated
              ? ` × ${preview.appliedMultiplier.toFixed(2)} (your pace)`
              : ""}
          </p>
          {preview.isCalibrated && (
            <div className="mt-1.5 inline-block rounded-full bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 text-[11px] font-semibold">
              Adjusted based on your past pace ({preview.appliedMultiplier.toFixed(2)}&times;)
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {lastEstimateNotice && !error && (
          <div
            role="status"
            className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-800"
          >
            {lastEstimateNotice}
          </div>
        )}

        <button
          type="submit"
          className="w-full rounded-lg bg-teal-700 hover:bg-teal-800 text-white py-2.5 px-4 text-sm font-semibold transition-colors cursor-pointer"
        >
          Estimate
        </button>
      </form>
    </section>
  );
}
