# Sprint 2 Review

## Report

**Plan goal:** No `sprints/sprint-2-plan.md` exists in `sprints/`, so no formal Sprint 2 plan goal or "Done looks like" checklist was recorded. Based on [README.md](../README.md), [sprints/sprint-1-review.md](./sprint-1-review.md), and [specs/v2-spec.md](../specs/v2-spec.md), the Sprint 2 work focused on moving the Study-Time Estimator from browser-only `localStorage` to authenticated Supabase PostgreSQL storage, adding CI and preview deployments, and adding Gemini AI estimation features, granular pace multipliers, Estimated vs. Actual tracking, and manual time logging.

**What was produced:**
- **Architecture & Database (`architecture/`):**
  - [architecture/erd.md](../architecture/erd.md), [architecture/schema.sql](../architecture/schema.sql), [architecture/policies.sql](../architecture/policies.sql), and [architecture/seed.sql](../architecture/seed.sql) defining `courses`, `assignments`, and `study_sessions` with `user_id` ownership and Row-Level Security (`auth.uid() = user_id`).
  - [architecture/code-base-analysis.md](../architecture/code-base-analysis.md), [architecture/data-flow.md](../architecture/data-flow.md), and updated Sprint 2 [architecture/diagram.md](../architecture/diagram.md).
- **Specs & AI Evaluation (`specs/`):**
  - [specs/v2-spec.md](../specs/v2-spec.md), updated [specs/user-stories.md](../specs/user-stories.md) (`S4–S9`), and updated [specs/ai-feature.md](../specs/ai-feature.md).
  - 12-row evaluation dataset [specs/ai-eval.csv](../specs/ai-eval.csv) and logged results [specs/ai-eval-results.md](../specs/ai-eval-results.md) (12/12, 100% on prompt `164214e` with `gemini-3.5-flash-lite`).
- **Labs & CI/CD (`labs/`, `.github/`):**
  - Lab 5 (`labs/lab-05/`), Lab 6 ([labs/lab-06/rls-test.md](../labs/lab-06/rls-test.md), [api-test.md](../labs/lab-06/api-test.md), [queries.sql](../labs/lab-06/queries.sql), [reflection.md](../labs/lab-06/reflection.md)), Lab 7 ([.github/workflows/ci.yml](../.github/workflows/ci.yml), [labs/lab-07/deploys.md](../labs/lab-07/deploys.md), [team.md](../labs/lab-07/team.md), [reflection.md](../labs/lab-07/reflection.md)), and Lab 8 ([labs/lab-08/reflection.md](../labs/lab-08/reflection.md)).
- **Application Features (`app/`):**
  - **Supabase Auth & Cloud Persistence:** [AuthPanel.tsx](../app/src/components/AuthPanel.tsx), [supabase.ts](../app/src/lib/supabase.ts), [supabaseData.ts](../app/src/lib/supabaseData.ts).
  - **External Holidays Proxy (`GET /api/holidays`):** [app/src/app/api/holidays/route.ts](../app/src/app/api/holidays/route.ts), [holidays.ts](../app/src/lib/holidays.ts), [UpcomingHolidaysCard.tsx](../app/src/components/UpcomingHolidaysCard.tsx).
  - **AI Difficulty Classifier (`POST /api/ai-classify`):** [app/src/app/api/ai-classify/route.ts](../app/src/app/api/ai-classify/route.ts), [difficulty-classifier.ts](../app/prompts/difficulty-classifier.ts), [aiDifficulty.ts](../app/src/lib/aiDifficulty.ts), [aiDifficultyServer.ts](../app/src/lib/aiDifficultyServer.ts), [run-eval.ts](../app/scripts/run-eval.ts).
  - **AI File-Upload Time Estimator (`POST /api/ai-estimate-file`):** [app/src/app/api/ai-estimate-file/route.ts](../app/src/app/api/ai-estimate-file/route.ts), [file-estimator.ts](../app/prompts/file-estimator.ts), [aiFileEstimate.ts](../app/src/lib/aiFileEstimate.ts), [aiFileEstimateServer.ts](../app/src/lib/aiFileEstimateServer.ts).
  - **Pace Multipliers, Estimated vs. Actual Tracking & Manual Time Logging:** `deriveDetailedPaceProfile` and `computeEstimateAccuracySummary` in [calibration.ts](../app/src/lib/calibration.ts), `calculateDetailedEstimate` in [estimator.ts](../app/src/lib/estimator.ts), and `+ Log Time` / Estimated vs. Actual UI in [AssignmentQueue.tsx](../app/src/components/AssignmentQueue.tsx) and [StudyWorkspace.tsx](../app/src/components/StudyWorkspace.tsx).
  - **Additional v2 Enhancements:** [WeeklyWorkloadCard.tsx](../app/src/components/WeeklyWorkloadCard.tsx) + [workload.ts](../app/src/lib/workload.ts), [calendarExport.ts](../app/src/lib/calendarExport.ts), AI Task Breakdown ([ai-breakdown/route.ts](../app/src/app/api/ai-breakdown/route.ts)), and AI Bulk Syllabus Import ([ai-import-syllabus/route.ts](../app/src/app/api/ai-import-syllabus/route.ts)).
  - **Automated Tests:** 12 Vitest test files (51 passing tests across `app/src/`).
- **Documentation & Live Deployment:** [README.md](../README.md) updated for Sprint 2 and linked to `https://ematas-systems.vercel.app/`.

**When the work happened:**
- Sprint 2 work after [sprint-1-review.md](./sprint-1-review.md) (`b9bed5d` on `2026-11-29`) within the Nov 24–Dec 11 Sprint 2 window: **11 commits** across **4 days** (`2026-11-30`: 1, `2026-12-01`: 1, `2026-12-08`: 7, `2026-12-09`: 2). Busiest Sprint 2 day: **`2026-12-08`** (7 commits covering Lab 7 CI/preview deploy and Lab 8 prompt iterations).
- *(Note: `2026-11-29` also had 15 commits in the calendar window for the late Sprint 1 / Lab 4 v1 build already reported in `sprints/sprint-1-review.md`, and `2026-12-15` added 1 wrap-up commit `f186152` landing Batch 1/2 upgrades, Sprint 2 specs, architecture diagram, and README updates.)*

**Where it got stuck:**
- **7-day commit gap (`2026-12-01` to `2026-12-08`):** No commits occurred between Lab 6 (`91cc299`) and Lab 7 (`08eee00`).
- **Lab 7 CI break/fix and preview header (`2026-12-08`):** Commit `08eee00` intentionally broke a test to verify a failing GitHub Actions check (fixed in `771de57`), and commit `4e979a4` / PR #1 (`e7c8e65`) added `" (Preview Test)"` to the `StudyWorkspace.tsx` header for Vercel rollback testing; the header label remained in the codebase until cleaned up in `f186152` (`2026-12-15`).
- **AI difficulty classifier boundary (`eval-10`):** The first eval run on prompt `c586274` scored **9/10 (90%)** because `eval-10` (a single-week design lab) was classified as `High` instead of `Medium`; tightening the boundary in `164214e` brought the suite to **10/10** and **12/12 (100%)**.
- **6-day gap before final Sprint 2 integration (`2026-12-09` to `2026-12-15`):** Batch 1/2 upgrades and updated Sprint 2 documentation (`specs/v2-spec.md`, `specs/user-stories.md`, `specs/ai-feature.md`, `architecture/diagram.md`, `README.md`) were committed together on `2026-12-15` (`f186152`).

**SDLC phases covered:**
- **Analysis:** Updated user stories and Sprint 2 specs ([specs/user-stories.md](../specs/user-stories.md), [specs/v2-spec.md](../specs/v2-spec.md), [specs/ai-feature.md](../specs/ai-feature.md)).
- **Design:** Database modeling, normalization, RLS policies, and system architecture diagrams ([architecture/erd.md](../architecture/erd.md), [architecture/schema.sql](../architecture/schema.sql), [architecture/policies.sql](../architecture/policies.sql), [architecture/diagram.md](../architecture/diagram.md), [architecture/data-flow.md](../architecture/data-flow.md)).
- **Implementation:** Supabase Auth/CRUD, `/api/holidays`, Gemini AI endpoints (`/api/ai-classify`, `/api/ai-estimate-file`, `/api/ai-breakdown`, `/api/ai-import-syllabus`), granular pace calibration, Estimated vs. Actual analytics, manual time logging, weekly workload summary, and `.ics` export in `app/src/`.
- **Testing:** 51 Vitest unit tests across 12 test files, GitHub Actions CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)), Supabase RLS verification ([labs/lab-06/rls-test.md](../labs/lab-06/rls-test.md)), `/api/holidays` failure-mode tests ([labs/lab-06/api-test.md](../labs/lab-06/api-test.md)), and the 12-row Gemini eval ([specs/ai-eval-results.md](../specs/ai-eval-results.md)).
- **Deployment:** Vercel production deployment (`https://ematas-systems.vercel.app/`), preview branch workflow, and Instant Rollback verification ([labs/lab-07/deploys.md](../labs/lab-07/deploys.md)).

**Against the plan:** Because no `sprints/sprint-2-plan.md` exists, there is no recorded Sprint 2 "Done looks like" baseline to compare against. Measured against [specs/v2-spec.md](../specs/v2-spec.md) and Labs 5–8, the Supabase schema/RLS backend, CI pipeline, Vercel deployment, 12-row AI classifier eval, AI file-upload estimator, granular pace multipliers, Estimated vs. Actual summary, manual time logging, and Sprint 2 documentation are all implemented and passing 51 automated tests.

## Retro

1. **Did you hit the goal? Yes, partly, or no, and why.**
   Yes, I hit the goal. The database is secured with Row-Level Security (RLS) in Supabase, the codebase is hosted and tested on GitHub with automated CI checks, my AI evaluation reached 12/12 accuracy, and the finished system is live and publicly accessible on Vercel.

2. **About how many hours did you spend on this sprint, all in?**
   Around 3–4 hours across the labs and final feature polish.

3. **If the plan changed, why?**
   The plan expanded because I evaluated whether I would actually use this tool myself outside of just turning it in for a class. Once I looked at it as a real daily planner, I added stronger AI capabilities (like file-upload time estimation, syllabus importing, and task breakdowns) and pace-tracking features to make the estimates genuinely useful.

4. **Actual difficulty, 1 to 5, and why it differed from what you predicted.**
   Actual difficulty was a 3. Building a full-stack app takes real effort, and there are a lot of moving pieces to manage—especially when responding to feedback, tuning AI prompts, and fixing mistakes across database rules and live deployments.

5. **What will you change next sprint (or on your next project)?**
   I would allocate more upfront time and planning before jumping into building so feature additions and deployment checks happen more smoothly.

6. **If this system were going into production for your user, what would you do next, and why?**
   If this system were going into production for real students every day, I would focus first on upgrading the AI features themselves—making the time estimations smarter by learning more deeply from a user's historical study patterns, supporting richer assignment inputs, and refining how the AI breaks down complex multi-week projects. Alongside expanding those AI capabilities, I would add per-user rate limits and usage caps on the Gemini API routes to keep costs predictable, persist all pace-multiplier settings directly in Supabase rather than relying on client-side storage, and add end-to-end browser tests so every update is verified before going live.
