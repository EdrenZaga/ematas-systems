# Lab 4 Reflection

## 1. Which acceptance criterion caught something the agent's own report said was done?

After Task 5, Antigravity reported that all tests, linting, and the build passed and that the Split-Screen Workspace layout was ready at localhost:3000. When I actually opened it in Chrome to check the layout and empty state, the entire page was unstyled plain Times New Roman text because `@tailwindcss/postcss` and `postcss.config.mjs` were missing under webpack, which I wouldn't have caught without checking the browser myself.

---

## 2. What did the three mockups show you that you would not have thought of with one?

Looking at three completely different layouts—a card grid with inline timers, a split-screen workspace, and a deadline timeline—made it obvious how cluttered the app gets when timers are repeated on every card. Seeing them side by side showed me that keeping one sticky focus timer and estimator form on the left while viewing the assignment queue on the right (Option 2) is much easier to follow.

---

## 3. What did the usability test reveal that you could not see yourself? What did you change?

Since I built the app, I knew where everything was, but my tester got stuck immediately—they clicked the Split-Screen Focus Workspace badge in the header thinking it was a button, didn't realize how to add an assignment from the empty state, and found the estimated hours confusing. I replaced that header pill with plain text, made the empty-state `+` button focus the assignment form, added a one-line breakdown of the estimate math, and added a short hint under the inactive timer buttons.
