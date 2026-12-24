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
//
// This module: whole contests (days, staged rounds, day breaks, standings,
// finalizing). See run.js for one day, sets.js / beliefs.js for the rules,
// policy.js for the AI and view.js for what the player may see.

import { CONTEST_DAY_EVENTS } from '../../data/contestDayEvents.js';
import { CONTESTS } from '../../data/contests.js';
import { normal, chance, weightedPick, randInt } from '../rng.js';
import { clamp } from '../util.js';
import { makeNpc, playerEntity } from './model.js';
import { generateProblems, compactProblem } from './problems.js';
import { rankContest, cutoffGap } from './ranking.js';
import { DAY_EVENT_CHANCE } from './rules.js';
import { newRun, actRun, runSummary } from './run.js';
import { autoAction, simulateRun } from './policy.js';
import { normalizeSession } from './migrate.js';
import { contestReview } from './review.js';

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

export const currentScore = (s) =>
  s.days.reduce((a, d) => a + d.run.score, 0) + (s.finished || !s.run ? 0 : runSummary(s.run).score);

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
