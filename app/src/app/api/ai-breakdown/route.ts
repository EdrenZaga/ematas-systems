import { NextResponse } from "next/server";
import {
  AI_BREAKDOWN_ERRORS,
  aiBreakdownRequestSchema,
} from "@/lib/aiTaskBreakdown";
import { generateAssignmentBreakdown } from "@/lib/aiTaskBreakdownServer";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: AI_BREAKDOWN_ERRORS.INVALID_REQUEST },
      { status: 400 },
    );
  }

  const parsed = aiBreakdownRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? AI_BREAKDOWN_ERRORS.INVALID_REQUEST,
      },
      { status: 400 },
    );
  }

  const outcome = await generateAssignmentBreakdown(parsed.data);
  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      { status: outcome.status },
    );
  }

  return NextResponse.json(outcome.data, { status: 200 });
}
