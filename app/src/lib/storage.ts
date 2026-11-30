import { DEFAULT_PACE_PROFILE, STORAGE_KEYS } from "./constants";
import {
  ASSIGNMENT_TYPES,
  DIFFICULTIES,
  type Assignment,
  type PaceProfile,
} from "./types";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function resolveStorage(customStorage?: StorageLike): StorageLike | null {
  if (customStorage) {
    return customStorage;
  }
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage;
}

function isValidAssignment(item: unknown): item is Assignment {
  if (!item || typeof item !== "object") {
    return false;
  }
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.title === "string" &&
    ASSIGNMENT_TYPES.includes(candidate.type as Assignment["type"]) &&
    DIFFICULTIES.includes(candidate.difficulty as Assignment["difficulty"]) &&
    typeof candidate.dueDate === "string" &&
    typeof candidate.estimatedMinutes === "number" &&
    typeof candidate.loggedMinutes === "number" &&
    (candidate.status === "Active" || candidate.status === "Completed") &&
    typeof candidate.isCalibrated === "boolean"
  );
}

/** Loads saved assignments from localStorage, returning [] if empty or invalid. */
export function loadAssignments(customStorage?: StorageLike): Assignment[] {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return [];
  }
  try {
    const raw = storage.getItem(STORAGE_KEYS.ASSIGNMENTS);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isValidAssignment);
  } catch {
    return [];
  }
}

/** Saves assignments to localStorage. */
export function saveAssignments(
  assignments: Assignment[],
  customStorage?: StorageLike,
): void {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return;
  }
  storage.setItem(STORAGE_KEYS.ASSIGNMENTS, JSON.stringify(assignments));
}

/** Loads the personal pace profile, filling missing types with defaults. */
export function loadPaceProfile(customStorage?: StorageLike): PaceProfile {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return { ...DEFAULT_PACE_PROFILE };
  }
  try {
    const raw = storage.getItem(STORAGE_KEYS.PACE_PROFILE);
    if (!raw) {
      return { ...DEFAULT_PACE_PROFILE };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const profile: PaceProfile = { ...DEFAULT_PACE_PROFILE };

    for (const type of ASSIGNMENT_TYPES) {
      const entry = parsed?.[type] as Record<string, unknown> | undefined;
      if (
        entry &&
        typeof entry.multiplier === "number" &&
        Number.isFinite(entry.multiplier) &&
        entry.multiplier > 0 &&
        typeof entry.completedCount === "number" &&
        entry.completedCount >= 0
      ) {
        profile[type] = {
          multiplier: entry.multiplier,
          completedCount: entry.completedCount,
        };
      }
    }
    return profile;
  } catch {
    return { ...DEFAULT_PACE_PROFILE };
  }
}

/** Saves the personal pace profile to localStorage. */
export function savePaceProfile(
  profile: PaceProfile,
  customStorage?: StorageLike,
): void {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return;
  }
  storage.setItem(STORAGE_KEYS.PACE_PROFILE, JSON.stringify(profile));
}
