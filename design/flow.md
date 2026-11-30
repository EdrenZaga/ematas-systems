# Process Flow: Estimate & Track Study Session

```mermaid
flowchart TD
  A[Student opens Study-Time Estimator] --> B{Any assignments saved?}
  B -- No --> C[Empty state: Add your first assignment]
  B -- Yes --> D[Dashboard shows assignments, estimates, and progress]
  C --> E[Click Add Assignment]
  D --> E
  E --> F[Enter title, type, difficulty, due date]
  F --> G{Valid title and future date?}
  G -- No --> H[Show error: Enter a title and a future due date] --> F
  G -- Yes --> I{Past pace data exists for this type?}
  I -- Yes --> J[Calculate calibrated estimate]
  I -- No --> K[Calculate default baseline estimate]
  J --> L[Save to dashboard]
  K --> L
  L --> M[Student clicks Start Timer on assignment]
  M --> N[Timer runs]
  N --> O[Student clicks Log Session]
  O --> P{Elapsed time >= 1 minute?}
  P -- No --> Q[Show error: Study at least 1 minute to log] --> N
  P -- Yes --> R[Add logged time & update progress bar]
  R --> S{Student marks assignment Complete?}
  S -- No --> D
  S -- Yes --> T[Update personal pace multiplier for assignment type] --> D
```
