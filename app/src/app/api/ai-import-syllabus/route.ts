import { NextResponse } from "next/server";
import { importSyllabusFromFile } from "@/lib/aiBulkSyllabusServer";
import {
  AI_FILE_ESTIMATE_ERRORS,
  validateUploadFileMeta,
} from "@/lib/aiFileEstimate";

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: AI_FILE_ESTIMATE_ERRORS.MISSING_FILE },
      { status: 400 },
    );
  }

  const uploaded = formData.get("file");
  if (!(uploaded instanceof File)) {
    return NextResponse.json(
      { error: AI_FILE_ESTIMATE_ERRORS.MISSING_FILE },
      { status: 400 },
    );
  }

  const metaCheck = validateUploadFileMeta({
    fileName: uploaded.name || "syllabus",
    mimeType: uploaded.type || "",
    sizeBytes: uploaded.size,
  });

  if (!metaCheck.ok) {
    return NextResponse.json({ error: metaCheck.error }, { status: 400 });
  }

  const rawCourseCode = formData.get("courseCode");
  const rawDefaultYear = formData.get("defaultYear");
  const parsedYear = Number(rawDefaultYear);
  const defaultYear =
    Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
      ? parsedYear
      : new Date().getFullYear();

  const bytes = new Uint8Array(await uploaded.arrayBuffer());
  const outcome = await importSyllabusFromFile({
    fileName: uploaded.name || "syllabus",
    mimeType: metaCheck.mimeType,
    bytes,
    courseCode:
      typeof rawCourseCode === "string" ? rawCourseCode.trim() : undefined,
    defaultYear,
  });

  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  return NextResponse.json(outcome.data, { status: 200 });
}
