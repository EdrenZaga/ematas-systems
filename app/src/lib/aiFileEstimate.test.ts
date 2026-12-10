import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/ai-estimate-file/route";
import {
  AI_FILE_ESTIMATE_ERRORS,
  MAX_UPLOAD_BYTES,
  resolveUploadMimeType,
  validateUploadFileMeta,
} from "./aiFileEstimate";
import {
  estimateTimeFromFile,
  parseFileEstimateJson,
} from "./aiFileEstimateServer";

describe("AI File Time Estimator", () => {
  it("resolves supported MIME types and rejects unsupported extensions", () => {
    expect(resolveUploadMimeType("syllabus.pdf", "application/pdf")).toBe(
      "application/pdf",
    );
    expect(resolveUploadMimeType("notes.md", "")).toBe("text/markdown");
    expect(resolveUploadMimeType("photo.jpg", "image/jpg")).toBe("image/jpeg");
    expect(resolveUploadMimeType("archive.zip", "application/zip")).toBeNull();
  });

  it("validates empty, oversized, and unsupported file metadata", () => {
    expect(
      validateUploadFileMeta({
        fileName: "empty.txt",
        mimeType: "text/plain",
        sizeBytes: 0,
      }),
    ).toEqual({ ok: false, error: AI_FILE_ESTIMATE_ERRORS.EMPTY_FILE });

    expect(
      validateUploadFileMeta({
        fileName: "huge.pdf",
        mimeType: "application/pdf",
        sizeBytes: MAX_UPLOAD_BYTES + 1,
      }),
    ).toEqual({ ok: false, error: AI_FILE_ESTIMATE_ERRORS.FILE_TOO_LARGE });

    expect(
      validateUploadFileMeta({
        fileName: "script.exe",
        mimeType: "application/octet-stream",
        sizeBytes: 120,
      }),
    ).toEqual({ ok: false, error: AI_FILE_ESTIMATE_ERRORS.UNSUPPORTED_TYPE });
  });

  it("returns 503 when GEMINI_API_KEY is missing", async () => {
    const outcome = await estimateTimeFromFile(
      {
        fileName: "lab.txt",
        mimeType: "text/plain",
        bytes: new TextEncoder().encode("Write a 3-page lab report"),
      },
      { apiKey: "" },
    );

    expect(outcome).toEqual({
      ok: false,
      status: 503,
      error: AI_FILE_ESTIMATE_ERRORS.MISSING_API_KEY,
    });
  });

  it("returns 502 when Gemini throws or returns invalid schema", async () => {
    const apiErrOutcome = await estimateTimeFromFile(
      {
        fileName: "rubric.pdf",
        mimeType: "application/pdf",
        bytes: new Uint8Array([1, 2, 3]),
      },
      {
        apiKey: "test-key",
        generate: async () => {
          throw new Error("Network failure");
        },
      },
    );
    expect(apiErrOutcome).toEqual({
      ok: false,
      status: 502,
      error: AI_FILE_ESTIMATE_ERRORS.API_FAILURE,
    });

    expect(parseFileEstimateJson("not-json")).toBeNull();

    const badSchemaOutcome = await estimateTimeFromFile(
      {
        fileName: "rubric.pdf",
        mimeType: "application/pdf",
        bytes: new Uint8Array([1, 2, 3]),
      },
      {
        apiKey: "test-key",
        generate: async () =>
          JSON.stringify({
            title: "Essay",
            type: "Essay",
            difficulty: "High",
            estimatedMinutes: 2, // below 10 min minimum
            isOffTopic: false,
            reason: "Too short",
          }),
      },
    );
    expect(badSchemaOutcome).toEqual({
      ok: false,
      status: 502,
      error: AI_FILE_ESTIMATE_ERRORS.INVALID_SCHEMA,
    });
  });

  it("returns 200 with validated estimate for valid model output", async () => {
    const outcome = await estimateTimeFromFile(
      {
        fileName: "midterm-guide.md",
        mimeType: "text/markdown",
        bytes: new TextEncoder().encode("Cumulative midterm chapters 1-7"),
      },
      {
        apiKey: "test-key",
        generate: async () =>
          JSON.stringify({
            title: "Cumulative Midterm Prep",
            type: "Exam",
            difficulty: "High",
            estimatedMinutes: 300,
            isOffTopic: false,
            reason: "Reviewing 7 chapters for a cumulative exam takes about 5 hours.",
          }),
      },
    );

    expect(outcome).toEqual({
      ok: true,
      status: 200,
      data: {
        title: "Cumulative Midterm Prep",
        type: "Exam",
        difficulty: "High",
        estimatedMinutes: 300,
        isOffTopic: false,
        reason: "Reviewing 7 chapters for a cumulative exam takes about 5 hours.",
      },
    });
  });

  it("POST /api/ai-estimate-file returns 400 when file is missing or unsupported", async () => {
    const emptyFormReq = new Request("http://localhost/api/ai-estimate-file", {
      method: "POST",
      body: new FormData(),
    });
    const emptyRes = await POST(emptyFormReq);
    expect(emptyRes.status).toBe(400);

    const badFileForm = new FormData();
    badFileForm.append(
      "file",
      new File(["binary"], "malware.exe", { type: "application/octet-stream" }),
    );
    const badFileReq = new Request("http://localhost/api/ai-estimate-file", {
      method: "POST",
      body: badFileForm,
    });
    const badFileRes = await POST(badFileReq);
    expect(badFileRes.status).toBe(400);
  });
});
