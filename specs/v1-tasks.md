# v1 Build Plan (`specs/v1-tasks.md`)

Build the **Study-Time Estimator** in `app/` using Next.js (App Router, TypeScript), Tailwind CSS, and Vitest, following [specs/v1-spec.md](./v1-spec.md) and [design/mockups/option-2.html](../design/mockups/option-2.html).

> **Workflow per task:** Run `cd app && npm run dev` to check changes in the browser (and `npm test` for unit tests), then commit with:
> `git add . && git commit -m "Complete task X: <short description>"`

---

## [x] Task 1: Initialize Next.js, TypeScript, Tailwind CSS, and Vitest in `app/` (20 min)
- **Satisfies:** Project foundation (`specs/v1-spec.md` stack decision, `CLAUDE.md` testing requirement)
- **Work:**
  - [x] Scaffold a Next.js (TypeScript + Tailwind CSS + App Router) project inside `app/`.
  - [x] Add Vitest (`vitest` + `@vitejs/plugin-react` or Node/jsdom config) and wire `"test": "vitest run"` in `app/package.json`.
  - [x] Verify the starter page renders at `http://localhost:3000`.

## [x] Task 2: Define data types and baseline estimate constants (15 min)
- **Satisfies:**
  - **S1 (AC 1):** Assignment fields (`id`, `title`, `type`, `difficulty`, `dueDate`, `estimatedMinutes`, `loggedMinutes`, `status`, `isCalibrated`) and `PaceProfile`
  - **S1 (AC 3):** Difficulty multipliers (`Medium = 1.0`, `High = 1.5` for +50% vs. Medium, `Low = 0.75`)
  - **S3 (AC 3):** Default baseline minutes per assignment type (`Reading`, `Problem Set`, `Essay`, `Exam`)
- **Work:**
  - [x] Create `app/src/lib/types.ts` and `app/src/lib/constants.ts`.

## [x] Task 3: Build & test validation and study-time estimation logic (25 min)
- **Satisfies:**
  - **S1 (AC 1):** Calculate estimated total hours/minutes from assignment type, difficulty, and pace multiplier
  - **S1 (AC 2):** Reject empty title or past due date with `"Enter a title and a future due date."`
  - **S1 (AC 3):** Increase base estimate by 50% for `"High"` difficulty compared to `"Medium"`
  - **S3 (AC 2, AC 3):** Apply saved `PaceProfile` multiplier if `completedCount > 0` (`isCalibrated = true`), otherwise use default baseline (`isCalibrated = false`)
- **Work:**
  - [x] Create `app/src/lib/estimator.ts` with pure functions (`validateAssignmentInput`, `calculateEstimateMinutes`, `formatDuration`).
  - [x] Write Vitest tests in `app/src/lib/estimator.test.ts` covering valid/invalid inputs, past dates, High vs. Medium (+50%), and calibrated vs. uncalibrated estimates.

## [x] Task 4: Build & test `localStorage` persistence and pace calibration helpers (20 min)
- **Satisfies:**
  - **S2 (AC 2):** Persist updated `loggedMinutes` across refreshes
  - **S3 (AC 1):** On `"Complete"`, compare actual logged time to estimated time and update the saved personal pace multiplier for that assignment type (guarding against 0 logged minutes so multiplier does not collapse to `0`)
  - **v1-spec.md Data:** Store `Assignment[]` and `PaceProfile` in `localStorage`
- **Work:**
  - [x] Create `app/src/lib/storage.ts` and `app/src/lib/calibration.ts`.
  - [x] Write Vitest tests in `app/src/lib/calibration.test.ts`.

## [x] Task 5: Create the Split-Screen Workspace layout & empty state (25 min)
- **Satisfies:**
  - **design/mockups/option-2.html & design/decision.md:** Sticky left Focus Studio + Estimator pane and right Assignment Queue pane
  - **design/flow.md (`B -- No --> C`):** Empty state showing `"Add your first assignment"` when no assignments are saved
- **Work:**
  - [x] Build the responsive two-column shell in `app/src/app/page.tsx` and layout styles in Tailwind CSS.

## [x] Task 6: Implement the "Estimate New Assignment" form (25 min)
- **Satisfies:**
  - **S1 (AC 1):** Enter title, select type (`Reading`, `Problem Set`, `Essay`, `Exam`), select difficulty (`Low`, `Medium`, `High`), set due date, click `"Estimate"` to calculate/display hours needed and add task to dashboard
  - **S1 (AC 2):** Prevent saving and show inline error `"Enter a title and a future due date."`
  - **S1 (AC 3):** Show +50% estimate effect when `"High"` is selected
  - **S3 (AC 2, AC 3):** Show calibration note (e.g., `"Adjusted based on your past pace"`) in the form/created task only when past assignments of that type are completed
- **Work:**
  - [x] Create `app/src/components/AssignmentForm.tsx` and connect it to dashboard state.

## [x] Task 7: Implement the Assignment Queue & Pace Summary (25 min)
- **Satisfies:**
  - **S1 (AC 1):** Display saved tasks with due date, difficulty, and estimated hours on the dashboard
  - **S2 (AC 1, AC 2):** Display `"Start Timer"` button and logged vs. estimated progress bar on each active task
  - **S3 (AC 2, AC 3):** Show `"Adjusted based on your past pace"` badge on calibrated assignments and no calibration badge on uncalibrated baseline assignments
- **Work:**
  - [x] Create `app/src/components/AssignmentQueue.tsx` showing active tasks, pace multiplier pills, and a `"Recently Completed"` section.

## [x] Task 8: Implement the Sticky Focus Timer Studio (30 min)
- **Satisfies:**
  - **S2 (AC 1):** Clicking `"Start Timer"` loads the assignment in the left focus pane, counts up in real time (`HH:MM:SS`), and displays `"Pause"` (and Resume) and `"Log Session"` buttons
  - **S2 (AC 2):** Clicking `"Log Session"` adds elapsed whole minutes to the assignment's `loggedMinutes`, updates the progress bar, and resets the session timer
  - **S2 (AC 3):** Clicking `"Log Session"` with less than 1 minute elapsed does NOT log a 0-minute session and displays `"Study at least 1 minute to log a session."`
- **Work:**
  - [x] Create `app/src/components/FocusTimerPane.tsx` using timestamp-based elapsed tracking (`Date.now()`) so the timer stays accurate even if the browser tab is throttled.

## [x] Task 9: Wire `"Complete"` workflow & live pace recalibration (20 min)
- **Satisfies:**
  - **S3 (AC 1):** Clicking `"Complete"` (or `"Mark Assignment Complete"`) compares actual logged time vs. estimated time, saves the updated pace multiplier for that assignment type, and moves the task to Completed
  - **S3 (AC 2):** Newly created assignments of that same type immediately use the updated multiplier and display `"Adjusted based on your past pace"`
- **Work:**
  - [x] Connect completion actions in both `FocusTimerPane.tsx` and `AssignmentQueue.tsx`, updating `PaceProfile` and showing feedback on the updated multiplier.

## [x] Task 10: Final acceptance-criteria walkthrough, test run, and build check (20 min)
- **Satisfies:** All **S1**, **S2**, and **S3** acceptance criteria + `CLAUDE.md` Definition of Done
- **Work:**
  - [x] Run `cd app && npm test` and `cd app && npm run build` to verify TypeScript types, Tailwind build, and unit tests pass cleanly.
  - [x] Walk through every acceptance criterion in `specs/user-stories.md` inside the running app (`npm run dev`).
