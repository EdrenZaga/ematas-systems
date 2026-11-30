import { describe, expect, it } from "vitest";
import {
  SHORT_SESSION_ERROR,
  computeElapsedMs,
  formatClock,
  getMinutesToLog,
} from "./timer";

describe("timer helpers (S2 AC 1, AC 2, AC 3)", () => {
  it("formats seconds as HH:MM:SS", () => {
    expect(formatClock(0)).toBe("00:00:00");
    expect(formatClock(42)).toBe("00:00:42");
    expect(formatClock(125)).toBe("00:02:05");
    expect(formatClock(3661)).toBe("01:01:01");
  });

  it("computes timestamp-based elapsed milliseconds across pause and resume", () => {
    // 10s accumulated before pause + 15s since resume
    expect(computeElapsedMs(10_000, 100_000, true, 115_000)).toBe(25_000);
    // While paused, ignores startedAtMs
    expect(computeElapsedMs(10_000, 100_000, false, 150_000)).toBe(10_000);
  });

  it("blocks logging when less than 1 minute has elapsed (S2 AC 3)", () => {
    expect(getMinutesToLog(0)).toBeNull();
    expect(getMinutesToLog(59_999)).toBeNull();
    expect(SHORT_SESSION_ERROR).toBe(
      "Study at least 1 minute to log a session.",
    );
  });

  it("returns whole elapsed minutes when at least 1 minute has elapsed (S2 AC 2)", () => {
    expect(getMinutesToLog(60_000)).toBe(1);
    expect(getMinutesToLog(155_000)).toBe(2);
  });
});
