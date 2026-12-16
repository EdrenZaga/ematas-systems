# User Stories & Acceptance Criteria

---

## v1 Core Stories (Sprint 1)

### S1 (FR-1): Add an assignment and get a realistic study-time estimate
As a **college student**, I want **to enter an assignment's type, due date, and difficulty** so that **I get a realistic time estimate instead of guessing and cramming last minute**.

Acceptance criteria:
- WHEN the student enters a title, selects an assignment type (e.g., Reading, Problem Set, Essay, Exam), sets a due date, and clicks "Estimate" (or "Estimate & Save") THE SYSTEM SHALL calculate and display an estimated total hours needed and add the task to the dashboard.
- WHEN the title is empty or the due date is in the past THE SYSTEM SHALL prevent saving and show an inline error: "Enter a title and a future due date."
- IF the student selects "High" difficulty THE SYSTEM SHALL increase the base estimate by 50% compared to "Medium".

### S2 (FR-2): Track actual study time with a built-in timer
As a **college student**, I want **to run a study timer attached to a specific assignment** so that **the app records how long I actually take and compares it to my estimate**.

Acceptance criteria:
- WHEN the student clicks "Start Timer" on an assignment THE SYSTEM SHALL count up in real time and show a "Pause" and "Log Session" button.
- WHEN the student clicks "Log Session" THE SYSTEM SHALL add the elapsed minutes to the assignment's logged time and update the progress bar.
- WHEN the student clicks "Log Session" with less than 1 minute elapsed THE SYSTEM SHALL NOT log a 0-minute session and SHALL show "Study at least 1 minute to log a session."

### S3 (FR-3): Calibrate future estimates from past sessions
As a **college student**, I want **my future estimates to adjust based on my actual pace** so that **the estimator gets more accurate for how I personally study**.

Acceptance criteria:
- WHEN the student marks an assignment as "Complete" THE SYSTEM SHALL compare actual logged time to estimated time and save a personal pace multiplier for that assignment type.
- WHEN the student creates a new assignment of that same type THE SYSTEM SHALL apply their saved pace multiplier and display a note (e.g., "Adjusted based on your past pace" or the active pace pill).
- IF no assignments of that type have been completed yet THE SYSTEM SHALL use the default baseline estimate without a calibration badge.

---

## Sprint 2 / v2 Stories

### S4 (Sprint 2): Classify assignment difficulty with AI
As a **college student**, I want **to paste an assignment description and let AI suggest its Material Density** so that **I do not under- or over-estimate unfamiliar assignments**.

Acceptance criteria:
- WHEN the student enters a non-empty description (1–2,000 characters) and clicks "Classify with AI" THE SYSTEM SHALL send the description to `POST /api/ai-classify` and validate the response against `{ difficulty: "Low" | "Medium" | "High" | "Off-Topic", reason: string }`.
- WHEN the AI returns `"Low"`, `"Medium"`, or `"High"` THE SYSTEM SHALL auto-select that Material Density in the form and display the brief reason while allowing the student to override the dropdown manually.
- WHEN the AI returns `"Off-Topic"` (including prompt-injection attempts) THE SYSTEM SHALL NOT overwrite the Material Density dropdown and SHALL display an inline notice asking the student to select Material Density manually.
- WHEN the description is blank, the `GEMINI_API_KEY` is missing (`503`), or the upstream API/schema fails (`502`) THE SYSTEM SHALL display a clear inline error alert and leave manual selection unblocked.

### S5 (Sprint 2): Estimate study time from an uploaded assignment file
As a **college student**, I want **to upload or drop a syllabus excerpt, rubric, or assignment screenshot** so that **AI extracts the task details and suggests a realistic time estimate automatically**.

Acceptance criteria:
- WHEN the student drops or selects a supported file (`.pdf`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.txt`, `.md`, `.csv`, `<= 4 MB`, non-empty) THE SYSTEM SHALL upload it to `POST /api/ai-estimate-file` and validate the JSON response (`title`, `type`, `difficulty`, `estimatedMinutes`, `isOffTopic`, `reason`).
- WHEN the uploaded file is empty, exceeds 4 MB, or has an unsupported extension/MIME type THE SYSTEM SHALL reject the file immediately with an inline error before calling Gemini.
- WHEN the response has `isOffTopic: false` THE SYSTEM SHALL pre-fill the title (if blank), type, Material Density, and editable AI judged minutes (`10–2400`) while offering a one-click toggle ("Switch to app formula" / "Use AI file time").
- WHEN the response has `isOffTopic: true` or the API fails THE SYSTEM SHALL leave manual form values intact and show an inline warning or error message.

### S6 (Sprint 2): Apply granular personal pace multipliers across courses and types
As a **college student**, I want **my personal pace multiplier to reflect how fast I work in each specific course and assignment type** so that **estimates stay accurate even when one class is harder than another**.

Acceptance criteria:
- WHEN deriving `DetailedPaceProfile` from completed assignments with `loggedMinutes > 0` and `estimatedMinutes > 0` THE SYSTEM SHALL compute clamped multipliers (`0.40×` to `3.00×`) for `byCourseAndType`, `byCourse`, `byType`, and `global`.
- WHEN calculating a new assignment estimate THE SYSTEM SHALL apply the first available multiplier in precedence order: `course + type` -> `course` -> `type` -> `global` -> `Baseline (1.00×)`.
- WHEN a completed assignment has `0` logged minutes THE SYSTEM SHALL exclude it from pace calibration so untracked completions never collapse multipliers.
- WHEN the preview renders in `AssignmentForm` THE SYSTEM SHALL display the calibration source label, applied multiplier, and sample count (or the `Baseline (1.00×)` message when uncalibrated).

### S7 (Sprint 2): Track Estimated vs. Actual accuracy and breakdowns
As a **college student**, I want **to see how my actual study time compares to my original estimates across courses and assignment types** so that **I can spot where I consistently underestimate**.

Acceptance criteria:
- WHEN at least one completed assignment has `loggedMinutes > 0` and `estimatedMinutes > 0` THE SYSTEM SHALL render the **Estimated vs. Actual** summary card in `AssignmentQueue` with total actual vs. estimated time, average accuracy percentage, and overall delta percentage (`+X% over est.`, `-X% faster`, or `On target (0%)`).
- WHEN tracked completed assignments exist THE SYSTEM SHALL display **By Course** and **By Type** delta breakdowns sorted by sample count and show per-card delta badges on Completed assignments.
- IF no completed assignments have logged minutes > 0 THE SYSTEM SHALL hide the Estimated vs. Actual card until tracked completions exist.

### S8 (Sprint 2): Log study time manually without running the live timer
As a **college student**, I want **to manually log study minutes and a date on any assignment** so that **time I spent studying offline or forgot to time is still counted toward progress and calibration**.

Acceptance criteria:
- WHEN the student clicks "+ Log Time" on an Active or Completed assignment card THE SYSTEM SHALL open an inline form with Study Date (defaulting to today) and Minutes Spent (`1–1440`).
- WHEN the student submits a valid date and `minutes >= 1` THE SYSTEM SHALL insert a completed `study_sessions` row in Supabase, refresh the assignment's `loggedMinutes` and progress bar, and display a confirmation notice.
- WHEN the student enters fewer than `1` minute or omits the date THE SYSTEM SHALL block submission and display `"Enter at least 1 minute and a valid date."`.

### S9 (Sprint 2): Persist courses, assignments, and study sessions per signed-in student
As a **college student**, I want **my courses, assignments, and study sessions saved to a private cloud account** so that **my study plan persists across refreshes and devices**.

Acceptance criteria:
- WHEN an unauthenticated student visits the app THE SYSTEM SHALL display email/password Sign In and Sign Up (`AuthPanel`) alongside `UpcomingHolidaysCard`.
- WHEN a signed-in student creates a course, adds/edits/completes/reopens/deletes an assignment, or logs/plans a study session THE SYSTEM SHALL persist the change in Supabase PostgreSQL (`courses`, `assignments`, `study_sessions`) scoped by `user_id` and enforced by Row-Level Security (`auth.uid() = user_id`).
- WHEN a signed-in student views the workspace THE SYSTEM SHALL fetch upcoming US public holidays via `GET /api/holidays` with timeout (`504`), unreachable (`503`), and bad-payload (`502`) error handling.
