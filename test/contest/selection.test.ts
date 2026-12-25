// TOI 國手遴選 (see src/core/selection.ts): the 一階 cohort carries on to 二階
// and APIO; 複選 = mocks 80% + 平時 20% (top 12), 第二階段 = mocks 75% +
// 平時 15% + APIO 10% (80 / 20 without APIO), 決選 = 複選 40% + 第二階段 60%
// (top 4 = 國手), decided after APIO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advanceWeek, finishPendingContest, autoPlayPendingContest, upcomingEvents, pendingResult } from '../../src/core/game.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { hasQual } from '../../src/core/player.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import {
  WEIGHTS,
  APIO_MEDAL_PLACES,
  apioStanding,
  prelimScore,
  stage2Score,
  finalScore,
  rankSelection,
  weightedGap,
  cohortField,
  grown,
  playerDaily,
  planPractice,
} from '../../src/core/selection.ts';
import { selectionLines } from '../../src/core/history.ts';
import type { FinalSummary, FinalizedResult, GameState, Session, TopicId } from '../../src/core/types.ts';

const TOI1 = SCHEDULE.find((e) => e.id === 'toi1')!.week;
const TOI2 = SCHEDULE.find((e) => e.id === 'toi2')!.week;
const APIO = SCHEDULE.find((e) => e.id === 'apio')!.week;
const near = (a: number, b: number, eps = 0.051) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

// A game in year 0 just before 一階, with the 一階 qualification and a given skill level.
function campGame(seed: number, level = 75) {
  const s = newGame({ seed, backgroundId: 'ordinary' });
  s.week = TOI1;
  s.player.qualifications.push('toi1@0');
  for (const k of Object.keys(s.player.skills) as TopicId[]) s.player.skills[k] = level;
  s.player.speed = level;
  s.player.debug = level;
  return s;
}

const playTo = (s: GameState, week: number, { roundTrip = false, hook }: { roundTrip?: boolean; hook?: (s: GameState) => void } = {}) => {
  while (s.week < week) {
    advanceWeek(s, autoPlan(s));
    hook?.(s);
    if (roundTrip) s = JSON.parse(JSON.stringify(s));
  }
  return s;
};

// A seed whose player makes 二階 at the given level.
function advancingSeed(level = 75) {
  for (let seed = 1; seed < 60; seed++) {
    const s = playTo(campGame(seed, level), TOI1 + 2);
    if (hasQual(s.player, 'toi2', 0)) return seed;
  }
  throw new Error('no advancing seed');
}

test('weights: 複選 80/20, 第二階段 75/15/10 (80/20 without APIO), 決選 40/60', () => {
  assert.deepEqual(WEIGHTS.prelim, { mocks: 0.8, daily: 0.2 });
  assert.deepEqual(WEIGHTS.stage2, { mocks: 0.75, daily: 0.15, apio: 0.1 });
  assert.deepEqual(WEIGHTS.stage2NoApio, { mocks: 0.8, daily: 0.2 });
  assert.deepEqual(WEIGHTS.final, { prelim: 0.4, stage2: 0.6 });
  assert.equal(prelimScore(50, 80), 56);
  assert.equal(stage2Score(40, 60, 70), 46);
  assert.equal(stage2Score(40, 60, null), 44);
  assert.equal(finalScore(56, 46), 50);
});

test('tie-breaks: more 100-point problems, then steadier mocks', () => {
  const ranked = rankSelection([
    { id: 'you', score: 60, perfect: 1, mocks: [200, 200] },
    { id: 1, score: 60, perfect: 2, mocks: [100, 300] },
    { id: 2, score: 60, perfect: 1, mocks: [150, 250] },
    { id: 3, score: 61, perfect: 0, mocks: [0, 400] },
  ]);
  assert.deepEqual(ranked.map((r) => r.id), [3, 1, 'you', 2]);
  assert.deepEqual(ranked.map((r) => r.rank), [1, 2, 3, 4]);
  assert.equal(weightedGap(55, 56.84, false), 1.8);
  assert.equal(weightedGap(56.84, 56.84, false), 0.1, 'lost on a tie-break: at least 0.1');
  assert.equal(weightedGap(60, 56, true), 0);
});

test('平時成績: parts add up, practice in the plan counts', () => {
  const p = { motivation: 80, stress: 70, energy: 20 };
  const d = playerDaily(p, 55, 50, 1, 0.5);
  const sum = Object.values(d.parts).reduce((a, b) => a + b, 0);
  near(d.score, sum, 0.11);
  assert.ok(d.parts.practice > 0 && d.parts.skill > 0 && d.parts.motivation > 0 && d.parts.condition < 0);
  assert.equal(planPractice(['judge', 'rest', 'virtual', 'games']), 0.5);
  assert.ok(playerDaily(p, 55, 50, 0, 0.5).score < d.score);
});

test('一階: 複選 = 80/20 on a 30-camper cohort, top 12 go on; 二階 plays exactly those NPCs', () => {
  const seed = advancingSeed();
  let toi2Session: Session | null = null;
  const s = campGame(seed);
  playTo(s, TOI1 + 2);
  const sel = s.selection;
  assert.equal(sel!.year, 0);
  assert.equal(sel!.npcs.length, CONTESTS.toi1.field.size);
  const r1 = s.results.find((r) => r.contestId === 'toi1');
  assert.equal(r1!.fieldSize, CONTESTS.toi1.field.size + 1);
  const x = r1!.selection;
  assert.equal(x!.stage, 'prelim');
  // Displayed percentages and scores are rounded independently to tenths.
  near(sel!.player.prelim!, 0.8 * sel!.player.mock1! + 0.2 * sel!.player.daily1!, 0.006);
  near(x!.score, sel!.player.prelim!, 0.051);
  near(x!.mockPct, (100 * (x!.mocks[0] + x!.mocks[1])) / x!.mockMax);
  // Every camper's 複選 and the 12th place cutoff.
  const all = [sel!.player, ...sel!.npcs].map((c) => c.prelim).sort((a, b) => b! - a!);
  near(x!.cutoff, all[11]!);
  for (const n of sel!.npcs) near(n.prelim!, 0.8 * n.mock1! + 0.2 * n.daily1!, 0.011);
  assert.equal(r1!.rank, sel!.player.rank1);
  assert.equal(!!r1!.qualified, r1!.rank <= 12);
  assert.equal(sel!.advanced!.length, 12);
  const top = [{ id: 'you', rank: sel!.player.rank1 }, ...sel!.npcs.map((n) => ({ id: n.id, rank: n.rank1 }))]
    .sort((a, b) => a.rank! - b.rank!)
    .slice(0, 12)
    .map((c) => c.id);
  assert.deepEqual(sel!.advanced, top);
  assert.ok(sel!.advanced.includes('you'));
  assert.equal(r1!.gap, 0);
  assert.ok(selectionLines(x, 'zh')[0].includes('× 80%'));

  // 二階: the same NPC entities (after the month's growth), nobody else.
  const field = cohortField(s, CONTESTS.toi2, 0);
  const ids = sel!.advanced.filter((id) => id !== 'you');
  assert.deepEqual(field!.cohort.ids, ids);
  assert.deepEqual(field!.npcs, ids.map((id) => grown(sel!.npcs[id].e, CONTESTS.toi2.cohortGrowth)));
  playTo(s, TOI2 + 1, { hook: (st) => (toi2Session = st.roundContest ?? toi2Session) });
  assert.deepEqual(toi2Session!.cohort!.ids, ids);
  assert.equal(toi2Session!.npcByDay![0].length, 11);
});

test('二階 does not decide the team; the 決選 after APIO does (75/15/10, then 40/60)', () => {
  const seed = advancingSeed(85);
  const s = campGame(seed, 85);
  playTo(s, TOI2 + 2);
  const r2 = s.results.find((r) => r.contestId === 'toi2');
  assert.equal(r2!.qualified, null);
  assert.equal(r2!.pendingFinal, true);
  assert.equal(r2!.selection!.stage, 'stage2');
  assert.equal(r2!.fieldSize, 12);
  assert.equal(hasQual(s.player, 'ioi', 0), false, 'no IOI flag before APIO');
  assert.equal(s.selection!.phase, 'final');
  assert.ok(upcomingEvents(s, 10).some((u) => u.ev.id === 'toi_final'), '決選 in the calendar while pending');
  playTo(s, APIO);
  assert.equal(hasQual(s.player, 'ioi', 0), false);
  playTo(s, APIO + 1);
  const f = s.results.find((r) => r.contestId === 'toiFinal');
  assert.ok(f, '決選 recorded');
  assert.equal(f.week, APIO);
  const final = f.selection as FinalSummary;
  assert.equal(final.apio, true);
  assert.equal(s.selection!.phase, 'done');
  assert.equal(f.fieldSize, 12);
  for (const row of final.rows) {
    near(row.stage2, 0.75 * row.mockPct + 0.15 * row.daily + 0.1 * row.apioPct!, 0.11);
    near(row.final, 0.4 * row.prelim + 0.6 * row.stage2, 0.11);
  }
  const finals = final.rows.map((r) => r.final);
  assert.deepEqual(finals, [...finals].sort((a, b) => b - a));
  near(final.cutoff, finals[3]);
  assert.equal(hasQual(s.player, 'ioi', 0), f.rank <= 4);
  assert.equal(!!f.qualified, f.rank <= 4);
  // The cohort sat APIO.
  for (const id of s.selection!.advanced!) {
    const rec = id === 'you' ? s.selection!.player : s.selection!.npcs[id];
    assert.equal(typeof rec.apio, 'number');
  }
  assert.ok(!upcomingEvents(s, 10).some((u) => u.ev.id === 'toi_final'));
});

test('no APIO result: the 決選 still happens, with 第二階段 = 80/20', () => {
  const seed = advancingSeed();
  const s = campGame(seed);
  playTo(s, TOI2 + 2);
  // Skip APIO: without the 二階 qualification the player can't enter it.
  s.player.qualifications = s.player.qualifications.filter((q) => q !== 'toi2@0');
  playTo(s, APIO + 1);
  assert.ok(!s.results.some((r) => r.contestId === 'apio'));
  const f = s.results.find((r) => r.contestId === 'toiFinal');
  assert.ok(f);
  const final = f.selection as FinalSummary;
  assert.equal(final.apio, false);
  for (const row of final.rows) {
    assert.equal(row.apioPct, null);
    near(row.stage2, 0.8 * row.mockPct + 0.2 * row.daily, 0.11);
  }
  assert.equal(hasQual(s.player, 'ioi', 0), f.rank <= 4);
});

test('APIO medal eligibility includes ties for sixth and excludes the next score', () => {
  assert.equal(APIO_MEDAL_PLACES, 6);
  const teammates = [240, 215, 205, 203, 200, 190, 190, 141, 120, 97, 91];
  assert.deepEqual(apioStanding(190, teammates), { rank: 6, eligible: true });
  assert.deepEqual(apioStanding(189, teammates), { rank: 8, eligible: false });
});

test('APIO outside the team cut keeps the raw score for selection but gets no medal', () => {
  const s = playTo(campGame(advancingSeed()), APIO);
  advanceWeek(s, autoPlan(s), { interactiveContests: true });
  autoPlayPendingContest(s);
  const exam = s.pendingContest!;
  // A clear international first with a low score, behind the camp cohort.
  exam.npcTotals.fill(0);
  exam.days[0].run.score = 30;
  const before = structuredClone(s.selection);
  const rng = { ...s.rng };
  const preview = pendingResult(s);
  assert.equal(preview.rank, 1);
  assert.ok(preview.apioTeamRank! > APIO_MEDAL_PLACES);
  assert.equal(preview.award, null);
  assert.deepEqual(pendingResult(s), preview);
  assert.deepEqual(s.selection, before);
  assert.deepEqual(s.rng, rng);
  const result = finishPendingContest(s) as FinalizedResult;
  assert.equal(result.apioTeamRank, preview.apioTeamRank);
  assert.equal(result.award, null);
  assert.ok(!s.player.awards.some(a => a.contestId === 'apio'));
  assert.equal(s.selection!.player.apio, 30);
  const final = s.results.find(r => r.contestId === 'toiFinal')!.selection as FinalSummary;
  assert.equal(final.rows.find(r => r.you)!.apioPct, 10);
});

test('save / load mid-cohort and replays: identical, deterministic', () => {
  const seed = advancingSeed();
  const a = playTo(campGame(seed), APIO + 2);
  const b = playTo(campGame(seed), APIO + 2, { roundTrip: true });
  const c = playTo(campGame(seed), APIO + 2);
  assert.deepEqual(b.selection, a.selection);
  assert.deepEqual(b.results, a.results);
  assert.deepEqual(b.player, a.player);
  assert.deepEqual(c.results, a.results);
  assert.deepEqual(c.rng, a.rng);
});

test('interactive camps: the result screen preview matches the applied result', () => {
  const seed = advancingSeed();
  const s = campGame(seed);
  let checked = 0;
  while (s.week < APIO + 1) {
    advanceWeek(s, autoPlan(s), { interactiveContests: true });
    while (s.pendingContest) {
      autoPlayPendingContest(s);
      const finished = s.pendingContest.finished;
      const rngBefore = { ...s.rng };
      const copy = JSON.parse(JSON.stringify(s));
      const r = finishPendingContest(s) as FinalizedResult;
      if (finished && ['toi1', 'toi2', 'apio'].includes(r.contestId)) {
        const preview = pendingResult(copy);
        assert.deepEqual(copy.rng, rngBefore, 'preview draws no randomness');
        assert.deepEqual(preview.selection, r.selection);
        assert.deepEqual(preview.award, r.award);
        assert.equal(preview.apioTeamRank, r.apioTeamRank);
        checked++;
      }
    }
  }
  assert.equal(checked, 3);
  assert.ok(s.results.some((r) => r.contestId === 'toiFinal'));
});

test('old saves: a camp without a cohort falls back to the independent field', () => {
  const s = campGame(3);
  playTo(s, TOI1 + 1);
  // Simulate a save from before cohorts: the running camp has no cohort.
  delete s.roundContest!.cohort;
  delete s.roundContest!.npcPerfect;
  s.selection = null;
  playTo(s, APIO + 2);
  const r1 = s.results.find((r) => r.contestId === 'toi1');
  assert.equal(r1!.selection, undefined);
  assert.ok(!s.results.some((r) => r.contestId === 'toiFinal'));
  const r2 = s.results.find((r) => r.contestId === 'toi2');
  if (r2) {
    assert.equal(r2.fieldSize, CONTESTS.toi2.field.size + 1);
    assert.equal(!!r2.qualified, hasQual(s.player, 'ioi', 0));
  }
});

test('history: the text export lists the 複選, 第二階段 and 決選 lines', async () => {
  const { exportText, contestLine } = await import('../../src/core/history.ts');
  const seed = advancingSeed();
  const s = playTo(campGame(seed), APIO + 1);
  const zh = exportText(s, 'zh');
  assert.ok(zh.includes('複選成績 = 模擬競試'));
  assert.ok(zh.includes('第二階段（目前）'));
  assert.ok(zh.includes('📋 TOI 決選'));
  assert.ok(zh.includes('決選成績 = 複選'));
  const en = exportText(s, 'en');
  assert.ok(en.includes('Stage-1 score = mocks') && en.includes('TOI Final Selection'));
  const f = s.results.find((r) => r.contestId === 'toiFinal');
  const line = contestLine(f!, 'zh');
  assert.ok(f!.qualified ? line.includes('晉級') : /差 \d+\.\d 分入選國手/.test(line), line);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(s)));
});
