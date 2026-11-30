# User Stories & Acceptance Criteria

### S1 (FR-1): Add an assignment and get a realistic study-time estimate
As a **college student**, I want **to enter an assignment's type, due date, and difficulty** so that **I get a realistic time estimate instead of guessing and cramming last minute**.

Acceptance criteria:
- WHEN the student enters a title, selects an assignment type (e.g., Reading, Problem Set, Essay, Exam), sets a due date, and clicks "Estimate" THE SYSTEM SHALL calculate and display an estimated total hours needed and add the task to the dashboard.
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
- WHEN the student creates a new assignment of that same type THE SYSTEM SHALL apply their saved pace multiplier and display a note (e.g., "Adjusted based on your past pace").
- IF no assignments of that type have been completed yet THE SYSTEM SHALL use the default baseline estimate without a calibration badge.
