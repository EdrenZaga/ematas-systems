import { GoogleGenAI, Type } from "@google/genai";
import { FILE_ESTIMATOR_SYSTEM_PROMPT } from "../../prompts/file-estimator";
import { resolveGeminiModel } from "./aiDifficultyServer";
import {
  AI_FILE_ESTIMATE_ERRORS,
  aiFileEstimateResponseSchema,
  type AiFileEstimateResult,
  type SupportedUploadMimeType,
} from "./aiFileEstimate";
import { ASSIGNMENT_TYPES, DIFFICULTIES } from "./types";

export interface FileEstimateSuccess {
  ok: true;
  status: 200;
  data: AiFileEstimateResult;
}

export interface FileEstimateError {
  ok: false;
  status: 502 | 503;
  error: string;
}

export type AiFileEstimateOutcome = FileEstimateSuccess | FileEstimateError;

export interface FileUploadInput {
  fileName: string;
  mimeType: SupportedUploadMimeType;
  bytes: Uint8Array;
  notes?: string;
}

export type GenerateFileEstimateFn = (params: {
  apiKey: string;
  model: string;
  file: FileUploadInput;
}) => Promise<string | undefined>;

const TEXT_MIME_TYPES = new Set<SupportedUploadMimeType>([
  "text/plain",
  "text/markdown",
  "text/csv",
]);

const MAX_TEXT_CHARS = 50000;

export function buildGeminiFileContents(
  file: FileUploadInput,
  promptInstruction?: string,
) {
  const notesLine = file.notes?.trim()
    ? `\nStudent notes: ${file.notes.trim()}`
    : "";

  if (TEXT_MIME_TYPES.has(file.mimeType)) {
    const decoded = new TextDecoder("utf-8", { fatal: false }).decode(
      file.bytes,
    );
    const trimmed = decoded.slice(0, MAX_TEXT_CHARS);
    return [
      {
        text: `${promptInstruction ?? `Uploaded file: ${file.fileName} (${file.mimeType})`}${notesLine}\n\nFile contents:\n${trimmed}`,
      },
    ];
  }

  const base64Data = Buffer.from(file.bytes).toString("base64");
  return [
    {
      text: `${promptInstruction ?? `Analyze this uploaded assignment file (${file.fileName}) and estimate the study/work time.`}${notesLine}`,
    },
    {
      inlineData: {
        data: base64Data,
        mimeType: file.mimeType,
      },
    },
  ];
}

async function defaultGenerateFileEstimate({
  apiKey,
  model,
  file,
}: {
  apiKey: string;
  model: string;
  file: FileUploadInput;
}): Promise<string | undefined> {
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model,
    contents: buildGeminiFileContents(file),
    config: {
      systemInstruction: FILE_ESTIMATOR_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          type: { type: Type.STRING, enum: [...ASSIGNMENT_TYPES] },
          difficulty: { type: Type.STRING, enum: [...DIFFICULTIES] },
          estimatedMinutes: { type: Type.INTEGER },
          isOffTopic: { type: Type.BOOLEAN },
          reason: { type: Type.STRING },
        },
        required: [
          "title",
          "type",
          "difficulty",
          "estimatedMinutes",
          "isOffTopic",
          "reason",
        ],
      },
      temperature: 0.2,
    },
  });

  return response.text;
}

/**
 * Parses and validates raw JSON returned by Gemini against aiFileEstimateResponseSchema.
 */
export function parseFileEstimateJson(
  rawText: string | undefined,
): AiFileEstimateResult | null {
  if (!rawText) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }

  const validated = aiFileEstimateResponseSchema.safeParse(parsed);
  return validated.success ? validated.data : null;
}

/**
 * Estimates study time, type, and difficulty from an uploaded file via Gemini.
 */
export async function estimateTimeFromFile(
  file: FileUploadInput,
  options?: {
    apiKey?: string;
    model?: string;
    generate?: GenerateFileEstimateFn;
  },
): Promise<AiFileEstimateOutcome> {
  const apiKey = (options?.apiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error: AI_FILE_ESTIMATE_ERRORS.MISSING_API_KEY,
    };
  }

  const model = resolveGeminiModel(options?.model);
  const generate = options?.generate ?? defaultGenerateFileEstimate;

  let rawText: string | undefined;
  try {
    rawText = await generate({ apiKey, model, file });
  } catch {
    return {
      ok: false,
      status: 502,
      error: AI_FILE_ESTIMATE_ERRORS.API_FAILURE,
    };
  }

  const validated = parseFileEstimateJson(rawText);
  if (!validated) {
    return {
      ok: false,
      status: 502,
      error: AI_FILE_ESTIMATE_ERRORS.INVALID_SCHEMA,
    };
  }

  return {
    ok: true,
    status: 200,
    data: validated,
  };
}
