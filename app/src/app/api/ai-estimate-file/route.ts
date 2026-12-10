import { NextResponse } from "next/server";
import {
  AI_FILE_ESTIMATE_ERRORS,
  validateUploadFileMeta,
} from "@/lib/aiFileEstimate";
import { estimateTimeFromFile } from "@/lib/aiFileEstimateServer";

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
    fileName: uploaded.name || "upload",
    mimeType: uploaded.type || "",
    sizeBytes: uploaded.size,
  });

  if (!metaCheck.ok) {
    return NextResponse.json({ error: metaCheck.error }, { status: 400 });
  }

  const rawNotes = formData.get("notes");
  const notes = typeof rawNotes === "string" ? rawNotes : undefined;
  const bytes = new Uint8Array(await uploaded.arrayBuffer());

  const outcome = await estimateTimeFromFile({
    fileName: uploaded.name || "upload",
    mimeType: metaCheck.mimeType,
    bytes,
    notes,
  });

  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  return NextResponse.json(outcome.data, { status: 200 });
}
