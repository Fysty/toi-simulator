// Interactive contest sessions.
//
// A contest is played one action at a time against a "day run": the clock,
// the problems of the current day, per-problem progress and a verdict log.
// The player drives it through act(); NPCs and headless play drive the very
// same engine with autoAction(), a greedy policy that picks the subtask with
// the best P(solve) × points / minutes (the original contest AI).
//
// Everything here is plain JSON (it is saved to localStorage mid-contest) and
// all randomness goes through the caller's seeded rng (state.rng in a game).

import { TOPIC_BY_ID } from '../data/topics.js';
import { BUG_REASONS } from '../data/bugs.js';
import { CONTEST_DAY_EVENTS } from '../data/contestDayEvents.js';
import { CONTESTS } from '../data/contests.js';
import { nextFloat, normal, chance, pick, weightedPick } from './rng.js';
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
const NOISE_UNREAD = 9; // sd of the difficulty estimate before reading everything
const NOISE_READ = 3;
const TLE_SHARE = 0.3; // share of "bugs" on non-brute subtasks that are TLE/MLE instead of WA
const TESTED_BUG_FACTOR = 0.2; // 對拍 cuts the WA chance of the next submission to 20%
const DAY_EVENT_CHANCE = 0.3;
const HACK_MINUTES = 15;
const REST_MINUTES = 8;
const REST_RELIEF = 12;

// ---------- small helpers ----------
const fixMinutes = (me) => 8 + 30 * (1 - clamp(me.debug, 0, 100) / 100);
const fixChance = (me, tested) => clamp(0.45 + me.debug / 200 + (tested ? 0.4 : 0), 0, 0.95);
const optimizeMinutes = (me) => 10 + 18 * (1 - clamp(me.speed, 0, 100) / 100);
const optimizeChance = (me) => clamp(0.45 + me.speed / 200, 0, 0.95);
const testMinutes = (me) => 10 + 12 * (1 - clamp(me.speed, 0, 100) / 100);
const readMinutes = (run) => 4 + 2 * run.problems.length;
const addStress = (me, d) => (me.stress = clamp(me.stress + d, 0, 100));

function newProgress() {
  return { next: 0, score: 0, stuck: false, status: 'idle', tested: false, debugTries: 0, optTries: 0, hacked: false, hack: 0 };
}

/** A single contest day for one contestant. */
export function newRun(entity, problems, duration, t0 = 0) {
  return {
    me: { ...entity, skills: { ...entity.skills } },
    problems,
    duration,
    t: Math.min(t0, duration),
    lastSubmit: null,
    readAll: false,
    progress: problems.map(newProgress),
    events: [],
    over: t0 >= duration,
  };
}

const remaining = (run) => run.duration - run.t;
const doneProblem = (run, i) => run.progress[i].next >= run.problems[i].subtasks.length;

function log(run, kind, extra = {}) {
  run.events.push({ t: Math.round(run.t * 10) / 10, kind, ...extra });
}

// Spend time; returns false (and ends the day) if the action can't finish in time.
function spend(run, minutes, what) {
  if (run.t + minutes > run.duration) {
    run.t = run.duration;
    log(run, 'timeout', what);
    run.over = true;
    return false;
  }
  run.t += minutes;
  return true;
}

// Submission gate: in the final window, submissions need a longer gap.
function submit(run, what) {
  const gap = run.t > run.duration - FINAL_WINDOW ? FINAL_GAP : SUBMIT_GAP;
  if (run.lastSubmit !== null && run.t - run.lastSubmit < gap) {
    const wait = run.lastSubmit + gap - run.t;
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

function accept(run, i) {
  const st = run.progress[i];
  const sub = run.problems[i].subtasks[st.next];
  st.score += sub.points;
  log(run, 'ac', { problem: i, subtask: st.next, points: sub.points });
  st.next++;
  st.status = 'idle';
  st.tested = false;
  st.debugTries = 0;
  st.optTries = 0;
  addStress(run.me, -1);
}

// ---------- what can be done right now ----------
/**
 * Info about attacking problem i's next subtask, using the TRUE difficulty
 * (the auto policy) or a shifted one (the player's estimate).
 */
export function attemptInfo(run, i, reqShift = 0) {
  const pr = run.problems[i];
  const st = run.progress[i];
  if (st.stuck || doneProblem(run, i)) return null;
  const sub = pr.subtasks[st.next];
  if (st.status === 'wa') return { kind: 'debug', minutes: fixMinutes(run.me), p: fixChance(run.me, st.tested), sub };
  if (st.status === 'tle') return { kind: 'optimize', minutes: optimizeMinutes(run.me), p: optimizeChance(run.me), sub };
  const req = sub.req + reqShift;
  const eff = effectiveSkill(run.me, pr, sub);
  return { kind: 'attempt', minutes: solveMinutes(run.me, { ...sub, req }, eff), p: solveChance(eff, req), sub };
}

/** Which actions are legal (for buttons and validation). */
export function canAct(run, action) {
  if (run.over) return false;
  const i = action.problem;
  const st = run.progress[i];
  switch (action.type) {
    case 'attempt':
      return !!st && !st.stuck && !doneProblem(run, i) && st.status !== 'tle';
    case 'optimize':
      return !!st && !st.stuck && st.status === 'tle';
    case 'test':
      return !!st && !st.stuck && !doneProblem(run, i) && st.status !== 'tle' && !st.tested;
    case 'hack':
      return !!st && !st.hacked && !doneProblem(run, i) && (st.stuck || st.status !== 'idle');
    case 'read':
      return !run.readAll;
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
 * action: {type:'attempt'|'optimize'|'test'|'hack'|'read'|'rest'|'end', problem?}
 * Returns false if the action was not legal.
 */
export function actRun(run, action, rng) {
  if (!canAct(run, action)) return false;
  const i = action.problem;
  const st = run.progress[i];
  const me = run.me;
  switch (action.type) {
    case 'attempt': {
      if (st.status === 'wa') return debug(run, i, rng);
      const info = attemptInfo(run, i);
      const what = { problem: i, subtask: st.next };
      if (!chance(rng, info.p)) {
        // The idea doesn't come. A failed idea locks the problem.
        run.t = Math.min(run.duration, run.t + info.minutes * 1.3);
        st.stuck = true;
        addStress(me, 2);
        log(run, 'stuck', what);
        break;
      }
      if (!spend(run, info.minutes, what)) break;
      if (!submit(run, what)) break;
      judge(run, i, rng);
      break;
    }
    case 'optimize': {
      const what = { problem: i, subtask: st.next };
      st.optTries++;
      if (!spend(run, optimizeMinutes(me), what)) break;
      if (!chance(rng, optimizeChance(me))) {
        addStress(me, 2);
        log(run, 'optfail', what);
        break;
      }
      if (!submit(run, what)) break;
      accept(run, i);
      break;
    }
    case 'test': {
      const what = { problem: i, subtask: st.next };
      if (!spend(run, testMinutes(me), what)) break;
      st.tested = true;
      log(run, 'test', what);
      break;
    }
    case 'hack': {
      const what = { problem: i, subtask: st.next };
      st.stuck = true;
      st.hacked = true;
      if (!spend(run, Math.min(HACK_MINUTES, remaining(run)), what)) break;
      if (!submit(run, what)) break;
      const left = 100 - st.score;
      const u = nextFloat(rng);
      const pts = u < 0.35 ? 0 : Math.max(1, Math.round(left * 0.3 * nextFloat(rng)));
      st.hack = pts;
      st.score += pts;
      log(run, 'hack', { ...what, points: pts });
      break;
    }
    case 'read':
      run.readAll = true;
      spend(run, readMinutes(run), {});
      if (!run.over) log(run, 'read');
      break;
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

function debug(run, i, rng) {
  const st = run.progress[i];
  const what = { problem: i, subtask: st.next };
  st.debugTries++;
  if (!spend(run, fixMinutes(run.me), what)) return true;
  if (!chance(rng, fixChance(run.me, st.tested))) {
    addStress(run.me, 3);
    log(run, 'debugfail', what);
  } else if (submit(run, what)) {
    accept(run, i);
  }
  if (run.t >= run.duration) run.over = true;
  return true;
}

// A correct idea, submitted: AC, WA (a real CP sin) or TLE/MLE (too slow).
function judge(run, i, rng) {
  const st = run.progress[i];
  const sub = run.problems[i].subtasks[st.next];
  const what = { problem: i, subtask: st.next };
  if (chance(rng, bugChance(run.me))) {
    if (!sub.brute && chance(rng, TLE_SHARE)) {
      st.status = 'tle';
      addStress(run.me, 2);
      log(run, 'tle', { ...what, mle: chance(rng, 0.3) });
      return;
    }
    if (!st.tested || chance(rng, TESTED_BUG_FACTOR)) {
      st.status = 'wa';
      st.tested = false;
      addStress(run.me, 3);
      log(run, 'wa', { ...what, reason: pick(rng, BUG_REASONS) });
      return;
    }
  }
  accept(run, i);
}

// ---------- the greedy policy ----------
/** The original contest AI as a policy: fix what just broke, else best value subtask. */
export function autoAction(run) {
  if (run.over) return null;
  let best = null;
  for (let i = 0; i < run.problems.length; i++) {
    const st = run.progress[i];
    if (st.stuck || doneProblem(run, i)) continue;
    const info = attemptInfo(run, i);
    if (run.t + info.minutes > run.duration) continue;
    // A broken submission gets exactly one fix attempt, right away.
    if (st.status === 'wa') {
      if (st.debugTries === 0) return { type: 'attempt', problem: i };
      continue;
    }
    if (st.status === 'tle') {
      if (st.optTries === 0) return { type: 'optimize', problem: i };
      continue;
    }
    const value = (info.p * info.sub.points) / info.minutes;
    if (!best || value > best.value) best = { i, value, p: info.p };
  }
  if (!best || best.p < 0.02) return { type: 'end' };
  return { type: 'attempt', problem: best.i };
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
 */
export function startContest(def, player, rng, meta = {}) {
  const nDays = def.days ?? 1;
  const dayGap = meta.staged ? roundGap(def) : 0;
  const dayEvent = chance(rng, DAY_EVENT_CHANCE) && CONTEST_DAY_EVENTS.length
    ? { ...weightedPick(rng, CONTEST_DAY_EVENTS.map((e) => [e, e.weight ?? 1])) }
    : null;
  const extra = Math.max(0, Number(dayEvent?.extraMinutes) || 0);
  const durations = Array.from({ length: nDays }, (_, d) => def.duration + (d === 0 ? extra : 0));
  const npcs = Array.from({ length: def.field.size }, () => makeNpc(rng, def.field));
  const npcTotals = new Array(npcs.length).fill(0);
  const npcByDay = []; // per-round NPC scores, kept only for staged contests (interim standings)
  const problemsByDay = [];
  // Titles are unique across all days/rounds of one contest (a camp's 一模 and
  // 二模 included: every round's problems are generated here, up front).
  const used = new Set(meta.usedNames ?? []);
  for (let d = 0; d < nDays; d++) {
    const problems = generateProblems(def, rng, d, { used });
    problemsByDay.push(problems);
    const day = [];
    npcs.forEach((npc, k) => {
      npc.form = normal(rng, 0, 4);
      const sc = simulateRun(npc, problems, durations[d], rng).score;
      npcTotals[k] += sc;
      day.push(sc);
    });
    npcByDay.push(day);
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
  };
  beginDay(s, rng);
  return s;
}

function beginDay(s, rng) {
  const d = s.day;
  const me = { ...s.entity, form: normal(rng, 0, 4), stress: s.baseStress };
  let t0 = 0;
  if (d === 0 && s.dayEvent) {
    me.stress = clamp(me.stress + (Number(s.dayEvent.stress) || 0), 0, 100);
    t0 = Math.max(0, Number(s.dayEvent.minutesLost) || 0);
  }
  s.run = newRun(me, s.problemsByDay[d], s.durations[d], t0);
  if (d === 0 && s.dayEvent) {
    s.run.events.unshift({ t: 0, kind: 'event', zh: s.dayEvent.zh, en: s.dayEvent.en });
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
    s.day++;
    beginDay(s, rng);
  } else {
    s.finished = true;
  }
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
  const topK = def?.qualifies?.topK;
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

/** Player action on a session. Days roll over automatically when the clock runs out. */
export function act(s, action, rng) {
  if (s.finished || s.awaitingRound) return false;
  const ok = actRun(s.run, action, rng);
  if (s.run.over) endDay(s, rng);
  return ok;
}

/** Let the greedy policy play the rest of the contest. */
export function autoFinish(s, rng) {
  while (!s.finished && !s.awaitingRound) act(s, autoAction(s.run), rng);
  return s;
}

/** The player's (noisy) estimate of problem i's difficulty on the current day. */
export function estimatedDifficulty(s, i) {
  const run = s.run;
  const sd = (run.readAll ? NOISE_READ : NOISE_UNREAD) + Math.max(0, run.me.stress - 50) / 5;
  return run.problems[i].difficulty + s.noise[s.day][i] * sd;
}

/** attemptInfo as the player perceives it (estimated difficulty). */
export function perceivedInfo(s, i) {
  return attemptInfo(s.run, i, estimatedDifficulty(s, i) - s.run.problems[i].difficulty);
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
      pr.subtasks.forEach((sub, j) => {
        if (j < st.next) return;
        const share = st.hack && j === st.next ? Math.max(0, sub.points - st.hack) : sub.points;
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
  r.dayEvent = s.dayEvent ? { id: s.dayEvent.id, zh: s.dayEvent.zh, en: s.dayEvent.en } : null;
  r.gap = cutoffGap(r);
  return r;
}

/** Headless: start, auto-play, finalize. */
export function runContest(def, player, rng) {
  return finalizeContest(autoFinish(startContest(def, player, rng), rng), def);
}
