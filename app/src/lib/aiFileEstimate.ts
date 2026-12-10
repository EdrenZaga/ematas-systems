import { z } from "zod";
import { ASSIGNMENT_TYPES, DIFFICULTIES } from "./types";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (fits within Vercel's serverless body limit)

export const SUPPORTED_UPLOAD_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/markdown",
  "text/csv",
] as const;

export type SupportedUploadMimeType =
  (typeof SUPPORTED_UPLOAD_MIME_TYPES)[number];

const EXTENSION_TO_MIME: Record<string, SupportedUploadMimeType> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".csv": "text/csv",
};

export const FILE_UPLOAD_ACCEPT =
  ".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/markdown,text/csv";

export const aiFileEstimateResponseSchema = z.object({
  title: z.string().trim().min(1).max(120),
  type: z.enum(ASSIGNMENT_TYPES),
  difficulty: z.enum(DIFFICULTIES),
  estimatedMinutes: z.number().int().min(10).max(2400),
  isOffTopic: z.boolean(),
  reason: z
    .string()
    .trim()
    .min(1, "Estimator response did not include a reason."),
});

export type AiFileEstimateResult = z.infer<typeof aiFileEstimateResponseSchema>;

export const AI_FILE_ESTIMATE_ERRORS = {
  MISSING_API_KEY:
    "AI file estimation is unavailable because GEMINI_API_KEY is not configured. Enter your estimate manually.",
  MISSING_FILE: "Choose a file (PDF, image, or text) before estimating.",
  EMPTY_FILE: "The uploaded file is empty. Choose a file with assignment details.",
  UNSUPPORTED_TYPE:
    "Unsupported file type. Upload a PDF, PNG/JPG/WebP image, or .txt/.md/.csv file.",
  FILE_TOO_LARGE:
    "File is too large (max 4 MB). Upload a smaller file or screenshot.",
  INVALID_SCHEMA:
    "AI returned an unexpected format for this file. Please try again or enter your estimate manually.",
  API_FAILURE:
    "Could not analyze the file with Gemini right now. Please enter your estimate manually.",
} as const;

/**
 * Resolves a browser-supplied MIME type or filename extension into a supported MIME type.
 */
export function resolveUploadMimeType(
  fileName: string,
  rawMimeType: string,
): SupportedUploadMimeType | null {
  const normalizedMime = rawMimeType.trim().toLowerCase();
  if (normalizedMime === "image/jpg") {
    return "image/jpeg";
  }
  if (
    (SUPPORTED_UPLOAD_MIME_TYPES as readonly string[]).includes(normalizedMime)
  ) {
    return normalizedMime as SupportedUploadMimeType;
  }

  const lowerName = fileName.trim().toLowerCase();
  const dotIndex = lowerName.lastIndexOf(".");
  if (dotIndex >= 0) {
    const ext = lowerName.slice(dotIndex);
    return EXTENSION_TO_MIME[ext] ?? null;
  }

  return null;
}

/**
 * Validates uploaded file metadata (non-empty, <= 4 MB, supported MIME/extension).
 */
export function validateUploadFileMeta(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): { ok: true; mimeType: SupportedUploadMimeType } | { ok: false; error: string } {
  if (params.sizeBytes <= 0) {
    return { ok: false, error: AI_FILE_ESTIMATE_ERRORS.EMPTY_FILE };
  }
  if (params.sizeBytes > MAX_UPLOAD_BYTES) {
    return { ok: false, error: AI_FILE_ESTIMATE_ERRORS.FILE_TOO_LARGE };
  }

  const resolvedMime = resolveUploadMimeType(params.fileName, params.mimeType);
  if (!resolvedMime) {
    return { ok: false, error: AI_FILE_ESTIMATE_ERRORS.UNSUPPORTED_TYPE };
  }

  return { ok: true, mimeType: resolvedMime };
}
