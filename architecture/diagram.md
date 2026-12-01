# Architecture Diagrams: `ematassystems/app/`

Visual architecture of the **Study-Time Estimator** (`ematassystems/app/`) today (Lab 5) and after adding a **Supabase** database in Lab 6.

---

## 1. Current Architecture (v1 — Browser `localStorage` Only)

Today, **Vercel** hosts the Next.js app and runs the initial Server Component render (`RootLayout` + `Home`) when you load `/`. Once the page hydrates in the browser, all interactive logic (`StudyWorkspace`, `estimator.ts`, `calibration.ts`, `timer.ts`, `storage.ts`) runs locally in the browser and persists data in `window.localStorage`. There are no backend API routes or external databases yet.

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
    SSR["Next.js Server Components\nlayout.tsx + page.tsx\n+ SSR shell of StudyWorkspace"]
    Static["Static Assets and JS Bundles\nglobals.css + client chunks"]
  end

  UI -->|"1. HTTP GET / (initial page load)"| SSR
  SSR -->|"2. HTML shell (Loading state) + links"| UI
  UI -->|"3. HTTP GET /_next/static/* (CSS and JS)"| Static
  Static -->|"4. Hydrated React app bundle"| UI
```

---

## 2. Planned Architecture (Lab 6 — Adding Supabase Database)

In Lab 6, persistent data (`assignments` and `pace_profile`) moves out of browser-only `localStorage` into a **Supabase Postgres** database (with **Supabase Auth** for user sign-in), accessed through Next.js API routes / server helpers running on Vercel so data persists across browsers and devices.

```mermaid
flowchart LR
  subgraph Browser["User Browser (Client)"]
    UI["Client Components\nStudyWorkspace, FocusTimerPane,\nAssignmentForm, AssignmentQueue"]
    Logic["Client Logic\nestimator.ts, calibration.ts, timer.ts"]
    Mem[("React Memory State\nActive timer + UI state")]

    UI <-->|"Calculate previews and ticks"| Logic
    UI <-->|"useState ticks (250 ms)"| Mem
  end

  subgraph Vercel["Vercel (External Hosting + Next.js Server)"]
    SSR["Next.js Server Components\nlayout.tsx + page.tsx"]
    API["Next.js Server / API Routes\n(/api/assignments, /api/pace-profile)\n+ Supabase Server Client"]
  end

  subgraph Supabase["Supabase (External Backend Service)"]
    Auth["Supabase Auth\n(User Session / JWT)"]
    DB[("Supabase Postgres Database\nassignments table\npace_profile table")]
  end

  UI -->|"1. HTTP GET / (initial load)"| SSR
  SSR -->|"2. HTML shell + JS bundle"| UI

  UI <-->|"3. Sign in / session token"| Auth
  UI -->|"4. fetch GET/POST/PATCH (JSON + auth)"| API
  API -->|"5. Verify user session"| Auth
  Auth -->|"6. Verified user ID"| API
  API -->|"7. SQL / PostgREST queries (RLS)"| DB
  DB -->|"8. Saved rows / updated pace profile"| API
  API -->|"9. JSON response (200 / 201)"| UI
```
