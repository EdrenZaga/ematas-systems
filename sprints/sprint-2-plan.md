# Sprint 2 Plan

**Goal:** Turn the v1 Study-Time Estimator into a full-stack, authenticated system backed by Supabase PostgreSQL with Row-Level Security (RLS), automated GitHub Actions tests, Gemini AI estimation and classification features evaluated on at least 10 test cases, and a live public deployment on Vercel.

**Why this:** After v1, estimates relied only on browser `localStorage` and static baselines, which meant data could not persist across devices and students still had to guess assignment difficulty. Securing persistent storage in Supabase, adding AI-assisted estimation and pace calibration, and validating every change with CI makes the app dependable as a real daily study planner.

**Done looks like:**
- `architecture/` includes the updated system architecture diagram (`architecture/diagram.md`) and normalized ERD (`architecture/erd.md`, `schema.sql`, `policies.sql`) with RLS enabled on `courses`, `assignments`, and `study_sessions`.
- GitHub has automated Vitest CI checks running on every push (`.github/workflows/ci.yml`) and at least two merged pull requests.
- `specs/` includes the 12-case AI evaluation (`ai-eval.csv` and `ai-eval-results.md` at 12/12 accuracy) and updated specs (`v2-spec.md`, `user-stories.md`, `ai-feature.md`) for all Sprint 2 features (AI difficulty classifier, file-upload time estimator, pace multipliers, Estimated vs. Actual tracking, and manual time logging).
- The finished system is live at `https://ematas-systems.vercel.app/` and linked in `README.md`.

**Predicted difficulty:** 3

**Changes:** Dec 15: Expanded Sprint 2 beyond the initial classifier and Supabase migration to add AI file-upload time estimation, bulk syllabus import, AI task breakdown, per-course/type pace multipliers, Estimated vs. Actual tracking, and manual time logging, because evaluating the app as a real daily planner showed those features were needed to make estimates genuinely useful.
