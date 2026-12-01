# Codebase Analysis: `ematassystems/app/`

This document breaks down the **Study-Time Estimator** web app inside `ematassystems/app/`—how its folders are organized, where each file actually runs (browser vs. server vs. configuration), and how big the codebase is.

---

## 1. Every Directory and Its Purpose

| Directory | Purpose |
|---|---|
| `app/` | Root of the Next.js (TypeScript + Tailwind CSS) application. Holds configuration files, dependency manifests, and the `src/` and `public/` folders. |
| `app/public/` | Static image assets (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`) served directly at the root URL if referenced. *(All five are currently empty placeholder SVGs from the Next.js starter template.)* |
| `app/src/` | All application source code and automated unit tests. |
| `app/src/app/` | **Next.js App Router** entry point. Defines the global HTML shell (`layout.tsx`), global styles (`globals.css`), favicon (`favicon.ico`), the home page (`page.tsx`), and a basic smoke test (`smoke.test.ts`). |
| `app/src/components/` | **React UI components** that make up the interactive split-screen workspace (`StudyWorkspace.tsx`, `FocusTimerPane.tsx`, `AssignmentForm.tsx`, `AssignmentQueue.tsx`). |
| `app/src/lib/` | **Core business logic, types, and browser persistence** (`constants.ts`, `types.ts`, `estimator.ts`, `calibration.ts`, `timer.ts`, `storage.ts`) plus their Vitest unit tests (`*.test.ts`). Keeping math and storage logic here makes it easy to test without needing a browser UI. |

> **Note:** Build artifacts (`app/.next/`) and installed packages (`app/node_modules/`) are generated automatically and excluded from source control.

---

## 2. Where Each File Runs (Browser vs. Server vs. Configuration)

In a Next.js App Router app, code can run on the **server**, in the **browser**, or only during **build/tooling**.

### Runs on the Server (Next.js Server Components)
- `src/app/layout.tsx` — Defines the outer `<html>` and `<body>` wrapper and page metadata (`"Study-Time Estimator"`). Has no `"use client"` directive, so it runs on the server.
- `src/app/page.tsx` — The `/` route. Also a Server Component; its only job right now is rendering `<StudyWorkspace />`.
- *(Note: There are **no** backend API routes like `src/app/api/...` and **no** server-side database connections in `app/` yet.)*

### Runs in the Browser (Client Components & Client Logic)
Every interactive piece starts with `"use client"` at the top of the file, telling Next.js to send its JavaScript to the browser so React can handle clicks, forms, timers, and `localStorage`:
- `src/components/StudyWorkspace.tsx` — Main client container holding timer state and connecting all panes to `localStorage`.
- `src/components/FocusTimerPane.tsx` — Left-top dark timer card (`HH:MM:SS` clock, Pause/Resume, Log Session, Mark Complete).
- `src/components/AssignmentForm.tsx` — Left-bottom form for adding assignments with a live study-time estimate preview.
- `src/components/AssignmentQueue.tsx` — Right-hand list of Active and Recently Completed assignments, pace pills, and progress bars.
- `src/lib/storage.ts` — Reads and writes `window.localStorage` (also includes `typeof window === "undefined"` guards and `getServer*Snapshot` helpers so Next.js's initial HTML pre-render on the server does not crash).
- `src/lib/estimator.ts`, `src/lib/calibration.ts`, `src/lib/timer.ts`, `src/lib/constants.ts`, `src/lib/types.ts` — Pure TypeScript helpers and types imported by the browser components to validate inputs, calculate estimates, track elapsed milliseconds, and calibrate personal pace.
- `src/app/globals.css` — Tailwind CSS styles shipped to the browser to style the page.

### Configuration, Tooling, and Documentation (Neither Browser nor App Server)
These files tell Node.js, Next.js, TypeScript, Tailwind, ESLint, and Vitest how to build, check, and test the app:
- `package.json` & `package-lock.json` — Dependencies (`next`, `react`, `react-dom`, `tailwindcss`, `vitest`, `eslint`, `typescript`) and scripts (`dev`, `build`, `start`, `lint`, `test`).
- `next.config.ts` — Next.js build settings (`cacheComponents`, `partialPrefetching`, Turbopack CSS loader).
- `tsconfig.json` & `next-env.d.ts` — TypeScript compiler rules and the `@/*` path alias mapping to `./src/*`.
- `postcss.config.mjs` — Connects Tailwind CSS (`@tailwindcss/postcss`) into the CSS build step.
- `eslint.config.mjs` — Code-quality and Next.js linting rules.
- `vitest.config.mts` — Test runner configuration (`vitest run`).
- `README.md` & `AGENTS.md` — Developer documentation and instructions.

### Automated Tests (Run Locally via `npm test`)
- `src/app/smoke.test.ts`
- `src/lib/constants.test.ts`
- `src/lib/estimator.test.ts`
- `src/lib/calibration.test.ts`
- `src/lib/timer.test.ts`

---

## 3. Total Lines of Code (Excluding `node_modules` and `.next`)

| Category | Lines (`wc -l`) |
|---|---:|
| Application & library source code (`src/`, excluding tests) | 1,472 |
| Unit tests (`src/**/*.test.ts`) | 332 |
| **Total handwritten `src/` code** | **1,804** |
| Configuration & docs (`package.json`, `tsconfig.json`, `next.config.ts`, `README.md`, etc.) | 171 |
| Auto-generated `package-lock.json` | 8,540 |
| `public/*.svg` (0 lines) + `src/app/favicon.ico` (12 lines) | 12 |
| **Total across all files in `app/` (excluding `node_modules` & `.next`)** | **10,527** |

In short: the actual app you wrote and maintain in `src/` is **1,804 lines** (1,472 lines of app code + 332 lines of tests). Almost everything runs in the browser today, using `localStorage` instead of a remote database.
