// Seeded full-game drivers: the golden replay test, and other tests that play
// a game to the end.
import { createHash } from 'node:crypto';
import {
  newGame,
  advanceWeek,
  contestAction,
  enterPendingContest,
  finishPendingContest,
  nextContestDay,
  seeEnding,
  migrateSave,
} from '../../src/core/game.ts';
import { makeAutoPlanner } from '../../src/core/autoplay.ts';
import { canAct, problemView, playerAutoAction, newRun, actRun } from '../../src/core/contestSession.ts';
import { generateProblems, makeNpc } from '../../src/core/contest.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { createRng } from '../../src/core/rng.ts';
import type { Action, BackgroundId, GameState, LiveSession, Problem, Run, RunEvent } from '../../src/core/types.ts';

type OldShape = 'v1' | 'v2';
/** What the action script remembers during one contest. */
interface Memo {
  hacked?: boolean;
}
/** See interactive(). */
export interface PlayOptions {
  oldSave?: { shape: OldShape; at: number };
  reload?: boolean;
  trace?: (action: Action, newEvents: RunEvent[], scripted: boolean, run: Run) => void;
}

export const hash = (x: unknown, replacer?: (key: string, value: unknown) => unknown) => createHash('sha256').update(JSON.stringify(x, replacer)).digest('hex').slice(0, 16);

export function headless(persona: string, backgroundId: BackgroundId, seed: number) {
  const plan = makeAutoPlanner(persona);
  const s = newGame({ seed, backgroundId, name: 'G' });
  while (!s.ending) advanceWeek(s, plan(s));
  return s;
}

// A fixed, deliberately varied action script: single reads, a bulk read,
// default attempts, explicit subtask sets (incl. the full solution), retries
// of failed subtasks, 對拍, 唬爛, rests, debugging and optimizing.
// memo (optional, one object per contest): the first problem that gets a
// failed subtask or a WA in a contest is hacked (once per contest), so 唬爛
// runs reliably. It costs points, so a scripted case can end lower than the
// greedy policy would (pick seeds by what they cover, not by the ending).
export function scriptedAction(s: LiveSession, k: number, memo: Memo = {}): Action {
  const run = s.run;
  const n = run.problems.length;
  if (k === 3) return { type: 'read' };
  for (let i = 0; i < n; i++) if (!problemView(s, i)!.read && k % 2 === 0) return { type: 'read', problem: i };
  if (!memo.hacked) {
    for (let i = 0; i < n; i++) {
      const st = run.progress[i];
      if ((st.status === 'wa' || st.failed.some(Boolean)) && canAct(run, { type: 'hack', problem: i })) {
        memo.hacked = true;
        return { type: 'hack', problem: i };
      }
    }
  }
  if (k % 11 === 7) return { type: 'rest' };
  for (let d = 0; d < n; d++) {
    const i = (k + d) % n;
    const v = problemView(s, i);
    if (!v!.read) continue;
    if (v!.status === 'wa' && canAct(run, { type: 'attempt', problem: i })) return { type: 'attempt', problem: i };
    if (v!.status === 'tle' && canAct(run, { type: 'optimize', problem: i })) return { type: 'optimize', problem: i };
    if (k % 13 === 5 && canAct(run, { type: 'hack', problem: i })) return { type: 'hack', problem: i };
    if (v!.draft) return { type: v!.draft.repair ? 'repair' : 'attempt', problem: i };
    const check: Action = { type: 'test', problem: i, subtasks: [v!.subtasks.findIndex((x) => !x.solved)] };
    if (k % 5 === 1 && canAct(run, check)) return check;
    // Retry a failed subtask on its own now and then.
    const failed = v!.subtasks.map((x, j) => (run.progress[i].failed[j] ? j : -1)).filter((j) => j >= 0);
    if (failed.length && k % 4 === 2) {
      const a: Action = { type: 'attempt', problem: i, subtasks: [failed[0]] };
      if (canAct(run, a)) return a;
    }
    const open = v!.subtasks.map((x, j) => (x.solved ? -1 : j)).filter((j) => j >= 0);
    if (!open.length) continue;
    const set = k % 3 === 0 ? [open.at(-1)!] : k % 3 === 1 ? open.slice(0, 2) : undefined;
    const a: Action = { type: 'attempt', problem: i, ...(set ? { subtasks: set } : {}) };
    if (canAct(run, a)) return a;
    if (canAct(run, { type: 'attempt', problem: i })) return { type: 'attempt', problem: i };
  }
  return { type: 'end' };
}

/** Remove fields that are always there today, but were not in old saves. */
function drop<T extends object>(x: T, ...fields: (keyof T)[]) {
  for (const f of fields) delete (x as Partial<T>)[f];
}

// Old save shapes, built from a current mid-contest session (see
// src/core/contest/migrate.ts for what loading converts back).
// 'v1': from before subtask sets, reading and topic beliefs: progress has
// `next` (the solved prefix) instead of solved/failed/read/belief/…, problems
// have no `covers`, run and session have no `v`.
// 'v2': from before retries: progress has no insight / failedAt.
export function toOldSave(session: LiveSession, shape: OldShape) {
  const run = session.run;
  if (shape === 'v2') {
    for (const st of run.progress) {
      drop(st, 'insight', 'failedAt');
    }
    return session;
  }
  if (shape !== 'v1') throw new Error(`unknown old save shape ${String(shape)}`);
  const stripCovers = (ps: Problem[]) => ps.forEach((pr) => pr.subtasks.forEach((x) => drop(x, 'covers')));
  for (const ps of session.problemsByDay) stripCovers(ps);
  stripCovers(run.problems);
  run.progress.forEach((st) => {
    let next = 0;
    while (next < st.solved.length && st.solved[next]) next++;
    Object.assign(st, { next });
    st.stuck = !!st.stuck;
    drop(st, 'solved', 'failed', 'insight', 'failedAt', 'read', 'belief', 'ev', 'obs', 'pending');
  });
  drop(run, 'v', 'track', 'dayEvent');
  Object.assign(run, { readAll: true });
  drop(session, 'v');
  return session;
}

// A run with something to convert. v2: a failed subtask (insight, failedAt).
// v1: a partly solved problem (the `next` prefix) with time left to play on.
const worked = (run: Run, shape: OldShape) =>
  shape === 'v1'
    ? run.t < 0.6 * run.duration && run.progress.some((st) => st.solved[0] && !st.solved.every(Boolean))
    : run.progress.some((st) => st.failed.some(Boolean));

// Save and load, the way the game does (localStorage holds the JSON). Throws
// with the real cause if the save can't be loaded.
const reload = (s: GameState) => migrateSave(JSON.stringify(s));

/**
 * A seeded game with interactive contests. scripted: how many scripted actions
 * start each contest day (the greedy policy plays the rest).
 * opts.oldSave: { shape: 'v1'|'v2', at } — at the first scripted action with
 *   index ≥ at in a day run with something to convert (see `worked`), save, rewrite the pending contest into that old shape, load
 *   and play on.
 * opts.reload: also save and load at the first day break and the first week
 *   spent between rounds of a staged contest.
 * opts.trace(action, newEvents, scripted, run): called after every contest
 *   action (run: the day run it acted on).
 */
export function interactive(persona: string, backgroundId: BackgroundId, seed: number, scripted = 14, opts: PlayOptions = {}) {
  return play(newGame({ seed, backgroundId, name: 'G' }), persona, scripted, opts);
}

/**
 * Play a game state on to the end with the interactive driver (see
 * interactive()). Used for fresh games and for loaded saves.
 */
export function play(state: GameState, persona: string, scripted = 14, opts: PlayOptions = {}) {
  const plan = makeAutoPlanner(persona);
  let s = state;
  let k = 0;
  let perDay = 0;
  let dayKey: string | null = null;
  let memo: Memo = {};
  let contestKey: string | null = null;
  const todo = { old: !!opts.oldSave, dayBreak: !!opts.reload, round: !!opts.reload };
  for (let guard = 0; guard < 100000; guard++) {
    let pc = s.pendingContest;
    if (pc) {
      if (pc.entered === false) enterPendingContest(s);
      if (pc.finished || pc.awaitingRound) finishPendingContest(s);
      else if (pc.dayOver) {
        if (todo.dayBreak) [todo.dayBreak, s] = [false, reload(s)];
        nextContestDay(s);
      } else {
        // The first few actions of each day follow the script, the rest the
        // greedy policy (so the player stays competitive and reaches the camps).
        const ck = `${pc.contestId}@${pc.startWeek ?? pc.week}`;
        if (ck !== contestKey) [contestKey, memo] = [ck, {}];
        const dk = `${pc.contestId}@${pc.week}:${pc.day}`;
        if (dk !== dayKey) [dayKey, perDay] = [dk, 0];
        const mine = perDay++ < scripted;
        if (mine && todo.old && k >= opts.oldSave!.at && worked(pc.run!, opts.oldSave!.shape)) {
          todo.old = false;
          // Rewrite the contest into an old shape, stamp the save as version 1
          // (every save before migrations existed) and load it.
          s = reload(s);
          toOldSave(s.pendingContest as LiveSession, opts.oldSave!.shape);
          s = migrateSave(JSON.stringify({ ...s, version: 1 }));
          pc = s.pendingContest!;
        }
        const live = pc as LiveSession;
        const action = (mine ? scriptedAction(live, k++, memo) : playerAutoAction(live))!;
        const { run } = live;
        const before = run.events.length;
        contestAction(s, action);
        opts.trace?.(action, run.events.slice(before), mine, run);
      }
      continue;
    }
    if (s.ending) {
      if (s.endingSeen === false) seeEnding(s);
      const missed = Object.entries(todo).filter(([, left]) => left).map(([name]) => name);
      if (missed.length) throw new Error(`interactive game never reached: ${missed.join(', ')}`);
      return s;
    }
    if (todo.round && s.roundContest) [todo.round, s] = [false, reload(s)];
    advanceWeek(s, plan(s), { interactiveContests: true });
  }
  throw new Error('interactive golden game did not end');
}

/**
 * Many single contest days played straight on the engine (no game, no NPC
 * field): nervous, careless contestants who 對拍 before every submission and
 * rest when stressed, so the rare branches (a bug slipping past 對拍, rest
 * relief, debugging, optimizing, retries) are drawn hundreds of times.
 * Returns every finished run (plain JSON).
 */
export function engineDays(seed: number, n: number) {
  const rng = createRng(seed);
  const defs = ['regional', 'nhspc', 'toiPrelim', 'toi1'] as const;
  const runs: Run[] = [];
  for (let d = 0; d < n; d++) {
    const def = CONTESTS[defs[d % defs.length]];
    const me = makeNpc(rng, { mean: def.field.mean + 15, sd: 5 });
    me.debug = 0;
    me.speed = 100;
    me.stress = 60 + (d % 5) * 10;
    const run = newRun(me, generateProblems(def, rng, 0), def.duration, 0, { track: d % 2 === 0 });
    for (let k = 0; !run.over && k < 500; k++) actRun(run, engineAction(run, k), rng);
    runs.push(run);
  }
  return runs;
}

function engineAction(run: Run, k: number): Action {
  const n = run.problems.length;
  if (k === 0) return { type: 'read' };
  if (run.me.stress > 85 && k % 4 === 0) return { type: 'rest' };
  for (let d = 0; d < n; d++) {
    const i = (k + d) % n;
    const st = run.progress[i];
    if (st.draft) return { type: st.draft.evidence ? 'repair' : 'attempt', problem: i };
    for (const a of [
      { type: 'attempt', problem: i, ...(st.status === 'idle' && k % 3 === 0 ? { subtasks: st.solved.map((x, j) => (x ? -1 : j)).filter((j) => j >= 0) } : {}) },
      { type: 'optimize', problem: i },
    ] as Action[]) {
      if (a.type === 'attempt' && st.status === 'idle') {
        const check: Action = { type: 'test', problem: i, subtasks: a.subtasks ?? [st.solved.indexOf(false)] };
        if (canAct(run, check)) return check;
      }
      if (canAct(run, a)) return a;
    }
    if (canAct(run, { type: 'attempt', problem: i })) return { type: 'attempt', problem: i };
  }
  return { type: 'end' };
}
