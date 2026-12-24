// Interactive contest sessions.
//
// A contest is played one action at a time against a "day run": the clock,
// the problems of the current day, per-problem progress and a verdict log.
// The player drives it through act(); NPCs and headless play drive the very
// same engine with autoAction(), a greedy policy that reads every problem and
// then picks the subtask whose solution has the best P(solve) × points / minutes.
//
// Information: a problem shows only its label and title until it is read.
// Reading reveals its subtasks (points and which subtasks each one covers), a
// difficulty estimate and a first, noisy guess at its topics (progress.belief,
// [{id, conf}]). The true topics stay hidden until the contest ends; work on
// the problem sharpens the guess. The UI reads problems only through
// problemView() / perceivedAttempt(), which never expose true values.
//
// Subtask sets: an attempt names a set S of unsolved subtasks and writes one
// solution for it; on AC every subtask in S ∪ covers(S) is solved. A failed
// idea fails the subtasks that were too hard (and anything covering them), not
// the whole problem.
//
// A failed idea is never a dead end (user's notes: 「感覺想不到卡住直接啥事不能
// 做太苦了」). Failed subtasks stay attemptable (換個角度再想). Each failed try
// leaves insight on the subtask (and a little on the subtasks it covers or is
// covered by), and time away from it since the last fail gives a fresh-eyes
// bonus. Both add to effective skill on the next try. `stuck` (every unsolved
// subtask failed) is only shown to the player; it blocks nothing.
//
// Everything here is plain JSON (it is saved to localStorage mid-contest) and
// all randomness goes through the caller's seeded rng (state.rng in a game).

import { TOPIC_BY_ID, TOPIC_IDS } from '../data/topics.js';
import { BUG_REASONS } from '../data/bugs.js';
import { CONTEST_DAY_EVENTS } from '../data/contestDayEvents.js';
import { CONTESTS } from '../data/contests.js';
import { nextFloat, normal, chance, pick, weightedPick, randInt } from './rng.js';
import { clamp } from './player.js';
import {
  generateProblems,
  effectiveSkill,
  solveChance,
  solveMinutes,
  bugChance,
  makeNpc,
  playerEntity,
  compactProblem,
  rankContest,
  problemTopics,
} from './contest.js';

// ---------- tuning ----------
export const SUBMIT_GAP = 3; // minutes between submissions
export const FINAL_WINDOW = 15; // the last N minutes of a day…
export const FINAL_GAP = 10; // …use this longer submission interval
const NOISE_READ = 5; // sd of the difficulty estimate right after reading; shrinks with work
const TLE_SHARE = 0.3; // share of "bugs" on non-brute subtasks that are TLE/MLE instead of WA
const TESTED_BUG_FACTOR = 0.2; // 對拍 cuts the WA chance of the next submission to 20%
const DAY_EVENT_CHANCE = 0.3;
const HACK_MINUTES = 15;
const REST_MINUTES = 8;
const REST_RELIEF = 12;
const READ_ONE = 5; // minutes to read one problem
const READ_BULK_BASE = 2; // reading every unread problem at once: base + each × count
const READ_BULK_EACH = 2.5;
const SET_DISCOUNT = 0.5; // in one combined solution, every subtask but the slowest costs half its own time
const EXTRA_IDEA = 0.08; // chance penalty per extra subtask in a set that the hardest one does not cover
const FAIL_TIME = 1.3; // a failed idea burns this × the planned minutes
// Retrying a failed subtask. Insight: skill points per failed try (direct, or
// on a related subtask through coverage), capped. Fresh eyes: +1 per
// FRESH_RATE minutes away from the subtask since its last fail, capped.
export const INSIGHT_FAIL = 2.5;
export const INSIGHT_NEAR = 1;
export const INSIGHT_CAP = 8;
export const FRESH_RATE = 15;
export const FRESH_CAP = 5;
const TUNNEL_STRESS = 3; // retrying right away (no fresh eyes yet) is frustrating

// Topic beliefs. Evidence e per topic; confidence = sigmoid(BELIEF_K × (e − BELIEF_MID)).
// Reading gives a noisy first impression; every bit of work adds an observation
// of strength q that pushes true topics up and wrong ones down.
const BELIEF_K = 1.5;
const BELIEF_MID = 1.2;
const BELIEF_SHOW = 0.2; // topics below this confidence are not on the list
const BELIEF_MAX = 4;
const OBS = { attempt: 1, stuck: 1.2, ac: 0.6, debug: 0.5, optimize: 0.4, test: 0.6, hack: 0.4 };

// ---------- small helpers ----------
const fixMinutes = (me) => 8 + 30 * (1 - clamp(me.debug, 0, 100) / 100);
const fixChance = (me, tested) => clamp(0.45 + me.debug / 200 + (tested ? 0.4 : 0), 0, 0.95);
const optimizeMinutes = (me) => 10 + 18 * (1 - clamp(me.speed, 0, 100) / 100);
const optimizeChance = (me) => clamp(0.45 + me.speed / 200, 0, 0.95);
const testMinutes = (me) => 10 + 12 * (1 - clamp(me.speed, 0, 100) / 100);
const addStress = (me, d) => (me.stress = clamp(me.stress + d, 0, 100));
const round2 = (x) => Math.round(x * 100) / 100;
const sigmoid = (x) => 1 / (1 + Math.exp(-x));

/** Minutes to read problem i, or (i undefined) to read every unread problem at once. */
export function readMinutes(run, i) {
  if (i !== undefined && i !== null) return READ_ONE;
  const n = run.progress.filter((p) => !p.read).length;
  return n ? READ_BULK_BASE + READ_BULK_EACH * n : 0;
}

function newProgress(pr) {
  const k = pr.subtasks.length;
  return {
    read: false,
    solved: new Array(k).fill(false),
    failed: new Array(k).fill(false),
    insight: new Array(k).fill(0), // skill bonus from failed tries (≤ INSIGHT_CAP)
    failedAt: new Array(k).fill(null), // minute of the last fail on each subtask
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

/**
 * A single contest day for one contestant.
 * opts.track: keep topic beliefs (the player; NPC runs skip them).
 * opts.event: a contest-day event that happens mid-contest, { at, … } (see contestDayEvents.js).
 */
export function newRun(entity, problems, duration, t0 = 0, opts = {}) {
  return {
    v: 2,
    me: { ...entity, skills: { ...entity.skills } },
    problems,
    duration,
    t: Math.min(t0, duration),
    lastSubmit: null,
    track: !!opts.track,
    dayEvent: opts.event ? { ...opts.event, fired: false } : null,
    progress: problems.map(newProgress),
    events: [],
    over: t0 >= duration,
  };
}

const remaining = (run) => run.duration - run.t;
const isDone = (st) => st.solved.every(Boolean);
const isOpen = (st, j) => !st.solved[j] && !st.failed[j];

/** Fresh-eyes bonus on subtask j of progress st at minute t (0 if it never failed). */
export function freshEyes(st, j, t) {
  const at = st?.failedAt?.[j];
  if (at === null || at === undefined || !st.failed?.[j]) return 0;
  return clamp((t - at) / FRESH_RATE, 0, FRESH_CAP);
}

/** Total skill bonus on subtask j right now: insight + fresh eyes. */
export const retryBonus = (st, j, t) => (Number(st?.insight?.[j]) || 0) + freshEyes(st, j, t);

// Progress from before retries (no insight / failedAt): fill them in.
function normalizeRetry(pr, st) {
  const k = pr.subtasks.length;
  if (!Array.isArray(st.insight) || st.insight.length !== k) st.insight = Array.from({ length: k }, (_, j) => Number(st.insight?.[j]) || 0);
  if (!Array.isArray(st.failedAt) || st.failedAt.length !== k) {
    st.failedAt = Array.from({ length: k }, (_, j) => (st.failedAt?.[j] ?? null));
  }
}
const refreshStuck = (st) => {
  st.stuck = !isDone(st) && st.solved.every((x, j) => x || st.failed[j]);
};

function log(run, kind, extra = {}) {
  run.events.push({ t: Math.round(run.t * 10) / 10, kind, ...extra });
}

// A mid-contest day event whose minute has come: log it at that minute and
// apply it. Returns the minutes it costs.
function fireDue(run, until) {
  const ev = run.dayEvent;
  if (!ev || ev.fired || ev.at > until) return 0;
  ev.fired = true;
  run.events.push({ t: Math.round(ev.at * 10) / 10, kind: 'event', id: ev.id, zh: ev.zh, en: ev.en });
  addStress(run.me, Number(ev.stress) || 0);
  run.duration += Math.max(0, Number(ev.extraMinutes) || 0);
  return Math.max(0, Number(ev.minutesLost) || 0);
}

// Spend time; returns false (and ends the day) if the action can't finish in time.
function spend(run, minutes, what) {
  minutes += fireDue(run, run.t + minutes);
  if (run.t + minutes > run.duration) {
    run.t = run.duration;
    log(run, 'timeout', what);
    run.over = true;
    return false;
  }
  run.t += minutes;
  return true;
}

// Let time pass, capped at the end of the day.
function passTime(run, minutes) {
  minutes += fireDue(run, run.t + minutes);
  run.t = Math.min(run.duration, run.t + minutes);
}

// Submission gate: in the final window, submissions need a longer gap.
function submit(run, what) {
  const gap = run.t > run.duration - FINAL_WINDOW ? FINAL_GAP : SUBMIT_GAP;
  if (run.lastSubmit !== null && run.t - run.lastSubmit < gap) {
    let wait = run.lastSubmit + gap - run.t;
    wait += fireDue(run, run.t + wait);
    if (run.t + wait > run.duration) {
      run.t = run.duration;
      log(run, 'blocked', what);
      run.over = true;
      return false;
    }
    run.t += wait;
    log(run, 'wait', { ...what, minutes: Math.round(wait) });
  }
  run.lastSubmit = run.t;
  return true;
}

// ---------- subtask sets ----------
/** S ∪ everything the subtasks in S cover, as a sorted index array (full or view subtasks). */
export function coverClosure(problem, subtasks) {
  const out = new Set();
  for (const j of subtasks ?? []) {
    const sub = problem?.subtasks?.[j];
    if (!sub) continue;
    out.add(j);
    for (const c of sub.covers ?? []) out.add(c);
  }
  return [...out].sort((a, b) => a - b);
}

// A valid set: non-empty, every index an unsolved subtask (failed ones are a retry).
function validSet(pr, st, subtasks) {
  if (!Array.isArray(subtasks) || !subtasks.length) return null;
  const S = [...new Set(subtasks.map(Number))].sort((a, b) => a - b);
  if (!S.every((j) => Number.isInteger(j) && j >= 0 && j < pr.subtasks.length && !st.solved[j])) return null;
  return S;
}

const isRetry = (st, S) => (S ?? []).some((j) => st.failed[j]);

const hardestOf = (pr, S) =>
  S.reduce((h, j) => (pr.subtasks[j].req > pr.subtasks[h].req || (pr.subtasks[j].req === pr.subtasks[h].req && j > h) ? j : h), S[0]);

// The true problem as a "view" (what the engine judges with).
const trueView = (pr) => ({ topics: problemTopics(pr), shift: 0 });

// Chance and time of writing subtask j alone, under a view (true or perceived).
// Insight and fresh eyes from earlier failed tries add to effective skill.
function subCost(run, pr, st, view, j) {
  const sub = pr.subtasks[j];
  const req = sub.req + view.shift;
  const bonus = retryBonus(st, j, run.t);
  const eff = effectiveSkill(run.me, { topics: view.topics }, sub) + bonus;
  return { p: solveChance(eff, req), minutes: solveMinutes(run.me, { ...sub, req }, eff), bonus };
}

// Writing one solution for set S: chance from the hardest subtask (small
// penalty for each extra subtask it doesn't cover), time = the slowest
// unsolved subtask in closure(S) plus a discounted share of the rest.
function setInfo(run, i, S, view, costs = []) {
  const pr = run.problems[i];
  const st = run.progress[i];
  const cost = (j) => (costs[j] ??= subCost(run, pr, st, view, j));
  const closure = coverClosure(pr, S).filter((j) => !st.solved[j]);
  const gain = closure.reduce((a, j) => a + pr.subtasks[j].points, 0);
  const h = hardestOf(pr, S);
  const hc = new Set(pr.subtasks[h].covers ?? []);
  let p = cost(h).p;
  for (const j of S) if (j !== h && !hc.has(j)) p *= (1 - EXTRA_IDEA) * (0.7 + 0.3 * cost(j).p);
  const ms = closure.map((j) => cost(j).minutes).sort((a, b) => b - a);
  const minutes = ms[0] + SET_DISCOUNT * ms.slice(1).reduce((a, b) => a + b, 0);
  return { kind: 'attempt', minutes, p, gain, hardest: h, set: S, closure, costs, retry: isRetry(st, S), bonus: cost(h).bonus };
}

// The cheapest single open subtask (by minutes, under a view); when every
// unsolved subtask has failed, the cheapest one to retry.
function defaultSet(run, i, view) {
  const pr = run.problems[i];
  const st = run.progress[i];
  const anyOpen = st.solved.some((x, j) => isOpen(st, j));
  let best = null;
  for (let j = 0; j < pr.subtasks.length; j++) {
    if (st.solved[j] || (anyOpen && !isOpen(st, j))) continue;
    const m = setInfo(run, i, [j], view).minutes;
    if (!best || m < best.m) best = { j, m };
  }
  return best ? [best.j] : null;
}

const pendingGain = (pr, st, P) => coverClosure(pr, P).filter((j) => !st.solved[j]).reduce((a, j) => a + pr.subtasks[j].points, 0);

// What attempting (or fixing) on problem i means right now, under a view.
function actionInfo(run, i, subtasks, view) {
  const pr = run.problems[i];
  const st = run.progress[i];
  if (!pr || !st || !st.read || isDone(st)) return null;
  if (st.status === 'wa' || st.status === 'tle') {
    const P = st.pending ?? defaultSet(run, i, view) ?? [];
    const set = { set: P, hardest: P.length ? hardestOf(pr, P) : undefined, gain: pendingGain(pr, st, P) };
    return st.status === 'wa'
      ? { kind: 'debug', minutes: fixMinutes(run.me), p: fixChance(run.me, st.tested), ...set }
      : { kind: 'optimize', minutes: optimizeMinutes(run.me), p: optimizeChance(run.me), ...set };
  }
  const S = subtasks === undefined || subtasks === null ? defaultSet(run, i, view) : validSet(pr, st, subtasks);
  return S ? setInfo(run, i, S, view) : null;
}

/** Attempt info for set S on problem i with the TRUE values (the engine; NPC policy). */
export const attemptInfo = (run, i, subtasks) => actionInfo(normalizeRun(run), i, subtasks, trueView(run.problems[i]));

// ---------- topic beliefs ----------
const trueWeights = (pr) => Object.fromEntries(problemTopics(pr).map((t) => [t.id, t.w]));

function beliefList(ev) {
  const all = Object.entries(ev)
    .map(([id, e]) => ({ id, e, conf: round2(sigmoid(BELIEF_K * (e - BELIEF_MID))) }))
    .sort((a, b) => b.e - a.e || (a.id < b.id ? -1 : 1));
  const shown = all.filter((b) => b.conf >= BELIEF_SHOW).slice(0, BELIEF_MAX);
  return (shown.length ? shown : all.slice(0, 1)).map(({ id, conf }) => ({ id, conf }));
}

// First impression after reading the statement.
function initBelief(run, i, rng) {
  if (!run.track) return;
  const st = run.progress[i];
  const tw = trueWeights(run.problems[i]);
  st.ev = {};
  for (const id of TOPIC_IDS) st.ev[id] = round2((tw[id] ? 0.8 + 2.2 * tw[id] : -0.5) + normal(rng, 0, 1.5));
  st.belief = beliefList(st.ev);
}

// Work on a problem teaches you what it is really about.
function observe(run, i, q, rng) {
  const st = run.progress[i];
  st.obs = round2((st.obs ?? 0) + q);
  if (!run.track || !st.ev) return;
  const tw = trueWeights(run.problems[i]);
  for (const id of TOPIC_IDS) {
    st.ev[id] = round2((st.ev[id] ?? 0) + q * (tw[id] ? 0.4 + 1.2 * tw[id] : -0.5) + normal(rng, 0, 0.6 * q));
  }
  st.belief = beliefList(st.ev);
}

// ---------- old saves ----------
// Sessions saved before subtask sets / reading (progress had `next`): subtasks
// become a chain, the solved prefix stays solved, every problem counts as read.
function normalizeProblem(pr) {
  pr.subtasks.forEach((x, j) => {
    if (!Array.isArray(x.covers)) x.covers = Array.from({ length: j }, (_, c) => c);
  });
}

export function normalizeRun(run) {
  if (!run) return run;
  if (run.v === 2) {
    run.progress.forEach((st, i) => normalizeRetry(run.problems[i], st));
    return run;
  }
  run.problems.forEach((pr, i) => {
    normalizeProblem(pr);
    const st = run.progress[i];
    if (Array.isArray(st.solved)) return;
    const k = pr.subtasks.length;
    const next = Number(st.next) || 0;
    st.solved = pr.subtasks.map((_, j) => j < next);
    st.failed = pr.subtasks.map((_, j) => j >= next && !!st.stuck);
    st.read = true;
    st.pending = st.status !== 'idle' && next < k ? [next] : null;
    st.obs = 0;
    const tw = trueWeights(pr);
    st.ev = Object.fromEntries(TOPIC_IDS.map((id) => [id, tw[id] ? 1.2 + 2.5 * tw[id] : -0.6]));
    st.belief = beliefList(st.ev);
    delete st.next;
    normalizeRetry(pr, st);
    refreshStuck(st);
  });
  run.track = run.track ?? true;
  run.dayEvent = run.dayEvent ?? null;
  delete run.readAll;
  run.v = 2;
  return run;
}

function normalizeSession(s) {
  if (!s || s.v === 2) return s;
  for (const ps of s.problemsByDay ?? []) ps.forEach(normalizeProblem);
  normalizeRun(s.run);
  s.v = 2;
  return s;
}

// ---------- what can be done right now ----------
/** Which actions are legal (for buttons and validation). */
export function canAct(run, action) {
  if (!run || run.over || !action) return false;
  normalizeRun(run);
  const i = action.problem;
  const hasI = i !== undefined && i !== null;
  const st = hasI ? run.progress[i] : undefined;
  switch (action.type) {
    case 'attempt':
      if (!st || !st.read || isDone(st) || st.status === 'tle') return false;
      if (st.status === 'wa') return true;
      if (st.hacked) return false; // 唬爛 ends real work on the problem
      if (action.subtasks === undefined || action.subtasks === null) return true;
      return !!validSet(run.problems[i], st, action.subtasks);
    case 'optimize':
      return !!st && st.status === 'tle' && !isDone(st);
    case 'test':
      return !!st && st.read && !st.hacked && !isDone(st) && st.status !== 'tle' && !st.tested;
    case 'hack':
      return !!st && st.read && !st.hacked && !isDone(st) && (st.stuck || st.status !== 'idle' || st.failed.some(Boolean));
    case 'read':
      return hasI ? !!st && !st.read : run.progress.some((p) => !p.read);
    case 'rest':
    case 'end':
      return true;
    default:
      return false;
  }
}

// ---------- the actions ----------
/**
 * Perform one action on a day run.
 * action: {type:'read', problem?} | {type:'attempt', problem, subtasks?} |
 *   {type:'optimize'|'test'|'hack', problem} | {type:'rest'|'end'}
 * Returns false if the action was not legal.
 */
export function actRun(run, action, rng) {
  if (!canAct(run, action)) return false;
  const i = action.problem;
  const st = run.progress[i];
  const me = run.me;
  switch (action.type) {
    case 'attempt': {
      if (st.status === 'wa') {
        fix(run, i, 'debug', rng);
        break;
      }
      const info = attemptInfo(run, i, action.subtasks);
      const what = { problem: i, subtask: info.hardest, subtasks: info.set };
      // Going straight back to a subtask you just failed, with no fresh eyes yet.
      if (info.retry && info.set.some((j) => st.failed[j] && freshEyes(st, j, run.t) < 1)) addStress(me, TUNNEL_STRESS);
      if (!chance(rng, info.p)) {
        // The idea doesn't come: the subtasks that were too hard fail, and
        // the thinking leaves insight for the next try.
        passTime(run, info.minutes * FAIL_TIME);
        const failed = failSet(run, i, info, rng);
        addStress(me, 2);
        observe(run, i, OBS.stuck, rng);
        log(run, 'stuck', { ...what, failed, ...(info.retry ? { retry: true } : {}) });
        break;
      }
      if (!spend(run, info.minutes, what)) break;
      observe(run, i, OBS.attempt, rng);
      if (!submit(run, what)) break;
      judge(run, i, info, rng);
      break;
    }
    case 'optimize':
      fix(run, i, 'optimize', rng);
      break;
    case 'test': {
      const what = { problem: i };
      if (!spend(run, testMinutes(me), what)) break;
      st.tested = true;
      observe(run, i, OBS.test, rng);
      log(run, 'test', what);
      break;
    }
    case 'hack': {
      const what = { problem: i };
      // A hack ends real work on the problem.
      st.hacked = true;
      st.failed = st.solved.map((x) => !x);
      st.status = 'idle';
      st.pending = null;
      refreshStuck(st);
      if (!spend(run, Math.min(HACK_MINUTES, remaining(run)), what)) break;
      if (!submit(run, what)) break;
      observe(run, i, OBS.hack, rng);
      const left = 100 - st.score;
      const u = nextFloat(rng);
      const pts = u < 0.35 ? 0 : Math.max(1, Math.round(left * 0.3 * nextFloat(rng)));
      st.hack = pts;
      st.score += pts;
      log(run, 'hack', { ...what, points: pts });
      break;
    }
    case 'read': {
      const one = i !== undefined && i !== null;
      const which = one ? [i] : run.progress.map((p, k) => (p.read ? -1 : k)).filter((k) => k >= 0);
      if (!spend(run, readMinutes(run, one ? i : undefined), one ? { problem: i } : {})) break;
      for (const k of which) {
        run.progress[k].read = true;
        initBelief(run, k, rng);
      }
      log(run, 'read', one ? { problem: i } : { problems: which });
      break;
    }
    case 'rest': {
      if (!spend(run, REST_MINUTES, {})) break;
      addStress(me, -REST_RELIEF);
      log(run, 'rest');
      break;
    }
    case 'end':
      log(run, 'end');
      run.t = run.duration;
      break;
  }
  if (run.t >= run.duration) run.over = true;
  return true;
}

// A failed idea: the hardest subtask of the set fails, each other one fails
// with its own chance of being too hard, and anything that covers a failed
// subtask fails with it (no N ≤ 5000 idea, no full solution either). Returns
// the subtasks that failed on this try (already-failed ones in S included).
// Insight: INSIGHT_FAIL on each subtask of S that failed, INSIGHT_NEAR on the
// other unsolved subtasks related to them by coverage (once per try), capped.
function failSet(run, i, info, rng) {
  const pr = run.problems[i];
  const st = run.progress[i];
  const now = new Set();
  const direct = new Set();
  const mark = (j, tried) => {
    if (st.solved[j]) return;
    st.failed[j] = true;
    st.failedAt[j] = round2(run.t);
    now.add(j);
    if (tried) direct.add(j);
  };
  mark(info.hardest, true);
  for (const j of info.set) if (j !== info.hardest && !chance(rng, info.costs[j]?.p ?? 1)) mark(j, true);
  pr.subtasks.forEach((sub, k) => {
    if (!now.has(k) && !st.solved[k] && (sub.covers ?? []).some((c) => now.has(c))) mark(k, false);
  });
  const related = (a, b) => (pr.subtasks[a].covers ?? []).includes(b) || (pr.subtasks[b].covers ?? []).includes(a);
  pr.subtasks.forEach((_, k) => {
    if (st.solved[k]) return;
    const gain = direct.has(k) ? INSIGHT_FAIL : [...direct].some((d) => related(d, k)) ? INSIGHT_NEAR : 0;
    if (gain) st.insight[k] = round2(Math.min(INSIGHT_CAP, (Number(st.insight[k]) || 0) + gain));
  });
  refreshStuck(st);
  return [...now].sort((a, b) => a - b);
}

// Debug a WA or optimize a TLE, then resubmit the pending set.
function fix(run, i, kind, rng) {
  const st = run.progress[i];
  const info = attemptInfo(run, i);
  const P = info.set;
  const what = { problem: i, subtask: info.hardest, subtasks: P };
  if (kind === 'debug') st.debugTries++;
  else st.optTries++;
  if (!P.length) {
    st.status = 'idle';
    st.pending = null;
    return;
  }
  if (!spend(run, info.minutes, what)) return;
  observe(run, i, kind === 'debug' ? OBS.debug : OBS.optimize, rng);
  if (!chance(rng, info.p)) {
    addStress(run.me, kind === 'debug' ? 3 : 2);
    log(run, kind === 'debug' ? 'debugfail' : 'optfail', what);
    return;
  }
  if (submit(run, what)) accept(run, i, P, rng);
}

// A correct idea, submitted: AC, WA (a real CP sin) or TLE/MLE (too slow).
function judge(run, i, info, rng) {
  const st = run.progress[i];
  const sub = run.problems[i].subtasks[info.hardest];
  const what = { problem: i, subtask: info.hardest, subtasks: info.set };
  if (chance(rng, bugChance(run.me))) {
    if (!sub.brute && chance(rng, TLE_SHARE)) {
      st.status = 'tle';
      st.pending = info.set;
      addStress(run.me, 2);
      log(run, 'tle', { ...what, mle: chance(rng, 0.3) });
      return;
    }
    if (!st.tested || chance(rng, TESTED_BUG_FACTOR)) {
      st.status = 'wa';
      st.pending = info.set;
      st.tested = false;
      addStress(run.me, 3);
      log(run, 'wa', { ...what, reason: pick(rng, BUG_REASONS) });
      return;
    }
  }
  accept(run, i, info.set, rng);
}

function accept(run, i, S, rng) {
  const st = run.progress[i];
  const pr = run.problems[i];
  const now = coverClosure(pr, S).filter((j) => !st.solved[j]);
  const retry = isRetry(st, S);
  let points = 0;
  for (const j of now) {
    st.solved[j] = true;
    st.failed[j] = false;
    points += pr.subtasks[j].points;
  }
  st.score += points;
  log(run, 'ac', { problem: i, subtask: hardestOf(pr, S), subtasks: S, solved: now, points, ...(retry ? { retry: true } : {}) });
  st.status = 'idle';
  st.pending = null;
  st.tested = false;
  st.debugTries = 0;
  st.optTries = 0;
  refreshStuck(st);
  if (rng) observe(run, i, OBS.ac, rng);
  addStress(run.me, -1);
}

// ---------- the greedy policy ----------
/**
 * The contest AI as a policy (true values): read everything first, fix what
 * just broke (one try), else the unsolved subtask whose solution (with what
 * it covers) has the best P(solve) × points / minutes. Failed subtasks are
 * candidates too (a retry, with its insight and fresh-eyes bonus). The last
 * subtask is the full solution, so "go straight for 100" is one of them.
 */
export function autoAction(run) {
  if (run.over) return null;
  normalizeRun(run);
  if (run.progress.some((p) => !p.read)) return { type: 'read' };
  let best = null;
  for (let i = 0; i < run.problems.length; i++) {
    const st = run.progress[i];
    if (isDone(st)) continue;
    if (st.status === 'wa' || st.status === 'tle') {
      const info = attemptInfo(run, i);
      if (run.t + info.minutes > run.duration) continue;
      // A broken submission gets exactly one fix attempt, right away.
      if (st.status === 'wa' && st.debugTries === 0) return { type: 'attempt', problem: i };
      if (st.status === 'tle' && st.optTries === 0) return { type: 'optimize', problem: i };
      continue;
    }
    const pr = run.problems[i];
    const view = trueView(pr);
    if (st.hacked) continue;
    const costs = [];
    for (let j = 0; j < pr.subtasks.length; j++) {
      if (st.solved[j]) continue;
      const info = setInfo(run, i, [j], view, costs);
      if (run.t + info.minutes > run.duration) continue;
      const value = (info.p * info.gain) / info.minutes;
      if (!best || value > best.value) best = { i, set: info.set, value, p: info.p };
    }
  }
  if (!best || best.p < 0.02) return { type: 'end' };
  return { type: 'attempt', problem: best.i, subtasks: best.set };
}

export function finishRunAuto(run, rng) {
  while (!run.over) actRun(run, autoAction(run), rng);
  return run;
}

export const runSummary = (run) => ({
  score: run.progress.reduce((s, x) => s + x.score, 0),
  perProblem: run.progress.map((x) => x.score),
  events: run.events,
});

/** One contestant's day, played by the greedy policy. */
export function simulateRun(e, problems, duration, rng) {
  return runSummary(finishRunAuto(newRun(e, problems, duration), rng));
}

// ---------- whole contests ----------
/** Weeks between rounds for a contest def (0 = all rounds in one week). */
export const roundGap = (def) => ((def.days ?? 1) > 1 ? Math.max(0, Math.floor(Number(def.dayGap) || 0)) : 0);

/**
 * Start a contest session for the player. NPC scores are simulated up front.
 * meta (optional) is copied onto the session, e.g. { week, year, focus }.
 * meta.staged: when the def has a dayGap, pause between rounds (s.awaitingRound)
 *   so each round can be played in its own week; resume with startNextRound().
 *   Without it, all rounds are played back to back (headless runContest).
 * meta.pauseDays: for same-week multi-day contests (no dayGap staging), stop
 *   after each day but the last (s.dayOver) so the player sees the day's
 *   result; resume with nextDay(). Headless play never sets it, and the pause
 *   draws no randomness, so the rng sequence is the same either way.
 */
export function startContest(def, player, rng, metaIn = {}) {
  // meta.npcs (optional): the NPC entities to play against instead of sampling
  // def.field (a selection camp cohort, see selection.js). Not stored on the
  // session; meta.cohort (stored) says who they are, and per-round 100-point
  // counts are kept for the tie-breaks.
  const { npcs: given, ...meta } = metaIn;
  const nDays = def.days ?? 1;
  const dayGap = meta.staged ? roundGap(def) : 0;
  const dayEvent = chance(rng, DAY_EVENT_CHANCE) && CONTEST_DAY_EVENTS.length
    ? { ...weightedPick(rng, CONTEST_DAY_EVENTS.map((e) => [e, e.weight ?? 1])) }
    : null;
  if (dayEvent) {
    const at = rollEventMinute(rng, dayEvent.at, def.duration);
    if (at > 0) dayEvent.at = at;
    else delete dayEvent.at;
  }
  const extra = Math.max(0, Number(dayEvent?.extraMinutes) || 0);
  const durations = Array.from({ length: nDays }, (_, d) => def.duration + (d === 0 ? extra : 0));
  const npcs = given
    ? given.map((e) => ({ ...e, skills: { ...e.skills } }))
    : Array.from({ length: def.field.size }, () => makeNpc(rng, def.field));
  const npcTotals = new Array(npcs.length).fill(0);
  const npcByDay = []; // per-round NPC scores, kept only for staged contests (interim standings)
  const npcPerfect = []; // per-round NPC counts of 100-point problems (cohort sessions only)
  const problemsByDay = [];
  // Titles are unique across all days/rounds of one contest (a camp's 一模 and
  // 二模 included: every round's problems are generated here, up front).
  const used = new Set(meta.usedNames ?? []);
  for (let d = 0; d < nDays; d++) {
    const problems = generateProblems(def, rng, d, { used });
    problemsByDay.push(problems);
    const day = [];
    const perfect = [];
    npcs.forEach((npc, k) => {
      npc.form = normal(rng, 0, 4);
      const sum = simulateRun(npc, problems, durations[d], rng);
      npcTotals[k] += sum.score;
      day.push(sum.score);
      perfect.push(sum.perProblem.filter((x) => x >= 100).length);
    });
    npcByDay.push(day);
    npcPerfect.push(perfect);
  }
  const noise = problemsByDay.map((ps) => ps.map(() => normal(rng, 0, 1)));
  const s = {
    ...meta,
    contestId: def.id,
    maxScore: 100 * problemsByDay.reduce((a, ps) => a + ps.length, 0),
    nDays,
    day: 0,
    durations,
    problemsByDay,
    noise,
    usedNames: [...used], // zh titles taken in this contest (plain JSON)
    npcTotals,
    dayEvent,
    baseStress: clamp(player.stress, 0, 100),
    entity: playerEntity(player),
    days: [],
    run: null,
    finished: false,
    ...(dayGap > 0 ? { dayGap, npcByDay, awaitingRound: false, nextWeek: null } : {}),
    ...(meta.cohort ? { npcByDay, npcPerfect } : {}),
  };
  beginDay(s, rng);
  return s;
}

// A day event's minute: `at` is a number or [min, max]; negative counts back
// from the scheduled end. 0 = before the start.
function rollEventMinute(rng, at, duration) {
  if (at === undefined || at === null) return 0;
  let m = Array.isArray(at) ? randInt(rng, Math.round(at[0]), Math.round(at[1])) : Number(at) || 0;
  if (m < 0) m += duration;
  return m > 0 ? clamp(m, 1, duration - 1) : 0;
}

function beginDay(s, rng) {
  const d = s.day;
  const me = { ...s.entity, form: normal(rng, 0, 4), stress: s.baseStress };
  const ev = d === 0 ? s.dayEvent : null;
  const mid = !!ev && ev.at > 0; // happens mid-contest, when the clock gets there
  let t0 = 0;
  if (ev && !mid) {
    me.stress = clamp(me.stress + (Number(ev.stress) || 0), 0, 100);
    t0 = Math.max(0, Number(ev.minutesLost) || 0);
  }
  // NPCs had the extra minutes all along; the player gets them when the event fires.
  const extra = mid ? Math.max(0, Number(ev.extraMinutes) || 0) : 0;
  s.run = newRun(me, s.problemsByDay[d], s.durations[d] - extra, t0, { track: true, event: mid ? ev : null });
  if (ev && !mid) {
    s.run.events.unshift({ t: 0, kind: 'event', id: ev.id, zh: ev.zh, en: ev.en });
  }
}

function endDay(s, rng) {
  s.days.push({ problems: s.run.problems.map(compactProblem), run: runSummary(s.run), detail: s.run.progress });
  if (s.day + 1 < s.nDays) {
    if (s.dayGap > 0) {
      // Staged contest: the next round is held dayGap weeks later.
      s.awaitingRound = true;
      s.run = null;
      return;
    }
    if (s.pauseDays) {
      // Interactive multi-day contest: wait for the player's 下一天.
      s.dayOver = true;
      s.run = null;
      return;
    }
    s.day++;
    beginDay(s, rng);
  } else {
    s.finished = true;
  }
}

/** Begin the next day of a session paused at a day break (s.dayOver). */
export function nextDay(s, rng) {
  if (!s.dayOver) throw new Error('No day break to continue from');
  s.dayOver = false;
  s.day++;
  beginDay(s, rng);
  return s;
}

/**
 * Resume a staged session (s.awaitingRound) with its next round. player (optional)
 * refreshes the contestant from the player's current stats (a week has passed);
 * meta is copied onto the session (e.g. { week }).
 */
export function startNextRound(s, player, rng, meta = {}) {
  if (!s.awaitingRound) throw new Error('No round to start');
  Object.assign(s, meta);
  s.awaitingRound = false;
  s.nextWeek = null;
  if (player) {
    s.entity = playerEntity(player);
    s.baseStress = clamp(player.stress, 0, 100);
  }
  s.day++;
  beginDay(s, rng);
  return s;
}

/**
 * Standing after the rounds played so far of a staged session: the last round's
 * score, the running total, and an estimated rank against the field's running
 * totals (and the running top-K cutoff, if the contest has one).
 */
export function roundStanding(s, def = CONTESTS[s.contestId]) {
  const k = s.days.length;
  const total = s.days.reduce((a, d) => a + d.run.score, 0);
  const field = (s.npcByDay ?? []).slice(0, k);
  const running = s.npcTotals.map((_, j) => field.reduce((a, day) => a + day[j], 0));
  const sorted = [...running, total].sort((a, b) => b - a);
  // A 二階 cohort's team is decided later (決選, after APIO): no cutoff here.
  const topK = s.cohort?.stage === 'toi2' ? null : def?.qualifies?.topK;
  return {
    round: k,
    rounds: s.nDays,
    roundScore: k ? s.days[k - 1].run.score : 0,
    total,
    maxSoFar: 100 * s.problemsByDay.slice(0, k).reduce((a, ps) => a + ps.length, 0),
    rank: 1 + running.filter((x) => x > total).length,
    fieldSize: running.length + 1,
    cutoff: topK ? sorted[Math.min(topK, sorted.length) - 1] : null,
  };
}

/**
 * Player action on a session. Days roll over automatically when the clock runs
 * out, unless the session pauses at day breaks (meta.pauseDays: see nextDay).
 * Refused (false) while finished, between rounds or at a day break.
 */
export function act(s, action, rng) {
  if (s.finished || s.awaitingRound || s.dayOver) return false;
  normalizeSession(s);
  const ok = actRun(s.run, action, rng);
  if (s.run.over) endDay(s, rng);
  return ok;
}

/** Let the greedy policy play the rest of the contest. */
export function autoFinish(s, rng) {
  while (!s.finished && !s.awaitingRound) {
    if (s.dayOver) nextDay(s, rng);
    else act(s, autoAction(s.run), rng);
  }
  return s;
}

/**
 * The player's (noisy) estimate of problem i's difficulty on the current day,
 * or null before the problem is read. It sharpens with work on the problem.
 */
export function estimatedDifficulty(s, i) {
  const run = normalizeRun(s.run);
  const st = run?.progress[i];
  if (!st?.read) return null;
  const sd = NOISE_READ / Math.sqrt(1 + (st.obs ?? 0)) + Math.max(0, run.me.stress - 50) / 5;
  return run.problems[i].difficulty + (s.noise?.[s.day]?.[i] ?? 0) * sd;
}

// The problem as the player believes it: believed topic mix, estimated difficulty.
function perceivedView(s, i) {
  const pr = s.run.problems[i];
  const belief = s.run.progress[i].belief ?? [];
  const tot = belief.reduce((a, b) => a + b.conf, 0);
  const topics = tot > 0
    ? belief.map((b) => ({ id: b.id, w: b.conf / tot }))
    : TOPIC_IDS.map((id) => ({ id, w: 1 / TOPIC_IDS.length }));
  return { topics, shift: (estimatedDifficulty(s, i) ?? pr.difficulty) - pr.difficulty };
}

/**
 * The player's gut feeling about attempting set `subtasks` on problem i (or,
 * with a broken submission, about fixing it): { kind, minutes, p, gain, set }.
 * Uses the estimated difficulty and the believed topics, never the true ones.
 * subtasks omitted: the subtask that looks quickest. null if not possible.
 */
export function perceivedAttempt(s, i, subtasks) {
  const run = normalizeRun(s?.run);
  if (!run || run.over || !run.progress[i]?.read) return null;
  const info = actionInfo(run, i, subtasks, perceivedView(s, i));
  if (!info) return null;
  return {
    kind: info.kind,
    minutes: info.minutes,
    p: info.p,
    gain: info.gain,
    set: info.set,
    retry: !!info.retry,
    bonus: Math.round(info.bonus ?? 0),
  };
}

/** perceivedAttempt for the default choice, plus the hardest subtask (old shape). */
export function perceivedInfo(s, i, subtasks) {
  const info = perceivedAttempt(s, i, subtasks);
  if (!info) return null;
  const pr = s.run.problems[i];
  return { ...info, sub: info.set?.length ? pr.subtasks[hardestOf(pr, info.set)] : undefined };
}

/**
 * Everything the player may know about problem i right now. Before reading:
 * only the label and the title.
 */
export function problemView(s, i) {
  const run = normalizeRun(s?.run);
  if (!run || !run.problems[i]) return null;
  const pr = run.problems[i];
  const st = run.progress[i];
  const read = !!st.read;
  return {
    label: pr.label,
    name: pr.name,
    read,
    subtasks: read
      ? pr.subtasks.map((x, j) => ({
          points: x.points,
          covers: [...(x.covers ?? [])],
          solved: !!st.solved[j],
          failed: !!st.failed[j],
          insight: round2(clamp((Number(st.insight?.[j]) || 0) / INSIGHT_CAP, 0, 1)),
        }))
      : null,
    difficultyEst: read ? Math.round(estimatedDifficulty(s, i)) : null,
    belief: read ? (st.belief ?? []).map((b) => ({ id: b.id, conf: b.conf })) : [],
    status: st.status,
    pending: st.pending ? [...st.pending] : null,
    score: st.score,
    tested: !!st.tested,
    hacked: !!st.hacked,
    hack: st.hack ?? 0,
    stuck: !!st.stuck,
  };
}

export const currentScore = (s) =>
  s.days.reduce((a, d) => a + d.run.score, 0) + (s.finished || !s.run ? 0 : runSummary(s.run).score);

// The topic that cost the most "gettable" points: unsolved subtasks whose
// requirement was within reach of your skill, split across the problem's
// topics by weight. Names two topics when the runner-up is close.
export function contestReview(s) {
  const lost = {};
  const all = {};
  const add = (table, pr, pts) => {
    for (const t of problemTopics(pr)) table[t.id] = (table[t.id] ?? 0) + pts * t.w;
  };
  s.days.forEach((d, di) => {
    s.problemsByDay[di].forEach((pr, i) => {
      const st = d.detail[i];
      const solved = Array.isArray(st.solved) ? st.solved : pr.subtasks.map((_, j) => j < (Number(st.next) || 0));
      const open = pr.subtasks.reduce((a, sub, j) => a + (solved[j] ? 0 : sub.points), 0);
      // Hack points shrink every unsolved subtask's share evenly.
      const keep = open > 0 ? Math.max(0, 1 - (st.hack || 0) / open) : 0;
      pr.subtasks.forEach((sub, j) => {
        if (solved[j]) return;
        const share = sub.points * keep;
        add(all, pr, share);
        if (effectiveSkill({ ...s.entity, form: 0, stress: s.baseStress }, pr, sub) + 8 >= sub.req) add(lost, pr, share);
      });
    });
  });
  const table = Object.keys(lost).length ? lost : all;
  const [top, second] = Object.entries(table).sort((a, b) => b[1] - a[1]);
  if (!top || top[1] <= 0) return null;
  const name = (id) => TOPIC_BY_ID[id] ?? { zh: id, en: id };
  const t = name(top[0]);
  if (second && second[1] >= 0.8 * top[1] && Math.round(second[1]) > 0) {
    const u = name(second[0]);
    const pts = Math.round(top[1] + second[1]);
    return {
      topic: top[0],
      topics: [top[0], second[0]],
      points: pts,
      zh: `輸在${t.zh}和${u.zh}沒有想好（少了 ${pts} 分）`,
      en: `${t.en} and ${u.en} cost you the most (${pts} points)`,
    };
  }
  const pts = Math.round(top[1]);
  return {
    topic: top[0],
    topics: [top[0]],
    points: pts,
    zh: `輸在${t.zh}沒有想好（少了 ${pts} 分）`,
    en: `${t.en} cost you the most (${pts} points)`,
  };
}

/** Cutoff gap: positive = points short of advancing, null if no cutoff. */
export function cutoffGap(r) {
  if (r.cutoff === null || r.cutoff === undefined) return null;
  if (r.qualified) return 0;
  return Math.max(1, r.cutoff - r.score);
}

/** Turn a finished session into the same result shape runContest() returns. */
export function finalizeContest(s, def = CONTESTS[s.contestId]) {
  if (!s.finished) throw new Error('Contest is not finished');
  const score = s.days.reduce((a, d) => a + d.run.score, 0);
  const r = rankContest(def, score, s.npcTotals, s.maxScore);
  r.days = s.days.map((d) => ({ problems: d.problems, run: d.run }));
  r.review = contestReview(s);
  // A mid-contest event only counts if the player was still there when it happened.
  const happened = s.dayEvent && (!(s.dayEvent.at > 0) || s.days[0]?.run.events.some((e) => e.kind === 'event'));
  r.dayEvent = happened ? { id: s.dayEvent.id, zh: s.dayEvent.zh, en: s.dayEvent.en } : null;
  r.gap = cutoffGap(r);
  return r;
}

/** Headless: start, auto-play, finalize. */
export function runContest(def, player, rng) {
  return finalizeContest(autoFinish(startContest(def, player, rng), rng), def);
}
