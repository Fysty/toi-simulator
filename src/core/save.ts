// Saves: the version stamp and the migrations that bring an older save up to
// the current shape when it is loaded. Code outside this module (and
// contest/migrate.ts, which it uses) may assume the current shape.
//
// Adding a migration: bump SAVE_VERSION to N and add MIGRATIONS[N - 1], a
// function that turns a version N - 1 state into a version N state in place.
// Add a fixture saved by the old version to test/fixtures/saves/ and a golden
// case that plays it (test/game/golden.test.ts).
import { normalizeSession, normalizeRun, type OldProgress } from './contest/migrate.ts';
import { isTopicId } from '../data/topics.ts';
import { initialFavour, parentsFromSeed } from './parents.ts';
import { clampSkills } from './player.ts';
import { RATING_MILESTONES } from './activities.ts';
import { regionFromSeed } from './region.ts';
import { messageOf } from './util.ts';
import type { Entity, GameState, Session, Stats } from './types.ts';

export const SAVE_VERSION = 6;

const MIGRATIONS: Record<number, (state: GameState) => void> = {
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
  // 2 → 3: home regions (state.region). An old game gets one derived from its
  // seed, weighted like a new game's roll but without drawing from state.rng,
  // so the rest of the game replays the same. A 區賽 in progress (pending, or
  // between rounds) was started under the old rule, top 12 → NHSPC, with a
  // field of ~80: it keeps that quota (sessionDef) instead of the region's.
  2(state) {
    if (!state.region) state.region = regionFromSeed(state.seed);
    for (const s of [state.pendingContest, state.roundContest]) if (s?.contestId === 'regional' && s.topK == null) s.topK = 12;
  },
  // 3 → 4: 實作 is a general skill (player.impl, like speed and debug), no
  // longer a topic. skills.impl moves to impl on the player, the history
  // snapshots (startStats, log[].stats), the entities of a contest in progress
  // (session.entity, run.me) and the camp cohort's NPCs. A focus of 'impl'
  // (session or the week loop) is dropped. Problems of a saved session keep
  // their 'impl' topic: effectiveSkill reads it from the impl stat, and
  // TOPIC_BY_ID still names it. No rng.
  3(state) {
    if (state.player) moveImpl(state.player);
    for (const st of [state.startStats, ...(state.log ?? []).map((e) => e.stats)]) if (st) moveImpl(st);
    for (const s of [state.pendingContest, state.roundContest]) {
      if (!s) continue;
      if (s.entity) moveImpl(s.entity);
      if (s.run?.me) moveImpl(s.run.me);
      if (s.focus != null && !isTopicId(s.focus)) s.focus = null;
    }
    for (const n of state.selection?.npcs ?? []) if (n.e) moveImpl(n.e);
  },
  // 4 → 5: parents and 好感 (parents.ts), 公假 (game/leave.ts). The parents
  // come from the seed (parentsFromSeed, the odds of a new game's roll)
  // without drawing from state.rng, so the rest of the game replays the
  // same; 好感 starts as a new game's would from the current grades. No 公假
  // request is open.
  4(state) {
    const p = state.player;
    if (p) {
      if (!p.parents) p.parents = parentsFromSeed(state.seed);
      if (!p.favour) p.favour = initialFavour(p);
    }
    if (state.leave === undefined) state.leave = null;
  },
  // 5 → 6: every skill caps at 100 (it was 120). The player, the entities of
  // a contest in progress (session.entity, run.me) and the camp cohort's NPCs
  // are clamped to 0–100; the history snapshots stay as they were. No rng.
  5(state) {
    if (state.player) clampSkills(state.player);
    for (const s of [state.pendingContest, state.roundContest]) {
      if (s?.entity) clampSkills(s.entity);
      if (s?.run?.me) clampSkills(s.run.me);
    }
    for (const n of state.selection?.npcs ?? []) if (n.e) clampSkills(n.e);
    // Rating milestones (activities.ts) a rating already past count as noticed,
    // so the first 線上比賽 after loading doesn't pile up old teacher notes.
    const p = state.player;
    const rating = p?.rating;
    if (p && typeof rating === 'number' && p.flags && p.flags.ratingNoticed === undefined) {
      const passed = RATING_MILESTONES.filter((m) => rating >= m);
      if (passed.length) p.flags.ratingNoticed = passed[passed.length - 1];
    }
  },
};

/**
 * skills.impl → impl (save version 3 → 4), in place. Without an old value
 * (shouldn't happen) impl is the average topic skill.
 */
function moveImpl(o: Pick<Entity | Stats, 'skills' | 'impl'>) {
  const skills = (o.skills ?? {}) as Record<string, number>;
  const old = skills.impl;
  delete skills.impl;
  if (typeof o.impl === 'number') return;
  if (typeof old === 'number') o.impl = old;
  else {
    const v = Object.values(skills).filter((x) => typeof x === 'number');
    o.impl = v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : 0;
  }
}

/** Bring a contest session of any saved shape up to the current one (in place). */
export function migrateSession(s: Session) {
  normalizeSession(s);
  normalizeRun(s.run);
  // Finished days of old sessions kept progress with `next` (a solved prefix).
  (s.days ?? []).forEach((d, di) => {
    const problems = s.problemsByDay?.[di] ?? [];
    (d.detail ?? []).forEach((st: OldProgress, i) => {
      if (Array.isArray(st.solved)) return;
      const next = Number(st.next) || 0;
      st.solved = (problems[i]?.subtasks ?? []).map((_, j) => j < next);
    });
  });
  return s;
}

/**
 * Load a save: a JSON string or an already parsed object. Returns the state in
 * the current shape, or throws an Error saying why it isn't a save this
 * version can read (corrupt, not a game, written by a newer version, or so
 * oddly shaped that a migration throws; that error is the `cause`). The input
 * is never mutated: an object is migrated as a JSON copy (the same thing the
 * string path reads), so a failed load leaves nothing half-migrated.
 */
export function migrateSave(raw: unknown): GameState {
  let state: GameState; // once every check and migration below has passed
  try {
    state = JSON.parse(typeof raw === 'string' ? raw : JSON.stringify(raw)) as GameState;
  } catch (err) {
    throw new Error(`save is not valid JSON: ${messageOf(err)}`, { cause: err });
  }
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error('not a save (not an object)');
  if (!Number.isInteger(state.version)) throw new Error(`not a save (version ${JSON.stringify(state.version)} is not an integer)`);
  if (state.version < 1) throw new Error(`not a save (version ${state.version})`);
  if (state.version > SAVE_VERSION) throw new Error(`save version ${state.version} is newer than ${SAVE_VERSION}`);
  while (state.version < SAVE_VERSION) {
    try {
      MIGRATIONS[state.version](state);
    } catch (err) {
      throw new Error(`save migration ${state.version} → ${state.version + 1} failed: ${messageOf(err)}`, { cause: err });
    }
    state.version++;
  }
  return state;
}

/**
 * migrateSave() that never throws: the state, or null after calling
 * onError(err) with the reason (the game starts a new game then).
 */
export function loadSave(raw: unknown, onError?: (err: unknown) => void) {
  try {
    return migrateSave(raw);
  } catch (err) {
    onError?.(err);
    return null;
  }
}
