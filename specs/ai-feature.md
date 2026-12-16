# AI Feature Specs: Study-Time Estimator

This document specifies the Gemini-powered AI features in `ematassystems/app/`, including API contracts, Zod validation schemas, error handling, prompt isolation, and cost estimates.

---

## 1. AI Difficulty Classifier (`/api/ai-classify`)

The **AI Difficulty Classifier** helps students choose an accurate Material Density (`Low`, `Medium`, or `High`) when creating an assignment in `AssignmentForm.tsx`. The student enters an assignment description (up to 2,000 characters—for example, a syllabus blurb, rubric, or task instructions) and clicks **"Classify with AI"**.

### Implementation & Contract
- **UI trigger:** `AssignmentForm.tsx` (`handleClassifyWithAi`)
- **API route:** `POST /api/ai-classify` ([app/src/app/api/ai-classify/route.ts](../app/src/app/api/ai-classify/route.ts))
- **Validation & error messages:** [app/src/lib/aiDifficulty.ts](../app/src/lib/aiDifficulty.ts)
  - Request schema (`aiClassifyRequestSchema`): `{ description: string }` (trimmed, `1..2000` chars).
  - Response schema (`aiClassifyResponseSchema`): `{ difficulty: "Low" | "Medium" | "High" | "Off-Topic", reason: string }`.
- **Server logic & system prompt:** [app/src/lib/aiDifficultyServer.ts](../app/src/lib/aiDifficultyServer.ts) and [app/prompts/difficulty-classifier.ts](../app/prompts/difficulty-classifier.ts).
  - Calls Gemini with `responseMimeType: "application/json"`, `responseSchema`, and `temperature: 0.2`.
  - Default model in `classifyAssignmentDifficulty` is `process.env.GEMINI_MODEL || "gemini-2.5-flash"`; `resolveGeminiModel()` (used by the eval runner) defaults to `"gemini-3.5-flash-lite"`.
- **Behavior & safety:**
  - When `"Low"`, `"Medium"`, or `"High"` is returned, the UI auto-fills the **Material Density** dropdown and displays the model's `reason` (the student can still override it manually).
  - When `"Off-Topic"` is returned (or when the input contains prompt injection), the dropdown is not modified and an inline notice instructs the student to select Material Density manually.
  - Missing `GEMINI_API_KEY` returns `503`; upstream API failures or invalid JSON/Zod responses return `502`; malformed or empty requests return `400`.
- **Evaluation:** 12-row evaluation suite in [specs/ai-eval.csv](./ai-eval.csv) and logged runs in [specs/ai-eval-results.md](./ai-eval-results.md) (latest run: **12/12, 100%** on prompt `164214e` with `gemini-3.5-flash-lite`).

### Cost Estimate (Gemini 2.5 Flash Pricing)
- **Observed token averages across 3 eval runs (32 calls total — Run 1: 3,402 in / 352 out; Run 2: 3,992 in / 355 out; Run 3: 4,774 in / 441 out):** ~**380 input tokens/call** (`380.25`) and ~**36 output tokens/call** (`35.88`).
- **Published Gemini 2.5 Flash pricing:** $0.30 per 1M input tokens and $2.50 per 1M output tokens.
- **Estimated cost per call:** `($0.30 × 380.25 / 1,000,000) + ($2.50 × 35.875 / 1,000,000)` = **$0.000204 per call** (~0.02¢).
- **Estimated monthly cost (20 calls/day × 30 days = 600 calls/month):** **$0.12/month** (`$0.1223/month`; note that the active `gemini-3.5-flash-lite` model also ran within the 15 RPM Free Tier during evals).
- **Verdict:** At roughly $0.0002 per classification (~$0.12/month at 20 calls/day), keeping the AI Difficulty Classifier enabled in production is negligible in cost and completely sustainable for student usage.

---

## 2. AI File-Upload Time Estimator (`/api/ai-estimate-file`)

The **AI File-Upload Time Estimator** lets students drag-and-drop or upload an assignment file (syllabus excerpt, rubric, prompt sheet, worksheet, or screenshot) in `AssignmentForm.tsx` ("Single File" mode) to extract a suggested title, assignment type, Material Density, and estimated study minutes.

### Implementation & Contract
- **UI trigger:** `AssignmentForm.tsx` (`handleEstimateFromFile`, drag-and-drop or file picker)
- **API route:** `POST /api/ai-estimate-file` ([app/src/app/api/ai-estimate-file/route.ts](../app/src/app/api/ai-estimate-file/route.ts)) via `multipart/form-data` (`file` required, `notes` optional).
- **Validation & supported formats:** [app/src/lib/aiFileEstimate.ts](../app/src/lib/aiFileEstimate.ts)
  - Max file size: **4 MB** (`MAX_UPLOAD_BYTES = 4 * 1024 * 1024`, aligned with Vercel's serverless request body limit). Empty files (`<= 0` bytes) and oversized files are rejected client- and server-side with inline alerts.
  - Supported MIME types / extensions: `application/pdf` (`.pdf`), `image/png` (`.png`), `image/jpeg` (`.jpg`, `.jpeg`), `image/webp` (`.webp`), `text/plain` (`.txt`), `text/markdown` (`.md`), and `text/csv` (`.csv`).
  - Response schema (`aiFileEstimateResponseSchema`):
    ```ts
    {
      title: string;            // 1..120 chars
      type: "Reading" | "Problem Set" | "Essay" | "Exam";
      difficulty: "Low" | "Medium" | "High";
      estimatedMinutes: number; // integer 10..2400
      isOffTopic: boolean;
      reason: string;           // non-empty explanation
    }
    ```
- **Server logic & system prompt:** [app/src/lib/aiFileEstimateServer.ts](../app/src/lib/aiFileEstimateServer.ts) and [app/prompts/file-estimator.ts](../app/prompts/file-estimator.ts).
  - Text uploads (`.txt`, `.md`, `.csv`) are decoded as UTF-8 and capped at `50,000` characters (`MAX_TEXT_CHARS`). Binary uploads (PDF and images) are base64-encoded as `inlineData` parts for Gemini multimodal analysis.
  - Uses `resolveGeminiModel()` (default `gemini-3.5-flash-lite`, configurable via `GEMINI_MODEL`) with `temperature: 0.2` and `responseSchema`.
  - Prompt-injection guard: system instructions require treating all file text and visuals as untrusted data and setting `isOffTopic: true` if the file is not an academic task.
- **UI behavior & student override:**
  - When `isOffTopic` is `false`, the form auto-fills `title` (if currently blank), `type`, `difficulty`, and sets the preview to **AI judged minutes** (editable numeric input from `10` to `2400` minutes).
  - The student can toggle **"Switch to app formula"** / **"Use AI file time"** at any time before saving, or **Clear** / **Re-analyze** the file.
  - When `isOffTopic` is `true`, form fields are left unchanged and an amber notice asks the student to enter details manually.
  - Error codes: `400` (missing/empty/oversized/unsupported file), `503` (missing `GEMINI_API_KEY`), `502` (Gemini failure or Zod schema mismatch).
- **Automated tests:** Covered by 6 unit tests in [app/src/lib/aiFileEstimate.test.ts](../app/src/lib/aiFileEstimate.test.ts).

---

## 3. Additional v2 AI Endpoints

Two additional AI routes are implemented in `app/` (covered by tests in [app/src/lib/batch2Upgrades.test.ts](../app/src/lib/batch2Upgrades.test.ts)):
- **AI Task Breakdown (`POST /api/ai-breakdown`):** Splits assignments with `estimatedMinutes > 120` into 3–4 concrete study checkpoints (`aiBreakdownResponseSchema`), persisted in browser `localStorage` (`study-estimator:checkpoints:v1`).
- **AI Bulk Syllabus Import (`POST /api/ai-import-syllabus`):** Parses a course syllabus file into up to 25 dated deliverable rows (`aiBulkSyllabusResponseSchema`) for selective batch insert into Supabase `assignments`.
