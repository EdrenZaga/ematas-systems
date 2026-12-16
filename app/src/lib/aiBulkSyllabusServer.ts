import { GoogleGenAI, Type } from "@google/genai";
import { BULK_SYLLABUS_SYSTEM_PROMPT } from "../../prompts/bulk-syllabus";
import {
  AI_BULK_SYLLABUS_ERRORS,
  aiBulkSyllabusResponseSchema,
  type AiBulkSyllabusResult,
} from "./aiBulkSyllabus";
import { resolveGeminiModel } from "./aiDifficultyServer";
import {
  buildGeminiFileContents,
  type FileUploadInput,
} from "./aiFileEstimateServer";
import { ASSIGNMENT_TYPES, DIFFICULTIES } from "./types";

export interface BulkSyllabusSuccess {
  ok: true;
  status: 200;
  data: AiBulkSyllabusResult;
}

export interface BulkSyllabusError {
  ok: false;
  status: 502 | 503;
  error: string;
}

export type AiBulkSyllabusOutcome = BulkSyllabusSuccess | BulkSyllabusError;

export interface SyllabusUploadInput extends FileUploadInput {
  defaultYear?: number;
  courseCode?: string;
}

export type GenerateBulkSyllabusFn = (params: {
  apiKey: string;
  model: string;
  file: SyllabusUploadInput;
}) => Promise<string | undefined>;

async function defaultGenerateBulkSyllabus({
  apiKey,
  model,
  file,
}: {
  apiKey: string;
  model: string;
  file: SyllabusUploadInput;
}): Promise<string | undefined> {
  const ai = new GoogleGenAI({ apiKey });
  const yearHint = file.defaultYear
    ? `Default academic year if omitted: ${file.defaultYear}.`
    : "";
  const courseHint = file.courseCode ? `Course: ${file.courseCode}.` : "";
  const promptInstruction =
    `Extract the major assignments, labs, readings, and exams from this syllabus (${file.fileName}). ${courseHint} ${yearHint}`.trim();

  const response = await ai.models.generateContent({
    model,
    contents: buildGeminiFileContents(file, promptInstruction),
    config: {
      systemInstruction: BULK_SYLLABUS_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isOffTopic: { type: Type.BOOLEAN },
          summary: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                dueDate: { type: Type.STRING },
                type: { type: Type.STRING, enum: [...ASSIGNMENT_TYPES] },
                difficulty: { type: Type.STRING, enum: [...DIFFICULTIES] },
                estimatedMinutes: { type: Type.INTEGER },
              },
              required: [
                "title",
                "dueDate",
                "type",
                "difficulty",
                "estimatedMinutes",
              ],
            },
          },
        },
        required: ["isOffTopic", "summary", "items"],
      },
      temperature: 0.2,
    },
  });

  return response.text;
}

export function parseBulkSyllabusJson(
  rawText: string | undefined,
): AiBulkSyllabusResult | null {
  if (!rawText) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }

  const validated = aiBulkSyllabusResponseSchema.safeParse(parsed);
  return validated.success ? validated.data : null;
}

/**
 * Extracts multiple graded assignments/exams from an uploaded syllabus via Gemini.
 */
export async function importSyllabusFromFile(
  file: SyllabusUploadInput,
  options?: {
    apiKey?: string;
    model?: string;
    generate?: GenerateBulkSyllabusFn;
  },
): Promise<AiBulkSyllabusOutcome> {
  const apiKey = (options?.apiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error: AI_BULK_SYLLABUS_ERRORS.MISSING_API_KEY,
    };
  }

  const model = resolveGeminiModel(options?.model);
  const generate = options?.generate ?? defaultGenerateBulkSyllabus;

  let rawText: string | undefined;
  try {
    rawText = await generate({ apiKey, model, file });
  } catch {
    return {
      ok: false,
      status: 502,
      error: AI_BULK_SYLLABUS_ERRORS.API_FAILURE,
    };
  }

  const validated = parseBulkSyllabusJson(rawText);
  if (!validated) {
    return {
      ok: false,
      status: 502,
      error: AI_BULK_SYLLABUS_ERRORS.INVALID_SCHEMA,
    };
  }

  return {
    ok: true,
    status: 200,
    data: validated,
  };
}
