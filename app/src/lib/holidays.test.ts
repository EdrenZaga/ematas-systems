import { describe, expect, it } from "vitest";
import { fetchUpcomingHolidays } from "./holidays";

describe("fetchUpcomingHolidays", () => {
  it("returns only date and localName for the next 3 holidays", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify([
          { date: "2026-12-25", localName: "Christmas Day", name: "Christmas Day", countryCode: "US" },
          { date: "2027-01-01", localName: "New Year's Day", name: "New Year's Day", countryCode: "US" },
          { date: "2027-01-18", localName: "Martin Luther King, Jr. Day", countryCode: "US" },
          { date: "2027-02-15", localName: "Washington's Birthday", countryCode: "US" },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const result = await fetchUpcomingHolidays(mockFetch, 5000);
    expect(result).toEqual({
      ok: true,
      holidays: [
        { date: "2026-12-25", localName: "Christmas Day" },
        { date: "2027-01-01", localName: "New Year's Day" },
        { date: "2027-01-18", localName: "Martin Luther King, Jr. Day" },
      ],
    });
  });

  it("returns 503 when external API is unreachable", async () => {
    const mockFetch: typeof fetch = async () => {
      throw new TypeError("fetch failed");
    };

    const result = await fetchUpcomingHolidays(mockFetch, 5000);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(503);
      expect(result.error).toContain("Could not reach");
    }
  });

  it("returns 502 when external API responds with an HTTP error status", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response("Service Unavailable", { status: 503 });

    const result = await fetchUpcomingHolidays(mockFetch, 5000);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(502);
    }
  });

  it("returns 504 when external API times out after timeoutMs", async () => {
    const slowFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });

    const result = await fetchUpcomingHolidays(slowFetch, 20);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(504);
      expect(result.error).toContain("timed out after 5 seconds");
    }
  });

  it("returns 502 when external API returns an unexpected response format", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ message: "not an array" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });

    const result = await fetchUpcomingHolidays(mockFetch, 5000);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(502);
      expect(result.error).toContain("unexpected response format");
    }
  });
});
