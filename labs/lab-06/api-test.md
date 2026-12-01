# Lab 6: External API Route Test (`/api/holidays`)

## Endpoint Tested
- **Route:** `GET /api/holidays`
- **External API:** `https://date.nager.at/api/v3/NextPublicHolidays/US`

---

## 1. Happy Path (`200 OK`)
After restoring `date.nager.at` in `app/src/lib/holidays.ts`, refreshed the app and checked `/api/holidays`.

- **HTTP Status:** `200 OK`
- **Sample Response / UI Observation:** Returned only `date` and `localName` for the next 3 upcoming US holidays and displayed them in the **Upcoming Days Off** card.

---

## 2. Failure Case 1 — External API Down / Unreachable
Temporarily changed `date.nager.at` to `invalid.nager.at` in `app/src/lib/holidays.ts`.

- **HTTP Status:** `503 Service Unavailable` (observed in DevTools Network tab from `/api/holidays`)
- **UI Message Observed:** `"Could not reach the holiday service right now. You can still plan your study sessions as usual."` (with a **Retry** button in the **Upcoming Days Off** card)

---

## 3. Failure Case 2 — External API Slow (> 5s Timeout)
Verified `AbortController` timeout handling in `app/src/lib/holidays.ts` via automated unit tests in `app/src/lib/holidays.test.ts` (all 28 tests in `app/` passing).

- **HTTP Status:** `504 Gateway Timeout`
- **Message Verified:** `"The holiday service took too long to respond (timed out after 5 seconds). Please try again later."`

---

## 4. Failure Case 3 — Unexpected Response Format
Verified malformed / non-array payload handling in `app/src/lib/holidays.ts` via automated unit tests in `app/src/lib/holidays.test.ts` (all 28 tests in `app/` passing).

- **HTTP Status:** `502 Bad Gateway`
- **Message Verified:** `"Received an unexpected response format from the holiday service."`

---

## 5. Why the Browser Never Calls the External API Directly
Calling the external API from a server-side Next.js Route Handler (`/api/holidays`) instead of directly from browser code protects any API keys on the server, avoids browser CORS restrictions from third-party APIs, and lets our server enforce request timeouts (5 seconds via `AbortController`) and filter/validate the response down to only `date` and `localName` for the next 3 holidays before sending data to the client.
