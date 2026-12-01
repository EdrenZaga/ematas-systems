# Data Flow: `ematassystems/app/`

This document traces how data moves through the **Study-Time Estimator** (`ematassystems/app/`) on initial load, during the main user actions, and where state is stored today.

---

## 1. Step-by-Step: When a User First Loads the App

1. **Browser requests `/`:**
   - The browser sends an HTTP `GET /` request to the Next.js server (hosted on Vercel in production, or `next dev` locally).
2. **Server renders the shell (`src/app/layout.tsx` & `src/app/page.tsx`):**
   - `RootLayout` (`src/app/layout.tsx`) creates the HTML document (`title: "Study-Time Estimator"`) and loads `globals.css`.
   - `Home` (`src/app/page.tsx`) renders `<StudyWorkspace />`.
3. **Server pre-render of `StudyWorkspace` (`src/components/StudyWorkspace.tsx`):**
   - Because `StudyWorkspace` is a `"use client"` component, Next.js runs an initial HTML pre-render on the server where `window` does not exist.
   - `useSyncExternalStore` calls the server-safe snapshot functions in `src/lib/storage.ts`:
     - `hasLoaded` -> `false`
     - `getServerAssignmentsSnapshot()` -> `EMPTY_ASSIGNMENTS` (`[]`)
     - `getServerPaceProfileSnapshot()` -> `DEFAULT_PACE_PROFILE` (`1.0` multiplier, `0` completed for each type)
   - As a result, `AssignmentQueue` (`src/components/AssignmentQueue.tsx`) renders `"Loading your saved assignments..."` in the initial HTML.
4. **Browser hydrates React and reads `localStorage`:**
   - The browser downloads the JavaScript bundle and hydrates `StudyWorkspace`.
   - On the client, `useSyncExternalStore` switches to:
     - `subscribeStorage()` (`src/lib/storage.ts`) — registers a React re-render callback in `listeners` and listens for cross-tab `"storage"` events on `window`.
     - `getAssignmentsSnapshot()` -> calls `loadAssignments()` to read and validate JSON from `window.localStorage` under `"study-estimator:assignments:v1"`.
     - `getPaceProfileSnapshot()` -> calls `loadPaceProfile()` to read and validate JSON from `window.localStorage` under `"study-estimator:pace-profile:v1"`.
     - `hasLoaded` becomes `true`.
5. **UI updates with saved data:**
   - React re-renders `AssignmentQueue` with the user's saved Active and Completed assignments and pace pills (`Baseline` or calibrated `1.xx×`), and `AssignmentForm` uses `paceProfile` for its live estimate preview.

---

## 2. Step-by-Step: Main User Actions (Click -> Save -> UI Update)

Today, **every user action runs 100% inside the browser**—no `fetch()` calls or backend API requests are made.

### A. Estimating & Adding an Assignment (Main Creation Action)
1. **Live preview while typing:** In `AssignmentForm` (`src/components/AssignmentForm.tsx`), changing `type` or `difficulty` calls `calculateEstimate()` (`src/lib/estimator.ts`), multiplying `BASELINE_MINUTES[type] * DIFFICULTY_MULTIPLIERS[difficulty]` by `paceProfile[type].multiplier` (if `completedCount > 0`).
2. **User clicks `Estimate`:** The form triggers `handleSubmit(event)` (`AssignmentForm.tsx`).
   - `event.preventDefault()` stops the browser from reloading the page.
   - `validateAssignmentInput({ title, dueDate })` (`src/lib/estimator.ts`) checks that `title` is non-empty and `dueDate` is a valid calendar date today or in the future. If invalid, it sets local `error` state and stops.
3. **Create the assignment object:** `handleSubmit` calls `calculateEstimate()`, generates a unique ID with `createAssignmentId()` (`crypto.randomUUID()`), builds an `Assignment` with `status: "Active"` and `loggedMinutes: 0`, and calls `onAddAssignment(newAssignment)`.
4. **Persist to `localStorage`:** `handleAddAssignment` (`StudyWorkspace.tsx`) prepends the new item and calls `saveAssignments([newAssignment, ...assignments])` (`src/lib/storage.ts`).
   - `saveAssignments` converts the array to JSON via `JSON.stringify`, calls `window.localStorage.setItem("study-estimator:assignments:v1", serialized)`, updates the in-memory cache (`cachedAssignmentsRaw`, `cachedAssignments`), and calls `emitStorageChange()`.
5. **Re-render the queue:** `emitStorageChange()` notifies `useSyncExternalStore` in `StudyWorkspace`, which pulls the new snapshot from `getAssignmentsSnapshot()` and re-renders `AssignmentQueue` with the new card and `AssignmentForm` clears its inputs and shows a confirmation notice.

### B. Timing, Logging a Session, and Completing an Assignment (Calibration Loop)
1. **Start Timer:** Clicking **Start Timer** on a card in `AssignmentQueue` calls `handleSelectAssignment(assignmentId)` (`StudyWorkspace.tsx`), setting `selectedAssignmentId`, `startedAtMs = Date.now()`, and `isRunning = true`. A `useEffect` interval ticks every `250` ms, calling `computeElapsedMs()` (`src/lib/timer.ts`) and updating `FocusTimerPane`.
2. **Log Session:** Clicking **Log Session** in `FocusTimerPane` runs `handleLogSession()` (`StudyWorkspace.tsx`), which computes `getMinutesToLog(currentElapsedMs)` (`src/lib/timer.ts`). If at least 1 minute elapsed, it adds `minutesToLog` to `loggedMinutes` and calls `saveAssignments(updatedAssignments)` (`src/lib/storage.ts`), saving to `localStorage` and updating the progress bar.
3. **Complete & Calibrate:** Clicking **Complete** or **Mark Assignment Complete** runs `handleCompleteAssignment(assignmentId)` (`StudyWorkspace.tsx`):
   - Calls `updatePaceProfileOnComplete(target, paceProfile)` (`src/lib/calibration.ts`), which marks `status: "Completed"` and—if `loggedMinutes > 0`—updates the running average pace multiplier (clamped between `0.4` and `3.0`).
   - Calls `saveAssignments(updatedAssignments)` and `savePaceProfile(outcome.updatedProfile)` (`src/lib/storage.ts`), updating both `localStorage` keys and notifying React to move the item to **Recently Completed** and update the pace pills.

---

## 3. Where Data Is Stored Today & What Happens If Browser Data Is Cleared

### Current Storage Locations
- **Persistent (in browser `window.localStorage`):**
  - `"study-estimator:assignments:v1"` (`STORAGE_KEYS.ASSIGNMENTS` in `src/lib/constants.ts`) — stores the full array of `Assignment` objects (Active and Completed, including `loggedMinutes` and `estimatedMinutes`).
  - `"study-estimator:pace-profile:v1"` (`STORAGE_KEYS.PACE_PROFILE` in `src/lib/constants.ts`) — stores the personal `PaceProfile` (`multiplier` and `completedCount` for `Reading`, `Problem Set`, `Essay`, and `Exam`).
- **Ephemeral (in React memory only):**
  - Active stopwatch state (`selectedAssignmentId`, `isRunning`, `startedAtMs`, `accumulatedMs` in `StudyWorkspace.tsx`) is kept only in component state (`useState`). Refreshing or closing the tab before clicking **Log Session** discards the unlogged timer elapsed time.

### What Would Be Lost If the User Cleared Their Browser
Because there is no backend database or user account sync in v1, clearing browser site data / `localStorage` (or switching to another browser or device) would **permanently erase**:
1. Every saved Active and Completed assignment and all logged study minutes.
2. All calibrated personal pace multipliers and completion counts (resetting the app back to `DEFAULT_PACE_PROFILE` at `1.0x` baseline).
3. Any currently running, unlogged timer session.
