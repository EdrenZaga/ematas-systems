import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/ai-classify/route";
import { AI_CLASSIFIER_ERRORS } from "./aiDifficulty";
import {
  classifyAssignmentDifficulty,
  parseClassifierJson,
} from "./aiDifficultyServer";

describe("AI Difficulty Classifier", () => {
  it("returns 503 with a clear error when GEMINI_API_KEY is missing", async () => {
    const outcome = await classifyAssignmentDifficulty("Write a 5-page essay", {
      apiKey: "",
    });

    expect(outcome).toEqual({
      ok: false,
      status: 503,
      error: AI_CLASSIFIER_ERRORS.MISSING_API_KEY,
    });
  });

  it("returns 502 when Gemini throws an API error", async () => {
    const outcome = await classifyAssignmentDifficulty("Solve 10 calculus problems", {
      apiKey: "test-key",
      generate: async () => {
        throw new Error("Upstream quota error");
      },
    });

    expect(outcome).toEqual({
      ok: false,
      status: 502,
      error: AI_CLASSIFIER_ERRORS.API_FAILURE,
    });
  });

  it("returns 502 when Gemini returns invalid JSON or fails Zod schema validation", async () => {
    expect(parseClassifierJson("not-json")).toBeNull();
    expect(
      parseClassifierJson(JSON.stringify({ difficulty: "Extreme", reason: "Hard" })),
    ).toBeNull();

    const outcome = await classifyAssignmentDifficulty("Read chapters 1-3", {
      apiKey: "test-key",
      generate: async () =>
        JSON.stringify({ difficulty: "Unknown", reason: "Bad enum" }),
    });

    expect(outcome).toEqual({
      ok: false,
      status: 502,
      error: AI_CLASSIFIER_ERRORS.INVALID_SCHEMA,
    });
  });

  it("returns 200 with validated difficulty and reason for valid model output", async () => {
    const outcome = await classifyAssignmentDifficulty(
      "Build a full-stack database project with migrations and tests",
      {
        apiKey: "test-key",
        model: "gemini-3.5-flash-lite",
        generate: async () =>
          JSON.stringify({
            difficulty: "High",
            reason: "Multi-part coding and database deliverables require deep work.",
          }),
      },
    );

    expect(outcome).toEqual({
      ok: true,
      status: 200,
      data: {
        difficulty: "High",
        reason: "Multi-part coding and database deliverables require deep work.",
      },
    });
  });

  it("POST /api/ai-classify returns 400 on empty description or malformed JSON", async () => {
    const badJsonReq = new Request("http://localhost/api/ai-classify", {
      method: "POST",
      body: "{bad",
    });
    const badJsonRes = await POST(badJsonReq);
    expect(badJsonRes.status).toBe(400);

    const emptyDescReq = new Request("http://localhost/api/ai-classify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: "   " }),
    });
    const emptyDescRes = await POST(emptyDescReq);
    expect(emptyDescRes.status).toBe(400);
  });
});
