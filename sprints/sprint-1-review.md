# Sprint 1 Review

## Report

**Plan goal:** No `sprints/sprint-1-plan.md` exists in `sprints/`, so no formal Sprint 1 plan goal was recorded. Based on `README.md` and `specs/v1-spec.md`, the v1 goal is helping college students realistically estimate assignment study hours, track actual study sessions with a timer, and calibrate future estimates to their personal pace.

**What was produced:**
- Discovery (`discovery/`): [discovery/interview-1.md](../discovery/interview-1.md), [discovery/interview-2.md](../discovery/interview-2.md), [discovery/requirements.md](../discovery/requirements.md)
- Specs (`specs/`): [specs/user-stories.md](../specs/user-stories.md), [specs/v1-spec.md](../specs/v1-spec.md), [specs/v1-tasks.md](../specs/v1-tasks.md) (Tasks 1–10 checked off)
- Design (`design/`): [design/flow.md](../design/flow.md), [design/mockups/option-1.html](../design/mockups/option-1.html), [design/mockups/option-2.html](../design/mockups/option-2.html), [design/mockups/option-3.html](../design/mockups/option-3.html), [design/decision.md](../design/decision.md), [design/usability-test-1.md](../design/usability-test-1.md)
- Architecture (`architecture/`): none yet (`.gitkeep` only)
- App (`app/`): Next.js (TypeScript + Tailwind CSS + Vitest) Study-Time Estimator v1 (`app/src/lib/types.ts`, `constants.ts`, `estimator.ts`, `calibration.ts`, `storage.ts`, `timer.ts`, 5 test files with 21 passing tests, and `app/src/components/StudyWorkspace.tsx`, `AssignmentForm.tsx`, `AssignmentQueue.tsx`, `FocusTimerPane.tsx`), deployed at `https://ematas-systems.vercel.app/` and linked in [README.md](../README.md).

**When the work happened:**
- Within the Sprint 1 window (`2026-11-10` to `2026-11-23`): **5 commits** across **2 days** (`2026-11-16`: 4 commits; `2026-11-18`: 1 commit).
- Through `2026-11-29` (including late Sprint 1 / Lab 4 build): **19 total commits** across **3 days** (`2026-11-16`: 4, `2026-11-18`: 1, `2026-11-29`: 14). Busiest day: **`2026-11-29`** (14 commits).

**Where it got stuck:**
- **10-day commit gap (`2026-11-18` to `2026-11-29`):** No commits were made during the final days of the Nov 10–23 Sprint 1 window; all Lab 4 specs, mockups, and v1 app implementation occurred on `2026-11-29`.
- **Tailwind CSS / bundler setup:** Switching to `next dev --webpack` initially left `localhost:3000` unstyled because `@tailwindcss/postcss` and `app/postcss.config.mjs` were missing; fixed in `d301546`.
- **Usability Test 1 friction:** A tester clicked the non-interactive `Split-Screen Focus Workspace` header badge, struggled with the unclickable empty-state `+` icon and disabled timer buttons, and found the estimate output unclear, requiring UI fixes in `de7f289`.
- **Requirements shift:** `discovery/requirements.md` (`2026-11-18`) described a course-tag interval timer with 90-minute idle caps and CSV export, whereas `specs/user-stories.md` and `app/` (`2026-11-29`) built an assignment study-time estimator with personal pace calibration.

**SDLC phases covered:**
- **Analysis:** `discovery/interview-1.md`, `discovery/interview-2.md`, `discovery/requirements.md`, `specs/user-stories.md`, `specs/v1-spec.md`
- **Design:** `design/flow.md`, `design/mockups/option-1.html`–`option-3.html`, `design/decision.md`
- **Implementation:** `app/src/lib/*` and `app/src/components/*`
- **Testing:** 21 automated Vitest unit tests (`app/src/**/*.test.ts`), manual browser checks at `localhost:3000`, and `design/usability-test-1.md`
- **Deployment:** Live v1 deployment at `https://ematas-systems.vercel.app/`

**Against the plan:** Because no `sprints/sprint-1-plan.md` exists, there is no recorded "Done looks like" baseline to measure against. Measured against `specs/v1-spec.md` and `specs/v1-tasks.md`, Tasks 1–10 are implemented, tested, and deployed at `https://ematas-systems.vercel.app/`, while `discovery/` has 2 interviews (instead of 3) and `sprints/sprint-1-plan.md` was not created.

## Retro

1. **Did you hit the goal? Yes, partly, or no, and why.**
   No, I feel there needs to be a more accurate estimate statement with inputting assingment, etc.

2. **About how many hours did you spend on this sprint, all in?**
   2-3 hrs

3. **If the plan changed, why?**
   Because of feedback

4. **Actual difficulty, 1 to 5, and why it differed from what you predicted.**
   3

5. **What will you change next sprint (or on your next project)?**
   Probably inutting assignments and more accurate guesstimate timer
