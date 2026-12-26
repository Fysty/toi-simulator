// Contest rules: tuning constants and the small per-problem progress helpers
// every other contest module builds on (no randomness here).
// Everything is exported for the other contest/ modules; the public API is
// only what ../contestSession.ts re-exports (SUBMIT_GAP, FINAL_WINDOW,
// INSIGHT_*, FRESH_*, readMinutes, freshEyes, retryBonus).
import { IMPLEMENTATION } from './implementation.ts';
import { clamp, round2 } from '../util.ts';
import type { Entity, Problem, Progress, Run } from '../types.ts';

// ---------- tuning ----------
export const SUBMIT_GAP = 3; // minutes between submissions
export const FINAL_WINDOW = 15; // no submission interval in the last N minutes of a day
export const NOISE_READ = 5; // sd of the difficulty estimate right after reading; shrinks with work
export const TLE_SHARE = 0.3; // share of "bugs" on non-brute subtasks that are TLE/MLE instead of WA
export const TESTED_BUG_FACTOR = 0.2; // 對拍 cuts the WA chance of the next submission to 20%
export const DAY_EVENT_CHANCE = 0.3;
export const HACK_MINUTES = 15;
export const REST_MINUTES = 8;
export const REST_RELIEF = 12;
export const READ_ONE = 5; // minutes to read one problem
export const READ_BULK_BASE = 2; // reading every unread problem at once: base + each × count
export const READ_BULK_EACH = 2.5;
export const SET_DISCOUNT = 0.5; // in one combined solution, every subtask but the slowest costs half its own time
export const EXTRA_IDEA = 0.08; // chance penalty per extra subtask in a set that the hardest one does not cover
export const FAIL_TIME = 1.3; // a failed idea burns this × the planned minutes
// Retrying a failed subtask. Insight: skill points per failed try (direct, or
// on a related subtask through coverage), capped. Fresh eyes: +1 per
// FRESH_RATE minutes away from the subtask since its last fail, capped.
export const INSIGHT_FAIL = 2.5;
export const INSIGHT_NEAR = 1;
export const INSIGHT_CAP = 8;
export const FRESH_RATE = 15;
export const FRESH_CAP = 5;
export const TUNNEL_STRESS = 3; // retrying right away (no fresh eyes yet) is frustrating

// Topic beliefs. Evidence e per topic; confidence = sigmoid(BELIEF_K × (e − BELIEF_MID)).
// Reading gives a noisy first impression; every bit of work adds an observation
// of strength q that pushes true topics up and wrong ones down.
export const BELIEF_K = 1.5;
export const BELIEF_MID = 1.2;
export const BELIEF_SHOW = 0.2; // topics below this confidence are not on the list
export const BELIEF_MAX = 4;
export const OBS = { attempt: 1, stuck: 1.2, ac: 0.6, debug: 0.5, optimize: 0.4, test: 0.6, hack: 0.4 };

// ---------- small helpers ----------
export const hardestOf = (pr: Problem, S: number[]) =>
  S.reduce((h, j) => (pr.subtasks[j].req > pr.subtasks[h].req || (pr.subtasks[j].req === pr.subtasks[h].req && j > h) ? j : h), S[0]);

export const fixMinutes = (me: Entity) => 8 + 30 * (1 - clamp(me.debug, 0, 100) / 100);
export const fixChance = (me: Entity, tested: boolean) => clamp(0.45 + me.debug / 200 + (tested ? 0.4 : 0), 0, 0.95);
export const repairMinutes = (me: Entity) => Math.ceil(fixMinutes(me) / 2);
// A clean batch gives no bonus. A mismatch helps trace this version only.
export function debugInfo(me: Entity, st: Progress, pr: Problem) {
  const set = st.draft?.set ?? st.pending;
  const level = set?.length ? pr.subtasks[hardestOf(pr, set)].complexity : undefined;
  const profile = level && IMPLEMENTATION[level];
  const normal = fixMinutes(me) * (profile?.time ?? 1);
  const repair = Math.min(repairMinutes(me), Math.ceil(normal / 2));
  const withExample = fixChance(me, true) + (profile?.traced ?? 0);
  const ordinary = clamp(fixChance(me, st.tested) + (profile?.debug ?? 0), 0.1, withExample);
  return {
    minutes: st.draft?.evidence ? repair : normal,
    p: st.draft?.evidence ? withExample : ordinary,
    withExample,
    repairMinutes: repair,
  };
}
export const optimizeMinutes = (me: Entity) => 10 + 18 * (1 - clamp(me.speed, 0, 100) / 100);
export const optimizeChance = (me: Entity) => clamp(0.45 + me.speed / 200, 0, 0.95);
export function addStress(me: Entity, delta: number) {
  const factor = delta > 0 ? 1 - (me.practice?.poise ?? 0) * 0.2 : 1;
  return me.stress = clamp(me.stress + delta * factor, 0, 100);
}

/** Minutes to read problem i, or (i undefined) to read every unread problem at once. */
export function readMinutes(run: Run, i?: number | null) {
  if (i !== undefined && i !== null) return run.problems?.[i]?.readMinutes ?? READ_ONE;
  if (run.problems?.some((p) => p.readMinutes !== undefined)) {
    const total = run.progress.reduce((sum, st, j) => sum + (st.read ? 0 : run.problems[j].readMinutes ?? READ_ONE), 0);
    return Math.min(total, READ_BULK_BASE + Math.round(total * READ_BULK_EACH / READ_ONE));
  }
  const n = run.progress.filter((p) => !p.read).length;
  return n ? READ_BULK_BASE + READ_BULK_EACH * n : 0;
}

export function newProgress(pr: Pick<Problem, 'subtasks'>): Progress {
  const k = pr.subtasks.length;
  return {
    read: false,
    solved: new Array<boolean>(k).fill(false),
    implemented: new Array<boolean>(k).fill(false),
    failed: new Array<boolean>(k).fill(false),
    insight: new Array<number>(k).fill(0), // skill bonus from failed tries (≤ INSIGHT_CAP)
    failedAt: new Array<number | null>(k).fill(null), // minute of the last fail on each subtask
    score: 0,
    stuck: false,
    status: 'idle',
    pending: null,
    tested: false,
    debugTries: 0,
    optTries: 0,
    hacked: false,
    hack: 0,
    obs: 0, // total observation strength (work done on the problem)
    ev: null, // topic evidence (player only)
    belief: [],
  };
}

export const isDone = (st: Progress) => st.solved.every(Boolean);
export const isOpen = (st: Progress, j: number) => !st.solved[j] && !st.failed[j];

/** Fresh-eyes bonus on subtask j of progress st at minute t (0 if it never failed). */
export function freshEyes(st: Progress | undefined, j: number, t: number) {
  const at = st?.failedAt?.[j];
  if (at === null || at === undefined || !st?.failed?.[j]) return 0;
  return clamp((round2(t) - at) / FRESH_RATE, 0, FRESH_CAP); // failedAt is rounded the same way
}

/** Total skill bonus on subtask j right now: insight + fresh eyes. */
export const retryBonus = (st: Progress | undefined, j: number, t: number) => (Number(st?.insight?.[j]) || 0) + freshEyes(st, j, t);

export const refreshStuck = (st: Progress) => {
  st.stuck = !isDone(st) && st.solved.every((x, j) => x || st.failed[j]);
};
