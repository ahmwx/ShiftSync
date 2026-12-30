import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildTimetableCacheKey,
  buildTimetableCachePrefix,
  buildTimetableVersionTag,
  isTimetableCacheFresh,
  TIMETABLE_CACHE_PREFIX,
} from "../lib/timetable-cache.ts";

test("buildTimetableVersionTag combines id and created_at safely", () => {
  assert.equal(
    buildTimetableVersionTag("tt-1", "2026-12-30T10:00:00Z"),
    "tt-1:2026-12-30T10:00:00Z"
  );
  assert.equal(buildTimetableVersionTag("", "2026-12-30T10:00:00Z"), null);
  assert.equal(buildTimetableVersionTag("tt-1", null), null);
});

test("buildTimetableCacheKey starts with tt_cache_ and scopes active vs target", () => {
  const activeKey = buildTimetableCacheKey("inst-9", "tt-1:v1");
  const targetKey = buildTimetableCacheKey("inst-9", "tt-2:v2", "tt-2");

  assert.equal(activeKey.startsWith(TIMETABLE_CACHE_PREFIX), true);
  assert.equal(activeKey, "tt_cache_inst-9_active_tt-1:v1");
  assert.equal(targetKey, "tt_cache_inst-9_tt-2_tt-2:v2");
  assert.equal(buildTimetableCachePrefix("inst-9"), "tt_cache_inst-9_active_");
  assert.equal(buildTimetableCachePrefix("inst-9", "tt-2"), "tt_cache_inst-9_tt-2_");
});

test("isTimetableCacheFresh rejects mismatched id or createdAt", () => {
  const entry = { timetableId: "tt-1", createdAt: "2026-12-30T10:00:00Z" };
  assert.equal(isTimetableCacheFresh(entry, "tt-1", "2026-12-30T10:00:00Z"), true);
  assert.equal(isTimetableCacheFresh(entry, "tt-2", "2026-12-30T10:00:00Z"), false);
  assert.equal(isTimetableCacheFresh(entry, "tt-1", "2026-12-30T11:00:00Z"), false);
  assert.equal(isTimetableCacheFresh(null, "tt-1", "2026-12-30T10:00:00Z"), false);
});
