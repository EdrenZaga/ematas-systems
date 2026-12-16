import { GoogleGenAI, Type } from "@google/genai";
import { TASK_BREAKDOWN_SYSTEM_PROMPT } from "../../prompts/task-breakdown";
import { resolveGeminiModel } from "./aiDifficultyServer";
import {
  AI_BREAKDOWN_ERRORS,
  aiBreakdownResponseSchema,
  type AiBreakdownRequest,
  type AiBreakdownResult,
} from "./aiTaskBreakdown";

export interface BreakdownSuccess {
  ok: true;
  status: 200;
  data: AiBreakdownResult;
}

export interface BreakdownError {
  ok: false;
  status: 502 | 503;
  error: string;
}

export type AiBreakdownOutcome = BreakdownSuccess | BreakdownError;

export type GenerateBreakdownFn = (params: {
  apiKey: string;
  model: string;
  input: AiBreakdownRequest;
}) => Promise<string | undefined>;

async function defaultGenerateBreakdown({
  apiKey,
  model,
  input,
}: {
  apiKey: string;
  model: string;
  input: AiBreakdownRequest;
}): Promise<string | undefined> {
  const ai = new GoogleGenAI({ apiKey });
  const coursePart = input.courseCode ? `Course: ${input.courseCode}\n` : "";
  const response = await ai.models.generateContent({
    model,
    contents: `${coursePart}Assignment Title: ${input.title}\nType: ${input.type}\nDifficulty: ${input.difficulty}\nTotal Estimated Minutes: ${input.estimatedMinutes}`,
    config: {
      systemInstruction: TASK_BREAKDOWN_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          checkpoints: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
                estimatedMinutes: { type: Type.INTEGER },
              },
              required: ["id", "label", "estimatedMinutes"],
            },
          },
        },
        required: ["checkpoints"],
      },
      temperature: 0.3,
    },
  });

  return response.text;
}

export function parseBreakdownJson(
  rawText: string | undefined,
): AiBreakdownResult | null {
  if (!rawText) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }

  const validated = aiBreakdownResponseSchema.safeParse(parsed);
  return validated.success ? validated.data : null;
}

/**
 * Generates 3-4 concrete checkpoints for a large assignment using Gemini.
 */
export async function generateAssignmentBreakdown(
  input: AiBreakdownRequest,
  options?: {
    apiKey?: string;
    model?: string;
    generate?: GenerateBreakdownFn;
  },
): Promise<AiBreakdownOutcome> {
  const apiKey = (options?.apiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error: AI_BREAKDOWN_ERRORS.MISSING_API_KEY,
    };
  }

  const model = resolveGeminiModel(options?.model);
  const generate = options?.generate ?? defaultGenerateBreakdown;

  let rawText: string | undefined;
  try {
    rawText = await generate({ apiKey, model, input });
  } catch {
    return {
      ok: false,
      status: 502,
      error: AI_BREAKDOWN_ERRORS.API_FAILURE,
    };
  }

  const validated = parseBreakdownJson(rawText);
  if (!validated) {
    return {
      ok: false,
      status: 502,
      error: AI_BREAKDOWN_ERRORS.INVALID_SCHEMA,
    };
  }

  return {
    ok: true,
    status: 200,
    data: validated,
  };
}
