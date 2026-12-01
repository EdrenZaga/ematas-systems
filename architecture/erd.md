# Entity-Relationship Diagram (ERD): Study-Time Estimator

This document defines the relational database schema for the **Study-Time Estimator** (backed by Supabase PostgreSQL) and documents its normalization review for **1NF**, **2NF**, and **3NF**.

> **Ownership & Auth Note:** The `users` entity represents Supabase's built-in `auth.users` table. Every application table (`courses`, `assignments`, `study_sessions`) includes a `user_id` foreign key referencing `users.id` so Row-Level Security (RLS) policies can enforce per-user row ownership directly.

---

## Entity-Relationship Diagram

```mermaid
erDiagram
    users {
        uuid id PK "Supabase auth.users primary key"
        text email UK "User email address"
        timestamptz created_at "Account creation timestamp"
    }

    courses {
        uuid id PK "Unique course identifier"
        uuid user_id FK "Owner (references users.id)"
        text name "Course title (e.g. Systems Analysis)"
        text code "Course code (e.g. BMIS 301)"
        text term_season "Academic term season (e.g. Fall, Spring)"
        integer term_year "Academic term year (e.g. 2026)"
    }

    assignments {
        uuid id PK "Unique assignment identifier"
        uuid user_id FK "Owner (references users.id)"
        uuid course_id FK "Parent course (references courses.id)"
        text title "Assignment title"
        date due_date "Assignment due date"
        text material_density "Density level (e.g. low, medium, high)"
        numeric estimated_hours "Estimated study hours required"
        text status "Current status (e.g. active, completed)"
    }

    study_sessions {
        uuid id PK "Unique study session identifier"
        uuid user_id FK "Owner (references users.id)"
        uuid assignment_id FK "Parent assignment (references assignments.id)"
        date planned_date "Scheduled study date"
        integer duration_minutes "Planned or logged duration in minutes"
        boolean completed "Whether the session was completed"
    }

    users ||--o{ courses : "owns"
    users ||--o{ assignments : "owns"
    users ||--o{ study_sessions : "owns"
    courses ||--o{ assignments : "has"
    assignments ||--o{ study_sessions : "has"
```

---

## Normalization Check (1NF, 2NF, 3NF)

### 1. First Normal Form (1NF) — Atomic values & primary keys
- **What passes:** All tables have a single-column surrogate primary key (`id`), unique rows, and no repeating groups or array columns.
- **Problem found (`courses.term`):** Storing `term` as a combined string such as `"Fall 2026"` packs two distinct facts—the academic season and the year—into one column, making chronological sorting and year-based filtering require string parsing.
- **Note on `courses.code`:** Course codes such as `"BMIS 301"` are treated as a single official course identifier rather than separate department/number fields, since the app displays and filters by the full course code (consistent with `discovery/requirements.md`).

### 2. Second Normal Form (2NF) — No partial dependencies
- **What passes:** Every table (`users`, `courses`, `assignments`, `study_sessions`) uses a single-column primary key (`id`), so no non-key attribute can depend on only part of a composite primary key. No 2NF violations exist.

### 3. Third Normal Form (3NF) — No transitive dependencies
- **Problem found — `user_id` on child tables (`assignments`, `study_sessions`):**
  - In `assignments`, `id -> course_id -> courses.user_id` creates a transitive dependency because the owner can already be derived from the parent course.
  - In `study_sessions`, `id -> assignment_id -> assignments.user_id` creates a transitive dependency because the owner can already be derived from the parent assignment.
  - **Decision (Intentional Denormalization):** `user_id` is kept on both `assignments` and `study_sessions` to satisfy the explicit system rule (*"Every table must have a user_id column linking to the user who owns the row"*) and to allow fast Supabase Row-Level Security (`auth.uid() = user_id`) checks without multi-table joins. In SQL (`schema.sql`), ownership consistency should be guarded with composite foreign keys or triggers so a child row's `user_id` always matches its parent row's `user_id`.
- **Minor trade-off — `courses.code -> courses.name`:** If a student logs the same course code across multiple terms, `code` could determine `name`, creating a minor transitive dependency. Keeping `name` directly on `courses` avoids an extra course-catalog join table and lets students customize course labels per term.
- **What passes (derived fields omitted):** Total logged minutes per assignment are intentionally *not* stored on `assignments` (unlike the `localStorage` draft in `specs/v1-spec.md`), because summing `study_sessions.duration_minutes` avoids storing a derived attribute that could drift out of sync.

---

## Changes Made to the ERD

1. Added a `users` reference entity (representing Supabase `auth.users`) so the required `user_id` foreign keys on `courses`, `assignments`, and `study_sessions` have a valid parent table and explicit one-to-many cardinality in the diagram.
2. Split `courses.term` into `term_season` (`text`) and `term_year` (`integer`) to satisfy 1NF by ensuring each column holds a single atomic value that can be sorted and filtered independently.
3. Retained `user_id` on `assignments` and `study_sessions` despite the 3NF transitive dependency through `course_id` and `assignment_id` so every table directly enforces row ownership for Supabase RLS as required.
