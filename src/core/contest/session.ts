// Whole contests: days, staged rounds, day breaks, standings, finalizing.
// See run.ts for one day, sets.ts / beliefs.ts for the rules, policy.ts for
// the AI and view.ts for what the player may see. The engine overview is in
// ../contestSession.ts.

import { CONTEST_DAY_EVENTS } from '../../data/contestDayEvents.ts';
import { CONTESTS } from '../../data/contests.ts';
import { normal, chance, weightedPick, randInt } from '../rng.ts';
import { clamp } from '../util.ts';
import { makeNpc, playerEntity } from './model.ts';
import { describeImplementation } from './implementation.ts';
import { generateProblems, compactProblem, planPapers } from './problems.ts';
import { drawPrelim } from './prelim.ts';
import { drawSchool } from './school.ts';
import { drawIoi, makeIoiNpc } from './ioi.ts';
import { drawApio } from './apio.ts';
import { drawCamp } from './camp.ts';
import { rankContest, cutoffGap } from './ranking.ts';
import { DAY_EVENT_CHANCE } from './rules.ts';
import { newRun, actRun, runSummary } from './run.ts';
import { playerAutoAction, simulateRun } from './policy.ts';
import { contestReview } from './review.ts';
import { contestPractice } from './experience.ts';
import type {
  Action, ContestDef, DayEvent, DayEventDef, Entity, FinalizedResult, Player, Problem, Rng, RoundStanding, Session, SessionMeta } from '../types.ts';

// ---------- whole contests ----------
/** Weeks between rounds for a contest def (0 = all rounds in one week). */
export const roundGap = (def: Pick<ContestDef, 'days' | 'dayGap'>) => ((def.days ?? 1) > 1 ? Math.max(0, Math.floor(Number(def.dayGap) || 0)) : 0);

interface ContestOptions extends SessionMeta {
  npcs?: Entity[];
  papers?: Problem[][];
  pastTitles?: string[];
  /** Balance studies can observe individual scores without growing a save. */
  onNpcDay?: (day: number, npc: number, scores: readonly number[]) => void;
}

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
export function startContest(def: ContestDef, player: Player, rng: Rng, metaIn: ContestOptions = {}): Session {
  // meta.npcs (optional): the NPC entities to play against instead of sampling
  // def.field (a selection camp cohort, see selection.ts). Not stored on the
  // session; meta.cohort (stored) says who they are, and per-round 100-point
  // counts are kept for the tie-breaks.
  const { npcs: given, papers: supplied, pastTitles, onNpcDay, ...meta } = metaIn;
  const nDays = def.days ?? 1;
  const dayGap = meta.staged ? roundGap(def) : 0;
  let dayEvent: DayEvent | null = null;
  if (chance(rng, DAY_EVENT_CHANCE) && CONTEST_DAY_EVENTS.length) {
    const drawn = weightedPick(rng, CONTEST_DAY_EVENTS.map((e) => [e, e.weight ?? 1]));
    const at = rollEventMinute(rng, drawn.at, def.duration);
    dayEvent = { ...drawn, at };
    if (!(at > 0)) delete dayEvent.at;
  }
  const extra = Math.max(0, Number(dayEvent?.extraMinutes) || 0);
  const durations = Array.from({ length: nDays }, (_, d) => def.duration + (d === 0 ? extra : 0));
  const bank = def.problemBank;
  const sampleNpc = bank === 'ioi' ? makeIoiNpc : makeNpc;
  const npcs = given
    ? given.map((e) => ({ ...e, skills: { ...e.skills } }))
    : Array.from({ length: def.field.size }, () => sampleNpc(rng, def.field));
  const npcTotals = new Array<number>(npcs.length).fill(0);
  const npcByDay: number[][] = []; // per-round NPC scores, kept only for staged contests (interim standings)
  const npcPerfect: number[][] = []; // per-round NPC counts of 100-point problems (cohort sessions only)
  const problemsByDay: Problem[][] = [];
  // Titles are unique across all days/rounds of one contest (a camp's 一模 and
  // 二模 included: every round's problems are generated here, up front).
  const used = new Set(meta.usedNames ?? []);
  // Explicit papers (including historical demo codes) take precedence.
  let papers = supplied;
  if (bank === 'toi1' || bank === 'toi2') {
    if (!supplied?.some(Boolean)) papers = drawCamp(bank, def.topicRule!, rng, pastTitles);
  } else if (bank === 'ioi') {
    if (!supplied?.some(Boolean)) {
      const { edition, days } = drawIoi(rng, pastTitles);
      meta.ioi = edition;
      papers = days;
    }
  } else if (bank === 'apio') {
    if (!supplied?.[0]) {
      const { edition, problems } = drawApio(rng, pastTitles);
      meta.apio = edition;
      papers = [problems];
    }
  } else if (bank && !supplied?.[0]) {
    papers = [bank === 'toiPrelim' ? drawPrelim(rng) : drawSchool(def, rng)];
  }
  // Other contests retain their original day-by-day RNG order.
  const planned = planPapers(def, rng, used, papers);
  for (let d = 0; d < nDays; d++) {
    // Optional supplied papers are shared by the field and the player.
    const paper = papers?.[d];
    const problems = planned?.days[d] ?? paper ?? generateProblems(def, rng, d, { used });
    if (paper) for (const p of paper) used.add(p.name.zh);
    // As with generated problems, the player's debug modifiers only apply
    // after the NPC simulation. Both use the same question and base times.
    const field = paper?.map((p) => ({
      ...p, subtasks: p.subtasks.map((sub) => ({ ...sub, complexity: undefined })),
    })) ?? problems;
    problemsByDay.push(problems);
    const day: number[] = [];
    const perfect: number[] = [];
    npcs.forEach((npc, k) => {
      npc.form = normal(rng, 0, 4);
      const sum = simulateRun(npc, field, durations[d], rng);
      onNpcDay?.(d, k, sum.perProblem);
      npcTotals[k] += sum.score;
      day.push(sum.score);
      perfect.push(sum.perProblem.filter((x) => x >= 100).length);
    });
    // Keep the NPC field and its random stream unchanged. Derive the player's
    // implementation costs and legal stress inputs from this same paper.
    if (!paper) for (const problem of problems) describeImplementation(problem);
    npcByDay.push(day);
    npcPerfect.push(perfect);
  }
  const noise = problemsByDay.map((ps) => ps.map(() => normal(rng, 0, 1)));
  const s: Session = {
    ...meta,
    contestId: def.id,
    maxScore: 100 * problemsByDay.reduce((a, ps) => a + ps.length, 0),
    nDays,
    day: 0,
    durations,
    problemsByDay,
    ...(planned?.fallback && { paperFallback: planned.fallback }),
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
  const practice = contestPractice(player, def.id, meta.year);
  if (practice) s.entity.practice = practice;
  beginDay(s, rng);
  return s;
}

// A day event's minute: `at` is a number or [min, max]; negative counts back
// from the scheduled end. 0 = before the start.
function rollEventMinute(rng: Rng, at: DayEventDef['at'], duration: number) {
  if (at === undefined || at === null) return 0;
  let m = Array.isArray(at) ? randInt(rng, Math.round(at[0]), Math.round(at[1])) : Number(at) || 0;
  if (m < 0) m += duration;
  return m > 0 ? clamp(m, 1, duration - 1) : 0;
}

function beginDay(s: Session, rng: Rng) {
  const d = s.day;
  const poise = s.entity.practice?.poise ?? 0;
  const me = { ...s.entity, form: normal(rng, 0, 4) * (1 - poise / 2), stress: s.baseStress };
  const ev = d === 0 ? s.dayEvent : null;
  const mid = !!ev && (ev.at ?? 0) > 0; // happens mid-contest, when the clock gets there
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

function endDay(s: Session, rng: Rng) {
  if (!s.run) return;
  s.days.push({ problems: s.run.problems.map(compactProblem), run: runSummary(s.run), detail: s.run.progress });
  if (s.day + 1 < s.nDays) {
    if ((s.dayGap ?? 0) > 0) {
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
export function nextDay(s: Session, rng: Rng) {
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
export function startNextRound(s: Session, player: Player | null, rng: Rng, meta: SessionMeta = {}) {
  if (!s.awaitingRound) throw new Error('No round to start');
  Object.assign(s, meta);
  s.awaitingRound = false;
  s.nextWeek = null;
  if (player) {
    s.entity = playerEntity(player);
    const practice = contestPractice(player, s.contestId, s.year);
    if (practice) s.entity.practice = practice;
    s.baseStress = clamp(player.stress, 0, 100);
  }
  delete s.lesson;
  s.day++;
  beginDay(s, rng);
  return s;
}

/**
 * Standing after the rounds played so far of a staged session: the last round's
 * score, the running total, and an estimated rank against the field's running
 * totals (and the running top-K cutoff, if the contest has one).
 */
export function roundStanding(s: Session, def: ContestDef = CONTESTS[s.contestId]): RoundStanding {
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
export function act(s: Session, action: Action | null, rng: Rng) {
  if (!s.run || s.finished || s.awaitingRound || s.dayOver) return false;
  const ok = actRun(s.run, action, rng);
  if (s.run.over) endDay(s, rng);
  return ok;
}

/** Let auto-play finish the contest on what the player can see. */
export function autoFinish(s: Session, rng: Rng) {
  while (!s.finished && !s.awaitingRound) {
    if (s.dayOver) nextDay(s, rng);
    else act(s, playerAutoAction(s), rng);
  }
  return s;
}

export const currentScore = (s: Session) =>
  s.days.reduce((a, d) => a + d.run.score, 0) + (s.finished || !s.run ? 0 : runSummary(s.run).score);

/** Turn a finished session into the same result shape runContest() returns. */
export function finalizeContest(s: Session, def: ContestDef = CONTESTS[s.contestId]): FinalizedResult {
  if (!s.finished) throw new Error('Contest is not finished');
  const score = s.days.reduce((a, d) => a + d.run.score, 0);
  const r = rankContest(def, score, s.npcTotals, s.maxScore);
  // A mid-contest event only counts if the player was still there when it happened.
  const happened = s.dayEvent && (!((s.dayEvent.at ?? 0) > 0) || s.days[0]?.run.events.some((e) => e.kind === 'event'));
  const { dayEvent } = s;
  return {
    ...r,
    days: s.days.map((d) => ({ problems: d.problems, run: d.run })),
    review: contestReview(s),
    dayEvent: dayEvent && happened ? { id: dayEvent.id, zh: dayEvent.zh, en: dayEvent.en } : null,
    gap: cutoffGap(r),
  };
}

/** Headless: start, auto-play, finalize. */
export function runContest(def: ContestDef, player: Player, rng: Rng) {
  return finalizeContest(autoFinish(startContest(def, player, rng), rng), def);
}
