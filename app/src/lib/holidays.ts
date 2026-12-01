export const NAGER_HOLIDAYS_URL =
  "https://date.nager.at/api/v3/NextPublicHolidays/US";
export const HOLIDAY_FETCH_TIMEOUT_MS = 5000;
export const UPCOMING_HOLIDAY_LIMIT = 3;

export interface PublicHoliday {
  date: string;
  localName: string;
}

export type HolidayFetchResult =
  | { ok: true; holidays: PublicHoliday[] }
  | { ok: false; status: number; error: string };

function isValidHolidayRecord(
  item: unknown,
): item is { date: string; localName: string } {
  if (!item || typeof item !== "object") {
    return false;
  }
  const record = item as Record<string, unknown>;
  return (
    typeof record.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(record.date) &&
    typeof record.localName === "string" &&
    record.localName.trim().length > 0
  );
}

/**
 * Fetches the next 3 upcoming US public holidays from Nager.Date.
 * Maps network failures, 5-second timeouts, and malformed payloads to
 * user-friendly error messages and HTTP status codes.
 */
export async function fetchUpcomingHolidays(
  fetchFn: typeof fetch = fetch,
  timeoutMs: number = HOLIDAY_FETCH_TIMEOUT_MS,
): Promise<HolidayFetchResult> {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchFn(NAGER_HOLIDAYS_URL, {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    clearTimeout(timerId);
    const isAbort =
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError");

    if (isAbort) {
      return {
        ok: false,
        status: 504,
        error:
          "The holiday service took too long to respond (timed out after 5 seconds). Please try again later.",
      };
    }

    return {
      ok: false,
      status: 503,
      error:
        "Could not reach the holiday service right now. You can still plan your study sessions as usual.",
    };
  }

  clearTimeout(timerId);

  if (!response.ok) {
    return {
      ok: false,
      status: 502,
      error: `The holiday service is temporarily unavailable (status ${response.status}).`,
    };
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return {
      ok: false,
      status: 502,
      error:
        "Received an unexpected response format from the holiday service.",
    };
  }

  if (!Array.isArray(payload)) {
    return {
      ok: false,
      status: 502,
      error:
        "Received an unexpected response format from the holiday service.",
    };
  }

  const upcomingSlice = payload.slice(0, UPCOMING_HOLIDAY_LIMIT);
  if (!upcomingSlice.every(isValidHolidayRecord)) {
    return {
      ok: false,
      status: 502,
      error:
        "Received an unexpected response format from the holiday service.",
    };
  }

  const holidays: PublicHoliday[] = upcomingSlice.map((item) => ({
    date: item.date,
    localName: item.localName.trim(),
  }));

  return { ok: true, holidays };
}
