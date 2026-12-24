// Saves: the version stamp and the migrations that bring an older save up to
// the current shape when it is loaded. Code outside this module (and
// contest/migrate.js, which it uses) may assume the current shape.
//
// Adding a migration: bump SAVE_VERSION to N and add MIGRATIONS[N - 1], a
// function that turns a version N - 1 state into a version N state in place.
// Add a fixture saved by the old version to test/fixtures/saves/ and a golden
// case that plays it (test/golden.test.js).
import { normalizeSession, normalizeRun } from './contest/migrate.js';

export const SAVE_VERSION = 2;

const MIGRATIONS = {
  // 1 → 2: everything saved before migrations existed. A contest in progress
  // (pendingContest, or a staged camp between rounds in roundContest) may come
  // from before reading and subtask sets (progress.next, no covers), or from
  // before retries (no insight / failedAt). The 進入比賽 and 看結局 flags may
  // be missing.
  // On a save already in the current shape this only stamps sessions with
  // v: 2 (the engine used to do that lazily on the first action).
  1(state) {
    for (const s of [state.pendingContest, state.roundContest]) if (s) migrateSession(s);
    const pc = state.pendingContest;
    if (pc && typeof pc.entered !== 'boolean') {
      // Entered once anything has happened in it (the old screen showed it right away).
      pc.entered = pc.days?.length > 0 || !!pc.finished || !!pc.awaitingRound || !!pc.run?.events?.length || (pc.run?.t ?? 0) > 0;
    }
    if (state.ending && state.endingSeen === undefined) state.endingSeen = true;
  },
};

/** Bring a contest session of any saved shape up to the current one (in place). */
export function migrateSession(s) {
  normalizeSession(s);
  normalizeRun(s.run);
  // Finished days of old sessions kept progress with `next` (a solved prefix).
  (s.days ?? []).forEach((d, di) => {
    const problems = s.problemsByDay?.[di] ?? [];
    (d.detail ?? []).forEach((st, i) => {
      if (Array.isArray(st.solved)) return;
      const next = Number(st.next) || 0;
      st.solved = (problems[i]?.subtasks ?? []).map((_, j) => j < next);
    });
  });
  return s;
}

/**
 * Load a save: a JSON string or an already parsed object. Returns the state in
 * the current shape, or null if it isn't a save this version can read
 * (corrupt, not a game, written by a newer version, or so oddly shaped that a
 * migration throws). The input is never mutated: an object is migrated as a
 * copy, so a failed load leaves nothing half-migrated.
 */
export function loadSave(raw) {
  let state;
  try {
    state = typeof raw === 'string' ? JSON.parse(raw) : structuredClone(raw);
  } catch {
    return null;
  }
  if (!state || typeof state !== 'object' || Array.isArray(state) || !Number.isInteger(state.version)) return null;
  if (state.version < 1 || state.version > SAVE_VERSION) return null;
  try {
    while (state.version < SAVE_VERSION) {
      MIGRATIONS[state.version](state);
      state.version++;
    }
  } catch {
    return null;
  }
  return state;
}
