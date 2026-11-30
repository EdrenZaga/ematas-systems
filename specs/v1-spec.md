# Study-Time Estimator v1, spec

## Intent
This app helps college students realistically estimate how long assignments will take and track their actual study time against those estimates. Over time, it calibrates future estimates to the student's personal pace so they stop underestimating workloads and cramming. See [discovery/requirements.md](../discovery/requirements.md).

## Stories and acceptance criteria
See [specs/user-stories.md](./user-stories.md) for full details:
- **S1 (FR-1):** Add an assignment and get a realistic study-time estimate.
- **S2 (FR-2):** Track actual study time with a built-in timer.
- **S3 (FR-3):** Calibrate future estimates from past sessions.

## Screens and flow
- Process flow: [design/flow.md](../design/flow.md)
- Design decision: [design/decision.md](../design/decision.md)
- Chosen design: [design/mockups/option-2.html](../design/mockups/option-2.html)

## Data
Stored in browser `localStorage` for v1:
- **Assignment:** `id`, `title`, `type` (Reading | Problem Set | Essay | Exam), `difficulty` (Low | Medium | High), `dueDate`, `estimatedMinutes`, `loggedMinutes`, `status` (Active | Completed), `isCalibrated` (boolean)
- **PaceProfile:** map of `assignmentType` to `multiplier` (number, default `1.0`) and `completedCount` (number)

## Decisions already made
- Stack: Next.js (TypeScript) with Tailwind CSS, deployed to Vercel.
- Persistence: Browser `localStorage` for v1 so no backend/auth is needed until Lab 6.

## Considered and rejected
- **Syllabus PDF auto-parsing in v1:** Rejected to keep v1 fast and reliable; manual entry validates the core estimation and timer loop first.
- **User accounts/login:** Rejected for v1 since local storage is sufficient for a single-student prototype.

## Out of scope for v1
- Canvas LMS integration or automatic syllabus PDF scraping
- Calendar syncing (Google Calendar / Apple Calendar)
- Multi-device cloud sync

## Open questions
- What are the best default baseline minutes for each assignment type before a student has logged any completed tasks?
- Should students be able to manually edit logged time if they forgot to start the timer?
