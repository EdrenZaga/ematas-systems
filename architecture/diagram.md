# Architecture Diagrams: `ematassystems/app/`

Visual architecture of the **Study-Time Estimator** (`ematassystems/app/`) in Sprint 2 (v2 with **Supabase Auth/PostgreSQL**, **Gemini AI** routes, and **Nager.Date Holidays** proxy), along with the v1 (`localStorage`) baseline for reference.

---

## 1. Current Architecture (Sprint 2 / v2 — Supabase + Next.js API Routes)

In v2, **Vercel** hosts the Next.js App Router application (`layout.tsx` + `page.tsx`) and server-side API Route Handlers (`/api/holidays`, `/api/ai-classify`, `/api/ai-estimate-file`, `/api/ai-breakdown`, `/api/ai-import-syllabus`). Signed-in students authenticate directly with **Supabase Auth** and persist `courses`, `assignments`, and `study_sessions` to **Supabase PostgreSQL** (enforced by Row-Level Security policies where `auth.uid() = user_id`), while `supabaseData.ts`, `calibration.ts`, and `estimator.ts` compute granular pace multipliers and Estimated vs. Actual accuracy in the browser.

```mermaid
flowchart LR
  subgraph Browser["User Browser (Client)"]
    UI["Client Components\nStudyWorkspace, AuthPanel, FocusTimerPane,\nAssignmentForm, AssignmentQueue,\nWeeklyWorkloadCard, UpcomingHolidaysCard"]
    Logic["Client Logic\nsupabaseData.ts, estimator.ts,\ncalibration.ts, timer.ts, workload.ts,\ncalendarExport.ts"]
    Mem[("React Memory State\nActive timer elapsedMs + UI state")]
    LS[("window.localStorage\nstudy-estimator:checkpoints:v1")]

    UI <-->|"Calculate previews, pace, accuracy, timer ticks"| Logic
    UI <-->|"useState ticks (250 ms)"| Mem
    UI <-->|"Save/load AI study checkpoints"| LS
  end

  subgraph Vercel["Vercel (Hosting + Next.js Server)"]
    SSR["Next.js Server Components\nlayout.tsx + page.tsx"]
    HolidayAPI["GET /api/holidays\n(5s timeout + filter)"]
    AiAPI["Gemini AI Route Handlers\nPOST /api/ai-classify\nPOST /api/ai-estimate-file\nPOST /api/ai-breakdown\nPOST /api/ai-import-syllabus"]
  end

  subgraph Supabase["Supabase (Auth + PostgreSQL)"]
    Auth["Supabase Auth\n(Email/Password + JWT)"]
    DB[("Supabase Postgres (RLS)\ncourses\nassignments\nstudy_sessions")]
  end

  subgraph External["External APIs"]
    Gemini["Google Gemini API\n(GEMINI_API_KEY on server)"]
    Nager["Nager.Date Holidays API\n(NextPublicHolidays/US)"]
  end

  UI -->|"1. HTTP GET / (initial page load)"| SSR
  SSR -->|"2. HTML shell + client JS bundle"| UI

  UI <-->|"3. Sign in / Sign up / Session JWT"| Auth
  Logic <-->|"4. Authenticated CRUD queries (RLS: auth.uid() = user_id)"| DB

  UI -->|"5. GET /api/holidays"| HolidayAPI
  HolidayAPI -->|"6. HTTPS GET (5s AbortController)"| Nager
  Nager -->|"7. Holiday JSON"| HolidayAPI
  HolidayAPI -->|"8. Next 3 US holidays JSON"| UI

  UI -->|"9. POST JSON or FormData"| AiAPI
  AiAPI -->|"10. Prompt + Zod schema request"| Gemini
  Gemini -->|"11. Structured JSON output"| AiAPI
  AiAPI -->|"12. Zod-validated JSON (200 / 400 / 502 / 503)"| UI
```

---

## 2. v1 Baseline Architecture (Lab 5 — Browser `localStorage` Only)

Before adding Supabase and server-side API routes in Sprint 2, v1 ran 100% locally in the browser using `window.localStorage` (`study-estimator:assignments:v1` and `study-estimator:pace-profile:v1`) with no user accounts or backend routes.

```mermaid
flowchart LR
  subgraph Browser["User Browser (Client)"]
    UI["Client Components\nStudyWorkspace, FocusTimerPane,\nAssignmentForm, AssignmentQueue"]
    Logic["Client Logic\nestimator.ts, calibration.ts,\ntimer.ts, storage.ts"]
    LS[("window.localStorage\nassignments:v1\npace-profile:v1")]
    Mem[("React Memory State\nActive timer elapsedMs")]

    UI -->|"User actions (estimate, timer, complete)"| Logic
    Logic -->|"UI updates and notices"| UI
    Logic -->|"setItem (JSON.stringify)"| LS
    LS -->|"getItem + storage snapshot"| Logic
    UI <-->|"useState ticks (250 ms)"| Mem
  end

  subgraph Vercel["Vercel (External Hosting + Next.js Server)"]
    SSR["Next.js Server Components\nlayout.tsx + page.tsx"]
    Static["Static Assets and JS Bundles\nglobals.css + client chunks"]
  end

  UI -->|"1. HTTP GET / (initial page load)"| SSR
  SSR -->|"2. HTML shell + links"| UI
  UI -->|"3. HTTP GET /_next/static/* (CSS and JS)"| Static
  Static -->|"4. Hydrated React app bundle"| UI
```
