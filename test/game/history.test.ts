// Playthrough history: weekly plan / focus / stats, contest detail linked to
// its week, stat deltas, term grouping, text / JSON export, save size, old saves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advanceWeek, autoPlayPendingContest, finishPendingContest, enterPendingContest } from '../../src/core/game.ts';
import { makeAutoPlanner } from '../../src/core/autoplay.ts';
import { weekInfo, TOTAL_WEEKS } from '../../src/core/calendar.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';
import { ACTIVITIES } from '../../src/core/activities.ts';
import {
  statsSnapshot,
  statDelta,
  formatDelta,
  historyByTerm,
  statSeries,
  termOf,
  exportText,
  exportJson,
  contestTextLines,
  contestLine,
  compactEvent,
} from '../../src/core/history.ts';
import { contestDef } from '../../src/core/region.ts';
import type { BackgroundId, GameState, Player, Skills } from '../../src/core/types.ts';

const play = (persona: string, seed: number, bg: BackgroundId = 'early_coder', opts: { interactiveContests?: boolean } = {}) => {
  const plan = makeAutoPlanner(persona);
  const s = newGame({ seed, backgroundId: bg });
  while (!s.ending) {
    advanceWeek(s, plan(s), opts);
    if (s.pendingContest) {
      enterPendingContest(s);
      autoPlayPendingContest(s);
      finishPendingContest(s);
    }
  }
  return s;
};

const games = new Map<string, GameState>();
const game = (persona = 'grinder', seed = 11, interactive = false) => {
  const k = `${persona}|${seed}|${interactive}`;
  if (!games.has(k)) games.set(k, play(persona, seed, 'early_coder', { interactiveContests: interactive }));
  return games.get(k)!;
};

test('every week records the plan, focus and a stats snapshot', () => {
  const s = game();
  assert.equal(s.log.length, TOTAL_WEEKS);
  assert.ok(s.startStats && typeof s.startStats.stress === 'number');
  for (const e of s.log) {
    // 6 slots in vacation weeks and in school weeks with 公假 granted (the week's 'leave' line, tone good).
    const leave = e.messages.some((m) => m.art === 'leave' && m.tone === 'good');
    assert.ok(Array.isArray(e.plan) && e.plan.length === (weekInfo(e.week).vacation || leave ? 6 : 4), `plan of week ${e.week}`);
    for (const id of e.plan) assert.ok(ACTIVITIES[id], id);
    assert.ok(TOPIC_IDS.includes(e.focus!));
    for (const id of TOPIC_IDS) assert.equal(typeof e.stats!.skills[id], 'number');
    for (const k of ['energy', 'stress', 'motivation', 'grades', 'speed', 'debug'] as const) assert.ok(Number.isFinite(e.stats![k]), k);
  }
  // The last snapshot matches the player (rounded).
  const last = s.log.at(-1)!.stats;
  assert.equal(last!.stress, Math.round(s.player.stress));
  assert.equal(last!.skills.dp, Math.round(s.player.skills.dp * 10) / 10);
});

test('burned-out weeks record rest as the plan actually played', () => {
  const s = newGame({ seed: 3, backgroundId: 'ordinary' });
  s.player.flags.burnout = 1;
  advanceWeek(s, { plan: ['judge', 'judge', 'judge', 'judge', 'judge', 'judge'], focus: 'dp' });
  assert.ok(s.log[0].plan!.every((id) => id === 'rest'));
  assert.equal(s.log[0].focus, 'dp');
});

test('contest detail is kept with its result and linked to its week', () => {
  for (const interactive of [false, true]) {
    const s = game('grinder', 11, interactive);
    assert.ok(s.results.length >= 5);
    for (const r of s.results) {
      const entry = s.log.find((e) => e.week === r.week);
      assert.ok(entry, `log entry for ${r.contestId} @ ${r.week}`);
      if (r.contestId === 'toiFinal') continue; // the 決選: a ranking, no problems
      const def = CONTESTS[r.contestId];
      assert.equal(r.days!.length, def.days ?? 1);
      let total = 0;
      for (const d of r.days!) {
        assert.equal(d.perProblem.length, d.problems.length);
        assert.equal(d.perProblem.reduce((a, b) => a + b, 0), d.score);
        total += d.score;
        for (const pr of d.problems) {
          assert.ok(pr.label && pr.name.zh && pr.name.en && pr.topics.length && Number.isInteger(pr.difficulty));
          assert.ok(pr.subtasks.every(Number.isFinite));
        }
        for (const e of d.events) {
          assert.ok(typeof e.kind === 'string' && Number.isFinite(e.t));
          assert.equal(e.solved, undefined, 'bulky fields dropped');
        }
      }
      assert.equal(total, r.score);
      if (r.weeks) {
        assert.equal(r.weeks.length, r.days!.length);
        assert.equal(r.weeks.at(-1), r.week);
      }
    }
    // The grouped history shows each contest in its week.
    const shown = historyByTerm(s).flatMap((t) => t.weeks.flatMap((w) => w.contests.map((r) => [r, w.entry.week] as const)));
    assert.equal(shown.length, s.results.length);
    for (const [r, w] of shown) assert.equal(r.week, w);
  }
});

test('interactive and headless play record the same history', () => {
  const a = game('balanced', 21, false);
  const b = game('balanced', 21, true);
  // The two runs drift apart over time (an interactive contest's skill gains
  // land after the week's activities, a headless one's before, so upsolving
  // can pick a different weakest topic), so compare how history is recorded:
  // the first contest exactly, every result's fields, and the weeks before it.
  assert.deepEqual(a.results[0], b.results[0]);
  // Same contests in the same weeks (scores may differ once the runs drift).
  assert.deepEqual(a.results.map((r) => [r.week, r.contestId]), b.results.map((r) => [r.week, r.contestId]));
  const keys = (rs: object[]) => rs.map((r) => Object.keys(r).sort().join(','));
  assert.deepEqual(new Set(keys(a.results)), new Set(keys(b.results)));
  const first = a.results[0].week;
  const before = (s: GameState) => s.log.filter((e) => e.week < first).map((e) => [e.plan, e.focus, e.stats]);
  assert.deepEqual(before(a), before(b));
});

test('stat deltas', () => {
  const a = statsSnapshot({
    skills: Object.fromEntries(TOPIC_IDS.map((id) => [id, 10])) as Skills,
    speed: 10, debug: 10, impl: 10, energy: 80, stress: 30, motivation: 60, grades: 70, rating: null, apcs: null, gsat: null,
  } as Player);
  const b = structuredClone(a);
  b.skills.dp = 12;
  b.skills.graph = 10.3; // below the threshold
  b.stress = 25;
  b.rating = 1450;
  const d = statDelta(a, b);
  assert.deepEqual(d, [{ key: 'skills.dp', d: 2 }, { key: 'stress', d: -5 }, { key: 'rating', from: null, to: 1450 }]);
  assert.equal(formatDelta(d, 'zh'), 'DP +2 · 壓力 −5 · Rating 1450');
  assert.equal(formatDelta(d, 'en'), 'DP +2 · Stress −5 · Rating 1450');
  assert.deepEqual(statDelta(null, b), []);
  // In a game: each week's delta is its stats minus the previous week's.
  const s = game();
  const terms = historyByTerm(s);
  const flat = terms.flatMap((t) => t.weeks);
  assert.equal(flat.length, s.log.length);
  assert.deepEqual(flat[0].deltas, statDelta(s.startStats, s.log[0].stats));
  assert.deepEqual(flat[40].deltas, statDelta(s.log[39].stats, s.log[40].stats));
  assert.equal(terms.length, 6);
  assert.equal(terms[0].term.label.zh, '高一上學期');
  assert.equal(terms[5].term.label.zh, '高三下學期');
  assert.equal(termOf(25).half, 0);
  assert.equal(termOf(26).half, 1);
  const series = statSeries(s);
  assert.equal(series.avgSkill.length, s.log.length);
  assert.ok(series.avgSkill.every(Number.isFinite));
});

test('text export lists every week and every contest', () => {
  const s = game();
  for (const lang of ['zh', 'en'] as const) {
    const text = exportText(s, lang);
    for (const e of s.log) assert.ok(text.includes(`[${e.label[lang]}]`), e.label[lang]);
    for (const r of s.results) {
      assert.ok(text.includes(contestTextLines(r, lang, s)[0]), r.contestId);
      // The 區賽 is named with the home region, as the journal names it.
      if (r.contestId === 'regional') assert.ok(contestLine(r, lang, s).startsWith(contestDef(s, 'regional')[lang]));
      if (r.contestId !== 'toiFinal') assert.ok(text.includes(CONTESTS[r.contestId][lang]));
    }
    assert.doesNotMatch(text, /undefined|NaN|\[object Object\]/);
  }
  const j = JSON.parse(exportJson(s));
  assert.equal(j.log.length, s.log.length);
  assert.equal(j.results.length, s.results.length);
});

test('a full game saves well under 500 KB', () => {
  for (const [persona, seed] of [['grinder', 11], ['grinder', 1], ['balanced', 21]] as const) {
    const s = persona === 'grinder' && seed === 11 ? game() : game(persona, seed);
    const kb = JSON.stringify(s).length / 1024;
    assert.ok(kb < 500, `${persona} ${seed}: ${kb.toFixed(0)} KB`);
    assert.ok(kb < 250, `${persona} ${seed}: ${kb.toFixed(0)} KB (budget)`);
  }
});

test('old saves (messages only, short results) still format', () => {
  const old = {
    version: 1,
    seed: 5,
    week: 3,
    player: { name: '小明', backgroundId: 'ordinary' },
    log: [
      { week: 0, label: weekInfo(0).label, messages: [{ zh: '開學了', en: 'School starts', tone: 'info' }] },
      { week: 1, label: weekInfo(1).label, messages: [] },
      { week: 2, label: weekInfo(2).label, messages: [{ zh: '🏁 比賽', en: '🏁 Contest', tone: 'contest' }] },
    ],
    results: [{ week: 2, year: 0, contestId: 'nhspc', score: 120, maxScore: 600, rank: 30, fieldSize: 80, award: null, qualified: null, gap: 5, review: null }],
  } as unknown as GameState;
  const terms = historyByTerm(old);
  assert.equal(terms.length, 1);
  assert.ok(terms[0].weeks.every((w) => w.deltas.length === 0));
  assert.equal(terms[0].weeks[2].contests.length, 1);
  for (const lang of ['zh', 'en'] as const) {
    const text = exportText(old, lang);
    assert.doesNotMatch(text, /undefined|NaN|\[object Object\]/);
    for (const e of old.log) assert.ok(text.includes(e.label[lang]));
    assert.ok(text.includes(CONTESTS.nhspc[lang]));
  }
  assert.ok(statSeries(old).avgSkill.every((x) => x === null));
  assert.ok(JSON.parse(exportJson(old)).log.length === 3);
});

test('compactEvent keeps what formatEvent needs', () => {
  const e = compactEvent({ t: 12.34, kind: 'ac', problem: 1, subtask: 2, subtasks: [2], solved: [0, 1, 2], points: 40, retry: true });
  assert.deepEqual(e, { kind: 'ac', t: 12, problem: 1, subtasks: [0, 1, 2], points: 40, retry: true });
  const ev = compactEvent({ t: 0, kind: 'event', id: 'x', zh: '停電', en: 'Blackout' });
  assert.deepEqual(ev, { kind: 'event', t: 0, zh: '停電', en: 'Blackout' });
});
