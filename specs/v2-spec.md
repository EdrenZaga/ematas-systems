# Study-Time Estimator v2 (Sprint 2) Spec

## Intent
Sprint 2 evolves the **Study-Time Estimator** from a `localStorage`-only v1 prototype into an authenticated, database-backed, AI-assisted study planning workspace deployed at [https://ematas-systems.vercel.app/](https://ematas-systems.vercel.app/). It solves the v1 accuracy gaps identified in [sprints/sprint-1-review.md](../sprints/sprint-1-review.md) by adding AI-assisted difficulty and file-based time estimation, granular personal pace multipliers, Estimated vs. Actual analytics, and manual time logging.

## Stories and Acceptance Criteria
See [specs/user-stories.md](./user-stories.md) (v1 **S1–S3** and Sprint 2 **S4–S9**) and [specs/ai-feature.md](./ai-feature.md).

## Sprint 2 Core Features

### 1. AI Difficulty Classifier (`POST /api/ai-classify`)
- **Purpose:** Reduces guesswork when choosing `Material Density` (`Low`, `Medium`, `High`) from syllabus text or prompt instructions.
- **Files:** [app/src/app/api/ai-classify/route.ts](../app/src/app/api/ai-classify/route.ts), [app/src/lib/aiDifficulty.ts](../app/src/lib/aiDifficulty.ts), [app/src/lib/aiDifficultyServer.ts](../app/src/lib/aiDifficultyServer.ts), [app/prompts/difficulty-classifier.ts](../app/prompts/difficulty-classifier.ts).
- **Behavior:** Accepts `{ description }` (`1..2000` chars), calls Gemini with a strict JSON response schema, validates with Zod (`Low | Medium | High | Off-Topic` + `reason`), auto-fills Material Density on academic inputs, and blocks prompt injection / off-topic inputs safely.
- **Eval:** 12-row evaluation in [specs/ai-eval.csv](./ai-eval.csv) and [specs/ai-eval-results.md](./ai-eval-results.md) (**12/12, 100%** on `gemini-3.5-flash-lite`, prompt `164214e`).

### 2. AI File-Upload Time Estimator (`POST /api/ai-estimate-file`)
- **Purpose:** Lets students upload or drag-and-drop an assignment document or screenshot to auto-populate title, assignment type, Material Density, and an AI-judged study time estimate.
- **Files:** [app/src/app/api/ai-estimate-file/route.ts](../app/src/app/api/ai-estimate-file/route.ts), [app/src/lib/aiFileEstimate.ts](../app/src/lib/aiFileEstimate.ts), [app/src/lib/aiFileEstimateServer.ts](../app/src/lib/aiFileEstimateServer.ts), [app/prompts/file-estimator.ts](../app/prompts/file-estimator.ts).
- **Behavior:** Accepts `multipart/form-data` (`file` + optional `notes`), enforces non-empty files `<= 4 MB` across `.pdf`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.txt`, `.md`, `.csv`, validates Gemini JSON (`title`, `type`, `difficulty`, `estimatedMinutes` `10..2400`, `isOffTopic`, `reason`), pre-fills the form, and lets the student edit AI minutes or toggle back to the app's pace-calibrated formula.

### 3. Granular Personal Pace Multipliers
- **Purpose:** Adapts future estimates to how fast or slow a student actually works, specialized by course and assignment type rather than a single flat multiplier.
- **Files:** [app/src/lib/calibration.ts](../app/src/lib/calibration.ts) (`deriveDetailedPaceProfile`), [app/src/lib/estimator.ts](../app/src/lib/estimator.ts) (`calculateDetailedEstimate`, `inferAssignmentType`), [app/src/lib/supabaseData.ts](../app/src/lib/supabaseData.ts) (`derivePaceProfileFromAssignments`).
- **Behavior:**
  - Derives ratios (`loggedMinutes / estimatedMinutes`) from completed assignments with `loggedMinutes > 0` and `estimatedMinutes > 0`, clamped to `[0.40, 3.00]`.
  - Applies multipliers in precedence order: `course + type` (`byCourseAndType`) -> `course` (`byCourse`) -> `type` (`byType`) -> `global` -> `Baseline (1.00×)`.
  - Displays the active pace pill in `AssignmentQueue` (`Personal Pace: X.XX× (N tracked)`) and the source/multiplier badge in `AssignmentForm`.

### 4. Estimated vs. Actual Tracking
- **Purpose:** Closes the feedback loop by showing students where their estimates diverge from actual study hours.
- **Files:** [app/src/lib/calibration.ts](../app/src/lib/calibration.ts) (`computeEstimateAccuracySummary`), [app/src/components/AssignmentQueue.tsx](../app/src/components/AssignmentQueue.tsx).
- **Behavior:**
  - Computes `completedCount`, `trackedCount`, `totalEstimatedMinutes`, `totalActualMinutes`, `averageAccuracyPercent`, `deltaPercent`, `byCourse`, and `byType` across completed tracked tasks.
  - Renders the **Estimated vs. Actual** analytics card in `AssignmentQueue` (with `By Course` and `By Type` chips) and per-card delta badges (`+X% over est.`, `-X% faster`, `On target (0%)`) on Completed cards.

### 5. Manual Time Logging (`+ Log Time`)
- **Purpose:** Resolves the v1 open question (*"Should students be able to manually edit logged time if they forgot to start the timer?"*) so offline study sessions still feed progress bars, Estimated vs. Actual, and pace multipliers.
- **Files:** [app/src/components/AssignmentQueue.tsx](../app/src/components/AssignmentQueue.tsx), [app/src/components/StudyWorkspace.tsx](../app/src/components/StudyWorkspace.tsx) (`handleLogManualTime`), [app/src/lib/supabaseData.ts](../app/src/lib/supabaseData.ts) (`createStudySession`).
- **Behavior:**
  - Both Active and Completed assignment cards expose a `+ Log Time` toggle with **Study Date** (defaulting to today) and **Minutes Spent** (`1–1440`).
  - Submitting validates `minutes >= 1` and a valid date, inserts a `completed: true` row in `public.study_sessions`, refreshes totals from Supabase, and shows a confirmation notice.

## Backend, Auth & External APIs (v2)
- **Database & Auth:** Supabase Auth (email/password) and Supabase PostgreSQL (`public.courses`, `public.assignments`, `public.study_sessions`) with Row-Level Security (`auth.uid() = user_id`), defined in [architecture/erd.md](../architecture/erd.md), [architecture/schema.sql](../architecture/schema.sql), and [architecture/policies.sql](../architecture/policies.sql).
- **Assignment Lifecycle:** Full CRUD in `AssignmentQueue` (create, inline edit, plan future study sessions, toggle session completion, complete, reopen, delete with confirmation).
- **Upcoming Days Off (`GET /api/holidays`):** Fetches the next 3 upcoming US public holidays from `https://date.nager.at/api/v3/NextPublicHolidays/US` with a 5-second timeout and `502`/`503`/`504` error handling ([app/src/lib/holidays.ts](../app/src/lib/holidays.ts)).

## Additional v2 Enhancements (Batch 2)
The v2 workspace also includes:
- **Weekly Workload / Crunch-Week Card:** `WeeklyWorkloadCard.tsx` + `workload.ts` flags Monday–Sunday weeks with `>= 12` estimated hours and counts overdue active assignments.
- **Calendar `.ics` Export:** `calendarExport.ts` downloads RFC 5545 `.ics` study blocks from assignment cards or planned session forms.
- **AI Task Breakdown (`POST /api/ai-breakdown`):** Generates 3–4 checkpoints for assignments `> 120` minutes (`aiTaskBreakdown.ts`), stored in `localStorage` (`study-estimator:checkpoints:v1`).
- **AI Bulk Syllabus Import (`POST /api/ai-import-syllabus`):** Extracts up to 25 assignment deadlines from an uploaded syllabus for selective batch insert into Supabase (`aiBulkSyllabus.ts`).
