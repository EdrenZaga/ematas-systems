import { NextResponse } from "next/server";
import { fetchUpcomingHolidays } from "@/lib/holidays";

export async function GET() {
  const result = await fetchUpcomingHolidays();

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({ holidays: result.holidays }, { status: 200 });
}
