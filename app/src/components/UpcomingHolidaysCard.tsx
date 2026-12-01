"use client";

import { useCallback, useEffect, useState } from "react";
import type { PublicHoliday } from "@/lib/holidays";

function formatHolidayDate(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return isoDate;
  }
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

async function requestHolidays(): Promise<
  | { ok: true; holidays: PublicHoliday[] }
  | { ok: false; error: string }
> {
  try {
    const response = await fetch("/api/holidays", { cache: "no-store" });
    const data = (await response.json().catch(() => null)) as {
      holidays?: PublicHoliday[];
      error?: string;
    } | null;

    if (!response.ok) {
      return {
        ok: false,
        error:
          data?.error ??
          "Could not load upcoming holidays right now. Please try again.",
      };
    }

    if (!data || !Array.isArray(data.holidays)) {
      return {
        ok: false,
        error:
          "Received an unexpected response from the holiday schedule endpoint.",
      };
    }

    return { ok: true, holidays: data.holidays };
  } catch {
    return {
      ok: false,
      error:
        "Could not reach the holiday schedule service. Check your connection and try again.",
    };
  }
}

/**
 * Displays the next 3 upcoming US public holidays fetched from /api/holidays
 * so students can plan assignments and study sessions around days off.
 */
export function UpcomingHolidaysCard() {
  const [holidays, setHolidays] = useState<PublicHoliday[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await requestHolidays();
    if (result.ok) {
      setHolidays(result.holidays);
    } else {
      setHolidays([]);
      setError(result.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void requestHolidays().then((result) => {
      if (!active) {
        return;
      }
      if (result.ok) {
        setHolidays(result.holidays);
        setError(null);
      } else {
        setHolidays([]);
        setError(result.error);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      aria-label="Upcoming Holidays"
      className="bg-white border border-slate-300 rounded-xl p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Upcoming Days Off
          </h2>
          <p className="text-xs text-slate-500">
            Next 3 US public holidays to plan around
          </p>
        </div>
        {error && (
          <button
            type="button"
            onClick={() => void handleRetry()}
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
          >
            Retry
          </button>
        )}
      </div>

      {loading ? (
        <p className="mt-3 text-xs text-slate-500">
          Checking upcoming holidays...
        </p>
      ) : error ? (
        <div
          role="alert"
          className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-900"
        >
          {error}
        </div>
      ) : holidays.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">
          No upcoming holidays returned.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {holidays.map((holiday) => (
            <li
              key={`${holiday.date}-${holiday.localName}`}
              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
            >
              <span className="font-semibold text-slate-800">
                {holiday.localName}
              </span>
              <span className="text-slate-600 tabular-nums shrink-0">
                {formatHolidayDate(holiday.date)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
