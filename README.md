# Edren Matas: Systems Analysis and Design project

## Context

*Updated for Sprint 2 after adding Supabase Auth/RLS, Gemini AI estimation features, granular pace multipliers, Estimated vs. Actual tracking, and manual time logging.*

- **My user:** Gonzaga University undergraduate students balancing multiple demanding courses.
- **Their problem:** Students often guess how long assignments will take or abandon complicated time-tracking tools, leading to inaccurate workload estimates and last-minute cramming.
- **The system:** Study-Time Estimator—a Supabase-authenticated web app (with Row-Level Security) that estimates study hours by assignment type and difficulty, uses Gemini AI to classify assignment difficulty and estimate time from uploaded files, tracks live timer and manual study sessions, calibrates personal pace multipliers by course and type, and reports Estimated vs. Actual accuracy.
- **Working alone or in a pair:** Working alone.

## Where the work lives

| What | Link |
|---|---|
| Live app | [https://ematas-systems.vercel.app/](https://ematas-systems.vercel.app/) |
| Requirements | [discovery/requirements.md](discovery/requirements.md) |
| v2 spec | [specs/v2-spec.md](specs/v2-spec.md) |
| Architecture diagram | [architecture/diagram.md](architecture/diagram.md) |
| Data model | [architecture/erd.md](architecture/erd.md) |
| AI feature eval | [specs/ai-eval-results.md](specs/ai-eval-results.md) |

## Folders

| Folder | What goes in it |
|---|---|
| `labs/` | One folder per lab: `lab-01/` to `lab-08/` |
| `sprints/` | Sprint plans and reviews, written by `/sprint-plan` and `/sprint-review` |
| `discovery/` | Interview notes (names removed) and `requirements.md` |
| `design/` | Flows, mockups, design decisions, usability test notes |
| `specs/` | User stories, feature specs, task lists, AI evals |
| `architecture/` | Architecture diagrams, ERD, SQL schema and policies |
| `app/` | The code for your system |
| `peer-review/` | Your peer code review of a classmate's system |
