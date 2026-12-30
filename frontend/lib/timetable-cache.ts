export const TIMETABLE_CACHE_PREFIX = "tt_cache_";
export const FORCE_TT_REFRESH_KEY = "force_tt_refresh";

export interface TimetableCacheMeta {
  readonly timetableId?: unknown;
  readonly createdAt?: unknown;
}

export function buildTimetableVersionTag(
  timetableId: string | null | undefined,
  createdAt: string | null | undefined
): string | null {
  const id = timetableId?.trim();
  const created = createdAt?.trim();
  if (!id || !created) return null;
  return `${id}:${created}`;
}

export function buildTimetableCachePrefix(
  institutionId: string,
  targetId?: string | null
): string {
  const scope = targetId?.trim() || "active";
  return `${TIMETABLE_CACHE_PREFIX}${institutionId}_${scope}_`;
}

export function buildTimetableCacheKey(
  institutionId: string,
  versionTag: string,
  targetId?: string | null
): string {
  return `${buildTimetableCachePrefix(institutionId, targetId)}${versionTag}`;
}

export function isTimetableCacheFresh(
  cached: TimetableCacheMeta | null | undefined,
  expectedId: string,
  expectedCreatedAt: string
): boolean {
  if (!cached || typeof cached !== "object") return false;
  return cached.timetableId === expectedId && cached.createdAt === expectedCreatedAt;
}

/**
 * Remove superseded timetable cache entries for a single scope so
 * sessionStorage stays bounded across republishes.
 */
export function pruneSupersededTimetableCache(
  prefix: string,
  keepKey: string | null = null
): void {
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(prefix) && key !== keepKey) {
        keysToDelete.push(key);
      }
    }
    for (const key of keysToDelete) {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota / privacy-mode errors
  }
}

/**
 * Wipe all cached timetable snapshots (and optionally signal a refresh across tabs).
 */
export function clearTimetableCache(options?: { markForceRefresh?: boolean }): void {
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(TIMETABLE_CACHE_PREFIX)) {
        keysToDelete.push(key);
      }
    }
    for (const key of keysToDelete) {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota / privacy-mode errors
  }

  try {
    if (options?.markForceRefresh) {
      localStorage.setItem(FORCE_TT_REFRESH_KEY, "1");
    } else {
      localStorage.removeItem(FORCE_TT_REFRESH_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
