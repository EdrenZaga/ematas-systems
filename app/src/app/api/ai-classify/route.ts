import { NextResponse } from "next/server";
import {
  AI_CLASSIFIER_ERRORS,
  aiClassifyRequestSchema,
} from "@/lib/aiDifficulty";
import { classifyAssignmentDifficulty } from "@/lib/aiDifficultyServer";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: AI_CLASSIFIER_ERRORS.INVALID_REQUEST_BODY },
      { status: 400 },
    );
  }

  const parsedRequest = aiClassifyRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    const firstIssue = parsedRequest.error.issues[0]?.message;
    return NextResponse.json(
      { error: firstIssue || AI_CLASSIFIER_ERRORS.INVALID_REQUEST_BODY },
      { status: 400 },
    );
  }

  const outcome = await classifyAssignmentDifficulty(
    parsedRequest.data.description,
  );

  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  return NextResponse.json(outcome.data, { status: 200 });
}
