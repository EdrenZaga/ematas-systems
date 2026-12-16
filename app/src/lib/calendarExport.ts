import type { Assignment } from "./types";
import { formatDuration } from "./estimator";

export interface CalendarExportOptions {
  startDate?: string;
  startHour?: number;
  durationMinutes?: number;
  now?: Date;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function formatLocalIcsDateTime(isoDate: string, hour: number, minute: number): string {
  const compact = isoDate.replace(/-/g, "");
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${compact}T${pad(hour)}${pad(minute)}00`;
}

function addMinutesToLocalSlot(
  isoDate: string,
  startHour: number,
  durationMinutes: number,
): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const start = new Date(y, m - 1, d, startHour, 0, 0);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${end.getFullYear()}${pad(end.getMonth() + 1)}${pad(end.getDate())}` +
    `T${pad(end.getHours())}${pad(end.getMinutes())}00`
  );
}

/**
 * Generates an RFC 5545 .ics calendar string for a study block without OAuth.
 */
export function buildAssignmentIcs(
  assignment: Assignment,
  options?: CalendarExportOptions,
): string {
  const startDate = options?.startDate || assignment.dueDate;
  const startHour = Math.min(23, Math.max(0, options?.startHour ?? 18));
  const durationMinutes = Math.max(
    15,
    Math.round(options?.durationMinutes ?? assignment.estimatedMinutes),
  );

  const summaryPrefix = assignment.courseCode
    ? `[${assignment.courseCode}] `
    : "";
  const summary = `Study: ${summaryPrefix}${assignment.title}`;
  const description = [
    assignment.courseCode
      ? `Course: ${assignment.courseCode}${assignment.courseName ? ` (${assignment.courseName})` : ""}`
      : null,
    `Type: ${assignment.type}`,
    `Difficulty: ${assignment.difficulty}`,
    `Estimated block: ${formatDuration(durationMinutes)}`,
    `Due date: ${assignment.dueDate}`,
  ]
    .filter(Boolean)
    .join("\n");

  const dtStamp = formatUtcTimestamp(options?.now ?? new Date());
  const dtStart = formatLocalIcsDateTime(startDate, startHour, 0);
  const dtEnd = addMinutesToLocalSlot(startDate, startHour, durationMinutes);
  const uid = `study-${assignment.id}-${startDate}@study-estimator.local`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Study-Time Estimator//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Triggers a browser download of a .ics file for an assignment study block.
 */
export function downloadAssignmentIcs(
  assignment: Assignment,
  options?: CalendarExportOptions,
): void {
  const icsContent = buildAssignmentIcs(assignment, options);
  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const slug = assignment.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slug || "study-session"}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
