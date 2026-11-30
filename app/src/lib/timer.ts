export const SHORT_SESSION_ERROR =
  "Study at least 1 minute to log a session.";

/** Computes total elapsed milliseconds using timestamps to avoid timer drift. */
export function computeElapsedMs(
  accumulatedMs: number,
  startedAtMs: number | null,
  isRunning: boolean,
  nowMs: number,
): number {
  const currentSegment =
    isRunning && startedAtMs !== null ? Math.max(0, nowMs - startedAtMs) : 0;
  return Math.max(0, accumulatedMs + currentSegment);
}

/** Formats elapsed seconds as HH:MM:SS. */
export function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

/**
 * Returns whole minutes to log, or null when less than 1 minute has elapsed (S2 AC 3).
 */
export function getMinutesToLog(elapsedMs: number): number | null {
  const minutes = Math.floor(Math.max(0, elapsedMs) / 60_000);
  return minutes >= 1 ? minutes : null;
}
