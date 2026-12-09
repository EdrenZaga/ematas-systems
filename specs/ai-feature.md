# AI Feature Spec: AI Difficulty Classifier

The **AI Difficulty Classifier** helps students choose an accurate Material Density (`Low`, `Medium`, or `High`) when creating an assignment in the Study-Time Estimator. In the assignment form, the student enters an assignment description (for example, a syllabus blurb, rubric, or task instructions) and clicks **"Classify with AI"**. The app sends the description to a Next.js server route (`/api/ai-classify`) backed by the Gemini API, which returns structured JSON in the shape `{ difficulty: "Low" | "Medium" | "High" | "Off-Topic", reason: string }` validated with Zod. When the classifier returns `"Low"`, `"Medium"`, or `"High"`, the UI auto-fills the Material Density dropdown and shows the brief reason; if the input is `"Off-Topic"` or if the API key is missing, the request fails, or the model returns an invalid schema, the UI displays a clear inline error or notice and leaves the student free to select the difficulty manually.

## Cost Estimate (Gemini 2.5 Flash Pricing)

- **Observed token averages across 3 eval runs (32 calls total — Run 1: 3,402 in / 352 out; Run 2: 3,992 in / 355 out; Run 3: 4,774 in / 441 out):** ~**380 input tokens/call** (`380.25`) and ~**36 output tokens/call** (`35.88`).
- **Published Gemini 2.5 Flash pricing:** $0.30 per 1M input tokens and $2.50 per 1M output tokens.
- **Estimated cost per call:** `($0.30 × 380.25 / 1,000,000) + ($2.50 × 35.875 / 1,000,000)` = **$0.000204 per call** (~0.02¢).
- **Estimated monthly cost (20 calls/day × 30 days = 600 calls/month):** **$0.12/month** (`$0.1223/month`; note that the active `gemini-3.5-flash-lite` model also ran within the 15 RPM Free Tier during evals).
- **Verdict:** At roughly $0.0002 per classification (~$0.12/month at 20 calls/day), keeping the AI Difficulty Classifier enabled in production is negligible in cost and completely sustainable for student usage.
