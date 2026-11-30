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

const EMPTY_ASSIGNMENTS: Assignment[] = [];
const listeners = new Set<() => void>();

let cachedAssignmentsRaw: string | null | undefined = undefined;
let cachedAssignments: Assignment[] = EMPTY_ASSIGNMENTS;

let cachedPaceRaw: string | null | undefined = undefined;
let cachedPaceProfile: PaceProfile = DEFAULT_PACE_PROFILE;

function emitStorageChange(): void {
  for (const listener of listeners) {
    listener();
  }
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
    return EMPTY_ASSIGNMENTS;
  }
  try {
    const raw = storage.getItem(STORAGE_KEYS.ASSIGNMENTS);
    if (!raw) {
      return EMPTY_ASSIGNMENTS;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return EMPTY_ASSIGNMENTS;
    }
    return parsed.filter(isValidAssignment);
  } catch {
    return EMPTY_ASSIGNMENTS;
  }
}

/** Saves assignments to localStorage and notifies subscribers. */
export function saveAssignments(
  assignments: Assignment[],
  customStorage?: StorageLike,
): void {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return;
  }
  const serialized = JSON.stringify(assignments);
  storage.setItem(STORAGE_KEYS.ASSIGNMENTS, serialized);
  if (!customStorage) {
    cachedAssignmentsRaw = serialized;
    cachedAssignments = assignments;
    emitStorageChange();
  }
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

/** Saves the personal pace profile to localStorage and notifies subscribers. */
export function savePaceProfile(
  profile: PaceProfile,
  customStorage?: StorageLike,
): void {
  const storage = resolveStorage(customStorage);
  if (!storage) {
    return;
  }
  const serialized = JSON.stringify(profile);
  storage.setItem(STORAGE_KEYS.PACE_PROFILE, serialized);
  if (!customStorage) {
    cachedPaceRaw = serialized;
    cachedPaceProfile = profile;
    emitStorageChange();
  }
}

/** Subscribes to localStorage updates for React useSyncExternalStore. */
export function subscribeStorage(callback: () => void): () => void {
  listeners.add(callback);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(callback);
    };
  }
  const onWindowStorage = () => {
    cachedAssignmentsRaw = undefined;
    cachedPaceRaw = undefined;
    callback();
  };
  window.addEventListener("storage", onWindowStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onWindowStorage);
  };
}

export function getAssignmentsSnapshot(): Assignment[] {
  if (typeof window === "undefined") {
    return EMPTY_ASSIGNMENTS;
  }
  const raw = window.localStorage.getItem(STORAGE_KEYS.ASSIGNMENTS);
  if (raw !== cachedAssignmentsRaw) {
    cachedAssignmentsRaw = raw;
    cachedAssignments = loadAssignments();
  }
  return cachedAssignments;
}

export function getServerAssignmentsSnapshot(): Assignment[] {
  return EMPTY_ASSIGNMENTS;
}

export function getPaceProfileSnapshot(): PaceProfile {
  if (typeof window === "undefined") {
    return DEFAULT_PACE_PROFILE;
  }
  const raw = window.localStorage.getItem(STORAGE_KEYS.PACE_PROFILE);
  if (raw !== cachedPaceRaw) {
    cachedPaceRaw = raw;
    cachedPaceProfile = loadPaceProfile();
  }
  return cachedPaceProfile;
}

export function getServerPaceProfileSnapshot(): PaceProfile {
  return DEFAULT_PACE_PROFILE;
}
