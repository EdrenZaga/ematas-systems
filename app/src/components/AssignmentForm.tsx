"use client";

import { useRef, useState, type DragEvent, type FormEvent, type RefObject } from "react";
import {
  AI_CLASSIFIER_ERRORS,
  aiClassifyRequestSchema,
  aiClassifyResponseSchema,
  type AiDifficultyResult,
} from "@/lib/aiDifficulty";
import {
  AI_FILE_ESTIMATE_ERRORS,
  FILE_UPLOAD_ACCEPT,
  aiFileEstimateResponseSchema,
  validateUploadFileMeta,
  type AiFileEstimateResult,
} from "@/lib/aiFileEstimate";
import { BASELINE_MINUTES, DIFFICULTY_MULTIPLIERS } from "@/lib/constants";
import {
  calculateEstimate,
  formatDuration,
  formatHours,
  validateAssignmentInput,
} from "@/lib/estimator";
import type {
  CreateAssignmentDbInput,
  CreateCourseInput,
} from "@/lib/supabaseData";
import {
  ASSIGNMENT_TYPES,
  DIFFICULTIES,
  type AssignmentType,
  type Course,
  type Difficulty,
  type PaceProfile,
} from "@/lib/types";

interface AssignmentFormProps {
  courses: Course[];
  paceProfile: PaceProfile;
  titleInputRef?: RefObject<HTMLInputElement | null>;
  onAddCourse: (input: CreateCourseInput) => Promise<Course>;
  onAddAssignment: (input: CreateAssignmentDbInput) => Promise<void>;
}

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  Low: "Low (-25%)",
  Medium: "Medium (Baseline)",
  High: "High (+50% vs Medium)",
};

const TERM_SEASONS = ["Fall", "Spring", "Summer"] as const;

/**
 * Form for selecting/creating a course and adding an assignment to Supabase.
 */
export function AssignmentForm({
  courses,
  paceProfile,
  titleInputRef,
  onAddCourse,
  onAddAssignment,
}: AssignmentFormProps) {
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [termSeason, setTermSeason] = useState<string>("Fall");
  const [termYear, setTermYear] = useState<number>(new Date().getFullYear());
  const [savingCourse, setSavingCourse] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<AssignmentType>("Problem Set");
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const [dueDate, setDueDate] = useState("");
  const [classifying, setClassifying] = useState(false);
  const [aiResult, setAiResult] = useState<AiDifficultyResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [estimatingFile, setEstimatingFile] = useState(false);
  const [fileEstimateResult, setFileEstimateResult] =
    useState<AiFileEstimateResult | null>(null);
  const [fileEstimateError, setFileEstimateError] = useState<string | null>(
    null,
  );
  const [useAiFileMinutes, setUseAiFileMinutes] = useState(false);
  const [aiMinutesInput, setAiMinutesInput] = useState("");
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastEstimateNotice, setLastEstimateNotice] = useState<string | null>(
    null,
  );

  const effectiveCourseId =
    courses.some((c) => c.id === selectedCourseId)
      ? selectedCourseId
      : (courses[0]?.id ?? "");

  const preview = calculateEstimate({ type, difficulty, paceProfile });
  const parsedAiMinutes = Math.round(Number(aiMinutesInput));
  const hasValidAiMinutes =
    Number.isFinite(parsedAiMinutes) &&
    parsedAiMinutes >= 10 &&
    parsedAiMinutes <= 2400;
  const effectiveEstimatedMinutes =
    useAiFileMinutes && hasValidAiMinutes
      ? parsedAiMinutes
      : preview.estimatedMinutes;

  async function handleCreateCourse() {
    if (!courseCode.trim() || !courseName.trim()) {
      setError("Enter both a course code (e.g. BMIS 301) and course name.");
      return;
    }

    setSavingCourse(true);
    setError(null);
    try {
      const created = await onAddCourse({
        code: courseCode,
        name: courseName,
        termSeason,
        termYear,
      });
      setSelectedCourseId(created.id);
      setCourseCode("");
      setCourseName("");
      setShowNewCourse(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save the course.",
      );
    } finally {
      setSavingCourse(false);
    }
  }

  async function handleClassifyWithAi() {
    const validatedInput = aiClassifyRequestSchema.safeParse({ description });
    if (!validatedInput.success) {
      setAiError(
        validatedInput.error.issues[0]?.message ??
          AI_CLASSIFIER_ERRORS.INVALID_REQUEST_BODY,
      );
      setAiResult(null);
      return;
    }

    setClassifying(true);
    setAiError(null);

    try {
      const response = await fetch("/api/ai-classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validatedInput.data),
      });

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        const message =
          payload &&
          typeof payload === "object" &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : AI_CLASSIFIER_ERRORS.API_FAILURE;
        setAiError(message);
        setAiResult(null);
        return;
      }

      const parsedResult = aiClassifyResponseSchema.safeParse(payload);
      if (!parsedResult.success) {
        setAiError(AI_CLASSIFIER_ERRORS.INVALID_SCHEMA);
        setAiResult(null);
        return;
      }

      setAiResult(parsedResult.data);
      if (parsedResult.data.difficulty !== "Off-Topic") {
        setDifficulty(parsedResult.data.difficulty);
      }
    } catch {
      setAiError(AI_CLASSIFIER_ERRORS.API_FAILURE);
      setAiResult(null);
    } finally {
      setClassifying(false);
    }
  }

  async function handleEstimateFromFile(file: File) {
    const metaCheck = validateUploadFileMeta({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    });

    if (!metaCheck.ok) {
      setFileEstimateError(metaCheck.error);
      setFileEstimateResult(null);
      return;
    }

    setSelectedFile(file);
    setEstimatingFile(true);
    setFileEstimateError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (description.trim()) {
        formData.append("notes", description.trim());
      }

      const response = await fetch("/api/ai-estimate-file", {
        method: "POST",
        body: formData,
      });

      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        const message =
          payload &&
          typeof payload === "object" &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : AI_FILE_ESTIMATE_ERRORS.API_FAILURE;
        setFileEstimateError(message);
        setFileEstimateResult(null);
        return;
      }

      const parsedResult = aiFileEstimateResponseSchema.safeParse(payload);
      if (!parsedResult.success) {
        setFileEstimateError(AI_FILE_ESTIMATE_ERRORS.INVALID_SCHEMA);
        setFileEstimateResult(null);
        return;
      }

      setFileEstimateResult(parsedResult.data);
      if (!parsedResult.data.isOffTopic) {
        if (!title.trim()) {
          setTitle(parsedResult.data.title);
        }
        setType(parsedResult.data.type);
        setDifficulty(parsedResult.data.difficulty);
        setAiMinutesInput(String(parsedResult.data.estimatedMinutes));
        setUseAiFileMinutes(true);
      }
    } catch {
      setFileEstimateError(AI_FILE_ESTIMATE_ERRORS.API_FAILURE);
      setFileEstimateResult(null);
    } finally {
      setEstimatingFile(false);
    }
  }

  function handleClearUploadedFile() {
    setSelectedFile(null);
    setFileEstimateResult(null);
    setFileEstimateError(null);
    setUseAiFileMinutes(false);
    setAiMinutesInput("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleFileDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDraggingFile(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) {
      void handleEstimateFromFile(dropped);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!effectiveCourseId) {
      setError("Add and select a course before adding an assignment.");
      setLastEstimateNotice(null);
      setShowNewCourse(true);
      return;
    }

    const validation = validateAssignmentInput({ title, dueDate });
    if (!validation.valid) {
      setError(validation.error);
      setLastEstimateNotice(null);
      return;
    }

    const trimmedTitle = title.trim();

    setSavingAssignment(true);
    setError(null);

    try {
      await onAddAssignment({
        courseId: effectiveCourseId,
        title: trimmedTitle,
        dueDate,
        materialDensity: difficulty,
        estimatedMinutes: effectiveEstimatedMinutes,
      });

      setLastEstimateNotice(
        `Added "${trimmedTitle}" — estimated ${formatHours(effectiveEstimatedMinutes)} (${formatDuration(effectiveEstimatedMinutes)}).`,
      );
      setTitle("");
      setDescription("");
      setAiResult(null);
      setAiError(null);
      handleClearUploadedFile();
      setDueDate("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save the assignment.",
      );
      setLastEstimateNotice(null);
    } finally {
      setSavingAssignment(false);
    }
  }

  const isCourseFormVisible = showNewCourse || courses.length === 0;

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
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="assignment-course"
              className="block text-xs font-semibold text-slate-600"
            >
              Course
            </label>
            <button
              type="button"
              onClick={() => {
                setShowNewCourse((prev) => !prev);
                setError(null);
              }}
              className="text-[11px] font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              {isCourseFormVisible && courses.length > 0
                ? "Cancel"
                : "+ New Course"}
            </button>
          </div>

          {courses.length > 0 && (
            <select
              id="assignment-course"
              value={effectiveCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                if (error) setError(null);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} &mdash; {course.name} ({course.termSeason}{" "}
                  {course.termYear})
                </option>
              ))}
            </select>
          )}

          {isCourseFormVisible && (
            <div className="mt-2 rounded-lg bg-slate-50 border border-slate-200 p-3 flex flex-col gap-2">
              <p className="text-[11px] font-semibold text-slate-700">
                Add a Course
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="Course code"
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="Code (e.g. BMIS 301)"
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <input
                  type="text"
                  aria-label="Course name"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="Course name"
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Term season"
                  value={termSeason}
                  onChange={(e) => setTermSeason(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {TERM_SEASONS.map((season) => (
                    <option key={season} value={season}>
                      {season}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Term year"
                  min={2020}
                  max={2100}
                  value={termYear}
                  onChange={(e) =>
                    setTermYear(Number(e.target.value) || new Date().getFullYear())
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <button
                type="button"
                disabled={savingCourse}
                onClick={() => void handleCreateCourse()}
                className="rounded-md bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white py-1.5 px-3 text-xs font-semibold transition-colors cursor-pointer"
              >
                {savingCourse ? "Saving Course..." : "Save Course"}
              </button>
            </div>
          )}
        </div>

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

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="assignment-file-upload"
              className="block text-xs font-semibold text-slate-600"
            >
              Upload Assignment File (AI Time Estimate)
            </label>
            {selectedFile && (
              <button
                type="button"
                onClick={handleClearUploadedFile}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                Clear file
              </button>
            )}
          </div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleFileDrop}
            className={
              isDraggingFile
                ? "rounded-lg border-2 border-dashed border-teal-600 bg-teal-50/70 px-3 py-3 text-center transition-colors"
                : "rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3 py-3 text-center transition-colors"
            }
          >
            <input
              ref={fileInputRef}
              id="assignment-file-upload"
              type="file"
              accept={FILE_UPLOAD_ACCEPT}
              disabled={estimatingFile}
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) {
                  void handleEstimateFromFile(chosen);
                }
              }}
              className="sr-only"
            />
            <div className="flex flex-col items-center gap-1.5">
              <p className="text-xs text-slate-600">
                {estimatingFile
                  ? `Analyzing "${selectedFile?.name ?? "file"}"...`
                  : selectedFile
                    ? `Selected: ${selectedFile.name}`
                    : "Drop a syllabus, rubric, or screenshot here"}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={estimatingFile}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-md border border-teal-700 bg-white hover:bg-teal-50 disabled:opacity-60 px-2.5 py-1 text-[11px] font-semibold text-teal-800 transition-colors cursor-pointer"
                >
                  {estimatingFile
                    ? "Judging time..."
                    : selectedFile
                      ? "Choose another file"
                      : "Upload File"}
                </button>
                {selectedFile && !estimatingFile && (
                  <button
                    type="button"
                    onClick={() => void handleEstimateFromFile(selectedFile)}
                    className="rounded-md border border-slate-300 bg-white hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer"
                  >
                    Re-analyze
                  </button>
                )}
              </div>
              <p className="text-[10px] text-slate-400">
                PDF, PNG/JPG/WebP, or .txt/.md/.csv (max 4 MB)
              </p>
            </div>
          </div>
          {fileEstimateError && (
            <div
              role="alert"
              className="mt-1.5 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700"
            >
              {fileEstimateError}
            </div>
          )}
          {fileEstimateResult && !fileEstimateError && (
            <div
              role="status"
              className={
                fileEstimateResult.isOffTopic
                  ? "mt-1.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900"
                  : "mt-1.5 rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 text-xs text-teal-900"
              }
            >
              <span className="font-semibold">
                {fileEstimateResult.isOffTopic
                  ? "Off-Topic Upload:"
                  : `AI File Estimate (${formatHours(fileEstimateResult.estimatedMinutes)} · ${fileEstimateResult.type} · ${fileEstimateResult.difficulty}):`}
              </span>{" "}
              {fileEstimateResult.reason}
              {fileEstimateResult.isOffTopic
                ? " Enter assignment details manually below."
                : ""}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="assignment-description"
              className="block text-xs font-semibold text-slate-600"
            >
              Description (optional for AI classification)
            </label>
            <button
              type="button"
              disabled={classifying}
              onClick={() => void handleClassifyWithAi()}
              className="rounded-md border border-teal-700 bg-teal-50 hover:bg-teal-100 disabled:opacity-60 px-2.5 py-1 text-[11px] font-semibold text-teal-800 transition-colors cursor-pointer"
            >
              {classifying ? "Classifying..." : "Classify with AI"}
            </button>
          </div>
          <textarea
            id="assignment-description"
            rows={2}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (aiError) setAiError(null);
            }}
            placeholder="Paste syllabus details, prompt instructions, or workload notes..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
          />
          {aiError && (
            <div
              role="alert"
              className="mt-1.5 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700"
            >
              {aiError}
            </div>
          )}
          {aiResult && !aiError && (
            <div
              role="status"
              className={
                aiResult.difficulty === "Off-Topic"
                  ? "mt-1.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900"
                  : "mt-1.5 rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 text-xs text-teal-900"
              }
            >
              <span className="font-semibold">
                {aiResult.difficulty === "Off-Topic"
                  ? "Off-Topic:"
                  : `AI suggested ${aiResult.difficulty}:`}
              </span>{" "}
              {aiResult.reason}
              {aiResult.difficulty === "Off-Topic"
                ? " Select Material Density manually below."
                : ""}
            </div>
          )}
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
              Material Density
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

        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs text-slate-700">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-600">Preview estimate:</span>
            <span className="font-bold text-sm text-slate-900">
              {formatHours(effectiveEstimatedMinutes)} (
              {formatDuration(effectiveEstimatedMinutes)})
            </span>
          </div>
          {fileEstimateResult && !fileEstimateResult.isOffTopic && (
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              {useAiFileMinutes ? (
                <label className="flex items-center gap-1.5 text-[11px] text-teal-900 font-medium">
                  AI judged minutes:
                  <input
                    type="number"
                    min={10}
                    max={2400}
                    value={aiMinutesInput}
                    onChange={(e) => setAiMinutesInput(e.target.value)}
                    className="w-20 rounded border border-teal-300 bg-white px-2 py-0.5 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </label>
              ) : (
                <span className="text-[11px] text-slate-500">
                  Using app formula instead of AI file estimate.
                </span>
              )}
              <button
                type="button"
                onClick={() => setUseAiFileMinutes((prev) => !prev)}
                className="text-[11px] font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                {useAiFileMinutes ? "Switch to app formula" : "Use AI file time"}
              </button>
            </div>
          )}
          {!useAiFileMinutes && (
            <>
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
            </>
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
          disabled={savingAssignment}
          className="w-full rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white py-2.5 px-4 text-sm font-semibold transition-colors cursor-pointer"
        >
          {savingAssignment ? "Saving..." : "Estimate & Save"}
        </button>
      </form>
    </section>
  );
}
