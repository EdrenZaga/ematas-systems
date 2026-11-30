# Design Decision: Split-Screen Focus Workspace

## Chosen Mockup
I chose **[design/mockups/option-2.html](mockups/option-2.html)** (**Split-Screen Focus Workspace**).

### Why I picked this option
Keeping the active timer and the assignment estimator form sticky on the left makes it easier to stay focused on one study session at a time while still seeing my full assignment queue on the right.

- **Compared to [option-1.html](mockups/option-1.html) (Card Grid):** Putting a separate timer inside every card makes it harder to tell at a glance which session is currently running and crowds each card.
- **Compared to [option-3.html](mockups/option-3.html) (Timeline + Drawer):** Hiding the form in a side drawer and putting the timer in a small bottom bar reduces visibility of the active session while studying.

---

## Check Against Nielsen's 10 Usability Heuristics

### 1. Visibility of System Status
> *The design should always keep users informed about what is going on, through appropriate feedback within a reasonable amount of time.*

- **How Option 2 satisfies it:** The dark, sticky left pane acts as a constant status anchor showing which assignment is currently active, the live `HH:MM:SS` count-up timer, a progress bar comparing logged time against estimated hours, and `"Pause"` / `"Log Session"` controls.
- **In the queue (right pane):** Each assignment card clearly highlights when it is `"Timing Now"`, displays a progress bar, and shows whether its estimate uses a personal pace badge (`"Adjusted based on your past pace"`) or the default baseline.

### 2. Error Prevention
> *Good error messages are important, but the best designs carefully prevent problems from occurring in the first place.*

- **How Option 2 satisfies it:**
  - **Form input validation (S1):** Before adding an assignment to the queue, the estimator checks for an empty title or a due date in the past and prevents saving while showing the inline error `"Enter a title and a future due date."`
  - **Minimum session guard (S2):** Clicking `"Log Session"` with less than 1 minute elapsed prevents recording a noisy 0-minute session and instead displays `"Study at least 1 minute to log a session."`
  - **Single active focus pane:** Having one dedicated timer studio on the left prevents accidentally running multiple conflicting timers across different cards at the same time.
