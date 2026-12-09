import { GoogleGenAI, Type } from "@google/genai";
import { DIFFICULTY_CLASSIFIER_SYSTEM_PROMPT } from "../../prompts/difficulty-classifier";
import {
  AI_CLASSIFIER_ERRORS,
  AI_DIFFICULTY_VALUES,
  aiClassifyResponseSchema,
  type AiDifficultyResult,
} from "./aiDifficulty";

export interface ClassifyOutcome {
  ok: true;
  status: 200;
  data: AiDifficultyResult;
}

export interface ClassifyErrorOutcome {
  ok: false;
  status: 502 | 503;
  error: string;
}

export type AiClassifyOutcome = ClassifyOutcome | ClassifyErrorOutcome;

export interface TokenUsage {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface GeminiGenerationResult {
  text: string | undefined;
  usage: TokenUsage;
}

export type GenerateClassificationFn = (params: {
  apiKey: string;
  model: string;
  description: string;
}) => Promise<string | undefined>;

export function resolveGeminiModel(override?: string): string {
  return (
    (override ?? process.env.GEMINI_MODEL)?.trim() || "gemini-3.5-flash-lite"
  );
}

export async function generateWithGemini({
  apiKey,
  model,
  description,
}: {
  apiKey: string;
  model: string;
  description: string;
}): Promise<GeminiGenerationResult> {
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model,
    contents: `Assignment description:\n${description}`,
    config: {
      systemInstruction: DIFFICULTY_CLASSIFIER_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          difficulty: {
            type: Type.STRING,
            enum: [...AI_DIFFICULTY_VALUES],
          },
          reason: {
            type: Type.STRING,
          },
        },
        required: ["difficulty", "reason"],
      },
      temperature: 0.2,
    },
  });

  return {
    text: response.text,
    usage: {
      promptTokens: response.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
      totalTokens: response.usageMetadata?.totalTokenCount ?? 0,
    },
  };
}

async function defaultGenerateClassification(params: {
  apiKey: string;
  model: string;
  description: string;
}): Promise<string | undefined> {
  const result = await generateWithGemini(params);
  return result.text;
}

/**
 * Parses and validates raw JSON text returned by Gemini against aiClassifyResponseSchema.
 */
export function parseClassifierJson(rawText: string | undefined): AiDifficultyResult | null {
  if (!rawText) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }

  const validated = aiClassifyResponseSchema.safeParse(parsed);
  return validated.success ? validated.data : null;
}

/**
 * Classifies an assignment description using Gemini and validates the structured JSON output.
 */
export async function classifyAssignmentDifficulty(
  description: string,
  options?: {
    apiKey?: string;
    model?: string;
    generate?: GenerateClassificationFn;
  },
): Promise<AiClassifyOutcome> {
  const apiKey = (options?.apiKey ?? process.env.GEMINI_API_KEY)?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error: AI_CLASSIFIER_ERRORS.MISSING_API_KEY,
    };
  }

  const model =
    (options?.model ?? process.env.GEMINI_MODEL)?.trim() || "gemini-2.5-flash";
  const generate = options?.generate ?? defaultGenerateClassification;

  let rawText: string | undefined;
  try {
    rawText = await generate({ apiKey, model, description });
  } catch {
    return {
      ok: false,
      status: 502,
      error: AI_CLASSIFIER_ERRORS.API_FAILURE,
    };
  }

  const validated = parseClassifierJson(rawText);
  if (!validated) {
    return {
      ok: false,
      status: 502,
      error: AI_CLASSIFIER_ERRORS.INVALID_SCHEMA,
    };
  }

  return {
    ok: true,
    status: 200,
    data: validated,
  };
}
