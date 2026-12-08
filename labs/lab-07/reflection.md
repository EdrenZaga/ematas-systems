# Lab 7 Reflection

## 1. Partner Review
I completed Parts A and B solo since I worked on this lab after the deadline, so I did not have a partner reviewing my pull requests. Even doing it solo, reviewing my own diff on GitHub before merging helped me slow down and verify the exact lines I changed instead of blindly pushing straight to `main`. Creating a merge conflict on purpose across two branches also showed me how easy it is for two people editing the same file to overwrite each other if they don't pull `main` and resolve conflicts carefully.

## 2. What Would Break a Test
In `app/src/lib/studyEstimatorWorkflow.test.ts`, my S1 test checks `validateAssignmentInput` and `calculateEstimate` to confirm that a High-difficulty assignment scales up by +50% compared to Medium difficulty (expecting `270` minutes). For this test to fail, the High-difficulty multiplier calculation or the title/future-due-date validation would have to break—which I proved by intentionally changing the expected value to `999` and watching GitHub Actions fail with a red check. If I couldn't explain what would make a test fail, that would mean the test isn't actually verifying meaningful behavior and is giving false confidence.

## 3. Technical Debt
One piece of technical debt in my project right now is that `main` still has the `" (Preview Test)"` text committed to the UI header in `app/src/components/StudyWorkspace.tsx` from Part E, even though I rolled production back to the previous deployment (`771de57`) in Vercel. In the technical debt quadrant, this is deliberate/strategic debt—I left it in place to finish the preview deploy and rollback exercise quickly. I plan to pay it down right away (before Demo Day) by removing the test label on a clean branch and merging it so `main` and production stay in sync.
