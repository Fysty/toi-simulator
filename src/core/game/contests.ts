// Contests in the weekly loop: starting a scheduled contest, staged camps
// (rounds weeks apart), the pending interactive contest API, and applying a
// result (awards, qualifications, messages, hooks).
import { CONTESTS } from '../../data/contests.ts';
import { TOPIC_IDS } from '../../data/topics.ts';
import { HOOKS } from '../../data/hooks.ts';
import { TOTAL_WEEKS, weekInfo } from '../calendar.ts';
import {
  act,
  autoFinish,
  nextDay,
  roundGap,
  roundStanding,
  startContest,
  startNextRound,
} from '../contestSession.ts';
import { apioTeamLine, contestDetail, statsSnapshot } from '../history.ts';
import { contestDef, rollField, sessionDef } from '../region.ts';
import { favourAfterContest } from '../parents.ts';
import { addQual, clampPlayer, hasQual } from '../player.ts';
import {
  cohortField,
  commitApio,
  commitPrelim,
  commitStage2,
  createCohort,
  recordPractice,
} from '../selection.ts';
import { endGame } from './end.ts';
import { learnFromContest } from './contestLearning.ts';
import { sayInto } from './messages.ts';
import { isEligible, isLaterRoundSlot } from './schedule.ts';
import { announceFinal, finalizeWithSelection, fmt1 } from './selection.ts';
import type { Action, ContestDef, ContestSlot, Ctx, FinalizedResult, GameState, InterimResult, Session, SessionMeta, WeekInfo } from '../types.ts';

const MISS_SCHOOL_GRADES = 3; // grades lost to a multi-week camp (spread over the rounds if staged)

export function handleContest(state: GameState, ev: ContestSlot, info: WeekInfo, ctx: Ctx) {
  const p = state.player;
  let def = contestDef(state, ev.id);
  if (isLaterRoundSlot(ev) || alreadyRunning(state, def, ctx)) return;
  if (def.skipIf && hasQual(p, def.skipIf, info.year)) {
    ctx.say(`你已經有${CONTESTS[def.skipIf].zh}資格，免考${def.zh}。`, `Already qualified for ${CONTESTS[def.skipIf].en}: you skip the ${def.en}.`, 'muted');
    return;
  }
  if (!isEligible(p, ev, info.year)) {
    if (def.announceMissed) {
      ctx.say(`${def.zh} 舉行了，但你沒有參賽資格。`, `${def.en} took place, but you didn't qualify.`, 'muted');
    }
    return;
  }
  def = rollField(def, state.rng); // this year's field size (the 區賽, NHSPC)
  const staged = roundGap(def) > 0;
  // TOI 一階 starts this year's selection cohort; 二階 plays against its top 12.
  if (def.id === 'toi1') createCohort(state, def, info.year);
  const field = {
    ...cohortField(state, def, info.year),
    ...((staged || def.id === 'apio' || def.id === 'ioi') && { pastTitles: state.results.filter(r => r.contestId === def.id)
      .flatMap(r => (r.days ?? []).flatMap(d => d.problems.map(p => p.name.zh))) }),
  };
  if (staged) campWeek(state, def, 0, ctx, info);
  if (ctx.interactive && !state.pendingContest) {
    // The player plays it after this week resolves; see finishPendingContest().
    // entered: false until the player presses 進入比賽 (enterPendingContest), so
    // the week's log stays on screen first. pauseDays: stop at each day break.
    const meta: SessionMeta = { week: state.week, year: info.year, focus: ctx.focus ?? null, entered: false, pauseDays: true, ...field };
    state.pendingContest = startContest(def, p, state.rng, staged ? { ...meta, startWeek: state.week, staged: true } : meta);
    if (staged) {
      ctx.say(`🏁 ${def.zh}第 1 場開始了！`, `🏁 The ${def.en} begins: round 1!`, 'contest');
    } else {
      ctx.say(`🏁 ${def.zh} 開始了！`, `🏁 The ${def.en} begins!`, 'contest');
    }
    return;
  }
  if (!staged) {
    const session = autoFinish(startContest(def, p, state.rng, { ...field, week: state.week, year: info.year }), state.rng);
    finishSession(state, def, session, info, ctx);
    return;
  }
  const meta = { week: state.week, startWeek: state.week, year: info.year, focus: ctx.focus ?? null, staged: true, ...field };
  afterRound(state, def, autoFinish(startContest(def, p, state.rng, meta), state.rng), info, ctx);
}

// True when this scheduled contest is already running as a staged contest
// (its later round is this week, or it is between rounds).
function alreadyRunning(state: GameState, def: ContestDef, ctx: Ctx) {
  return ctx.roundContestId === def.id || state.roundContest?.contestId === def.id || state.pendingContest?.contestId === def.id;
}

// One week of a staged camp: the missSchool grades cost is spread over the
// rounds, and the week's plan counts toward the camp's 平時成績.
function campWeek(state: GameState, def: ContestDef, k: number, ctx: Ctx, info: WeekInfo) {
  const p = state.player;
  if (ctx.plan) recordPractice(state, def.id, k, ctx.plan, info.year);
  if (!def.missSchool) return;
  p.grades -= MISS_SCHOOL_GRADES / (def.days ?? 1);
  ctx.say(
    `這週在${def.zh}（第 ${k + 1} 場），學校的課落後了。`,
    `A week at the ${def.en} (round ${k + 1}): you fell behind at school.`,
    'muted',
  );
}

// A round of a staged contest just ended (auto-played or by the player): either
// wait for the next round, or finalize on the sum of all rounds.
function afterRound(state: GameState, def: ContestDef, s: Session, info: WeekInfo, ctx: Ctx) {
  if (!s.awaitingRound) {
    finishSession(state, def, s, info, ctx, s.week, s.startWeek ?? null);
    return;
  }
  s.nextWeek = info.week + (s.dayGap ?? 0);
  learnFromContest(state.player, s, ctx.say);
  state.roundContest = s;
  const st = roundStanding(s, def);
  ctx.say(
    `📊 ${def.zh}第 ${st.round} 場：${st.roundScore} 分。累計 ${st.total} / ${st.maxSoFar} 分，暫列第 ${st.rank} / ${st.fieldSize} 名左右${st.cutoff !== null ? `（目前晉級線約 ${st.cutoff} 分）` : ''}。`,
    `📊 ${def.en}, round ${st.round}: ${st.roundScore} points. Total so far ${st.total} / ${st.maxSoFar}, roughly rank ${st.rank} / ${st.fieldSize}${st.cutoff !== null ? ` (current cutoff about ${st.cutoff})` : ''}.`,
    'contest',
  );
  const n = s.dayGap ?? 0;
  ctx.say(
    `第 ${st.round + 1} 場在 ${n} 週後。`,
    `Round ${st.round + 1} is in ${n} week${n === 1 ? '' : 's'}.`,
    'muted',
  );
}

// The next round of a staged contest is this week.
export function playNextRound(state: GameState, info: WeekInfo, ctx: Ctx) {
  const s = state.roundContest;
  if (!s) return;
  const def = sessionDef(state, s);
  const p = state.player;
  state.roundContest = null;
  ctx.roundContestId = def.id;
  startNextRound(s, p, state.rng, { week: state.week });
  campWeek(state, def, s.day, ctx, info);
  if (ctx.interactive) {
    s.entered = false;
    state.pendingContest = s;
    ctx.say(`🏁 ${def.zh}第 ${s.day + 1} 場開始了！`, `🏁 The ${def.en}: round ${s.day + 1} begins!`, 'contest');
    return;
  }
  afterRound(state, def, autoFinish(s, state.rng), info, ctx);
}

/** Whether the player has gone into the pending contest (pressed 進入比賽). */
export const isContestEntered = (s: Session | null | undefined) => s?.entered === true;

/** The player pressed 進入比賽: show the contest screen from now on. */
export function enterPendingContest(state: GameState) {
  if (!state.pendingContest) throw new Error('No contest in progress');
  state.pendingContest.entered = true;
}

/** One action in the pending interactive contest (see contestSession.act). Acting enters it. */
export function contestAction(state: GameState, action: Action) {
  if (!state.pendingContest) throw new Error('No contest in progress');
  state.pendingContest.entered = true;
  return act(state.pendingContest, action, state.rng);
}

/** 下一天: start the next day of a multi-day contest paused at a day break. */
export function nextContestDay(state: GameState) {
  if (!state.pendingContest) throw new Error('No contest in progress');
  return nextDay(state.pendingContest, state.rng);
}

/** Let auto-play finish the pending contest, including day breaks. */
export function autoPlayPendingContest(state: GameState) {
  if (!state.pendingContest) throw new Error('No contest in progress');
  state.pendingContest.entered = true;
  autoFinish(state.pendingContest, state.rng);
}

/**
 * Apply a finished interactive contest: awards, qualifications, hooks.
 * Messages are appended to the log entry of the week the contest happened.
 * Between rounds of a staged contest (dayGap > 0) this only stores the session
 * in state.roundContest for its next week.
 * @returns the contest result (runContest shape), or for a finished round of a
 *   staged contest { interim: true, contestId, week, round, rounds, roundScore,
 *   total, maxSoFar, rank, fieldSize, cutoff }
 */
export function finishPendingContest(state: GameState): FinalizedResult | InterimResult {
  const s = state.pendingContest;
  if (!s) throw new Error('No contest in progress');
  if (!s.finished && !s.awaitingRound) throw new Error('Contest is not finished');
  const def = sessionDef(state, s);
  const info = weekInfo(s.week!);
  const entry = state.log.find((w) => w.week === s.week);
  const messages = entry ? entry.messages : [];
  const say = sayInto(messages);
  const ctx: Ctx = { rng: state.rng, focus: s.focus ?? TOPIC_IDS[0], say, state };
  state.pendingContest = null;
  if (s.awaitingRound) {
    // Between rounds: commit the mock's lesson, but not the final standing.
    afterRound(state, def, s, info, ctx);
    if (entry?.stats) entry.stats = statsSnapshot(state.player);
    if (state.week >= TOTAL_WEEKS && !state.ending) endGame(state);
    return { interim: true, contestId: def.id, week: info.week, ...roundStanding(s, def) };
  }
  const r = finishSession(state, def, s, info, ctx, s.week, s.startWeek ?? null);
  clampPlayer(state.player);
  if (entry?.stats) entry.stats = statsSnapshot(state.player);
  if (state.week >= TOTAL_WEEKS && !state.ending) endGame(state);
  return r;
}

// Apply a finished session: selection bookkeeping, the result, and the 決選
// right after APIO for this year's 二階 members.
function finishSession(
  state: GameState,
  def: ContestDef,
  s: Session,
  info: WeekInfo,
  ctx: Ctx,
  week = state.week,
  startWeek: number | null = null,
) {
  const { r, prelim, stage2, apio } = finalizeWithSelection(state, s, def, info.year);
  if (prelim) commitPrelim(state, prelim);
  if (stage2) commitStage2(state, stage2);
  if (apio) commitApio(state.selection!, apio, state.rng);
  learnFromContest(state.player, s, ctx.say);
  applyContestResult(state, def, r, info, ctx, week, startWeek);
  if (apio) announceFinal(state, info, ctx, week);
  return r;
}

function applyContestResult(
  state: GameState,
  def: ContestDef,
  r: FinalizedResult,
  info: WeekInfo,
  ctx: Ctx,
  week: number,
  startWeek: number | null,
) {
  const p = state.player;
  r.week = week;
  r.year = info.year;
  state.lastContest = r;
  state.results.push({
    week: week,
    year: info.year,
    contestId: def.id,
    score: r.score,
    maxScore: r.maxScore,
    rank: r.rank,
    fieldSize: r.fieldSize,
    award: r.award && { tier: r.award.tier, zh: r.award.zh, en: r.award.en },
    qualified: r.qualified,
    gap: r.gap ?? null,
    review: r.review ? { topic: r.review.topic, zh: r.review.zh, en: r.review.en } : null,
    ...(r.selection ? { selection: r.selection } : {}),
    ...(r.apioTeamRank !== undefined ? { apioTeamRank: r.apioTeamRank } : {}),
    ...(r.pendingFinal ? { pendingFinal: true } : {}),
    ...contestDetail(r, def, startWeek), // history: problems, scores, verdicts per day/round
  });
  if (r.dayEvent) ctx.say(`📢 ${r.dayEvent.zh}`, `📢 ${r.dayEvent.en}`, 'muted');
  p.stress += 8;
  p.energy -= 10;
  if (def.missSchool && roundGap(def) === 0) {
    p.grades -= MISS_SCHOOL_GRADES;
    ctx.say('在選訓營待了兩週，學校的課落後了。', 'Two weeks at camp: you fell behind at school.', 'muted');
  }
  const sel = r.selection;
  if (sel?.stage === 'prelim') {
    ctx.say(
      `🏁 ${def.zh}：模擬競試 ${r.score} / ${r.maxScore} 分。複選成績 = 模擬競試 ${fmt1(sel.mockPct)} × 80% + 平時 ${fmt1(sel.daily)} × 20% = ${fmt1(sel.score)} 分，第 ${sel.rank} / ${sel.size} 名（前 ${sel.topK} 名進二階，錄取線 ${fmt1(sel.cutoff)} 分）。`,
      `🏁 ${def.en}: mocks ${r.score} / ${r.maxScore}. Stage-1 score = mocks ${fmt1(sel.mockPct)} × 80% + homework ${fmt1(sel.daily)} × 20% = ${fmt1(sel.score)}, rank ${sel.rank} / ${sel.size} (top ${sel.topK} go on; the line is ${fmt1(sel.cutoff)}).`,
      'contest',
    );
  } else if (sel?.stage === 'stage2') {
    const est = sel.estimate;
    ctx.say(
      `🏁 ${def.zh}：模擬競試 ${r.score} / ${r.maxScore} 分，第 ${r.rank} / ${r.fieldSize} 名。第二階段目前：模擬競試 ${fmt1(sel.mockPct)} × 75% + 平時 ${fmt1(sel.daily)} × 15%，APIO（10%）待公布。`,
      `🏁 ${def.en}: mocks ${r.score} / ${r.maxScore}, rank ${r.rank} / ${r.fieldSize}. Stage 2 so far: mocks ${fmt1(sel.mockPct)} × 75% + homework ${fmt1(sel.daily)} × 15%; APIO (10%) still to come.`,
      'contest',
    );
    ctx.say(
      `國手名單在 APIO 之後的決選公布。不算 APIO 的話，你暫列第 ${est.rank} / ${est.size} 名左右（國手線約 ${fmt1(est.cutoff)} 分，你約 ${fmt1(est.score)} 分）。`,
      `The team is picked in the final selection after APIO. Without APIO you would be about rank ${est.rank} / ${est.size} (team line about ${fmt1(est.cutoff)}, you about ${fmt1(est.score)}).`,
      'muted',
    );
  } else {
    ctx.say(
      `🏁 ${def.zh}：${r.score} / ${r.maxScore} 分，第 ${r.rank} / ${r.fieldSize} 名。`,
      `🏁 ${def.en}: ${r.score} / ${r.maxScore}, rank ${r.rank} / ${r.fieldSize}.`,
      'contest',
    );
  }
  if (r.apioTeamRank !== undefined) {
    const line = apioTeamLine(r.apioTeamRank);
    ctx.say(line.zh, line.en, 'contest');
  }
  if (r.award) {
    p.awards.push({ contestId: def.id, year: info.year, tier: r.award.tier, zh: r.award.zh, en: r.award.en });
    p.motivation += 10;
    ctx.say(`🏅 獲得 ${r.award.zh}！`, `🏅 You won: ${r.award.en}!`, 'good', 'award');
  }
  if (r.qualified) {
    addQual(p, r.qualified, info.year);
    p.motivation += 10;
    const next = CONTESTS[r.qualified];
    ctx.say(`🎉 晉級！取得「${next.zh}」資格。`, `🎉 Advanced! You qualified for ${next.en}.`, 'good', r.qualified === 'ioi' ? 'national_team' : 'qualify');
  }
  if (sel?.stage === 'prelim' && !r.qualified) {
    p.motivation -= 6;
    ctx.say(
      `差了一點⋯⋯複選錄取線是 ${fmt1(sel.cutoff)} 分，差 ${fmt1(sel.gap ?? 0)} 分晉級。`,
      `Not this time... the stage-1 line was ${fmt1(sel.cutoff)}: ${fmt1(sel.gap ?? 0)} short.`,
      'bad',
    );
  } else if (!r.award && !r.qualified && def.qualifies && !r.pendingFinal) {
    p.motivation -= 6;
    ctx.say(
      `差了一點⋯⋯晉級線是 ${r.cutoff} 分，差 ${r.gap} 分晉級。`,
      `Not this time... the cutoff was ${r.cutoff}: ${r.gap} point${r.gap === 1 ? '' : 's'} short.`,
      'bad',
    );
  }
  if (r.review) ctx.say(`🔍 檢討：${r.review.zh}`, `🔍 Review: ${r.review.en}`, 'muted');
  favourAfterContest(p, !!r.award, !!r.qualified);
  for (const hook of HOOKS.afterContest) hook(state, r, def, info, ctx);
}
