// Staged contests: rounds held dayGap weeks apart (TOI 一階 / 二階 一模 + 二模).
// Uses its own inline contest defs, injected into CONTESTS / SCHEDULE per test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.ts';
import { createPlayer } from '../src/core/player.ts';
import { startContest, autoFinish, finalizeContest, runContest, startNextRound, act } from '../src/core/contestSession.ts';
import {
  newGame,
  advanceWeek,
  upcomingEvents,
  contestAction,
  autoPlayPendingContest,
  finishPendingContest,
} from '../src/core/game.ts';
import { TOTAL_WEEKS } from '../src/core/calendar.ts';
import { autoPlan } from '../src/core/autoplay.ts';
import { CONTESTS } from '../src/data/contests.ts';
import { SCHEDULE } from '../src/data/schedule.ts';
import { HOOKS } from '../src/data/hooks.ts';

const ID = 'zzStaged';
const WEEK = 5;
const baseDef = (extra = {}) => ({
  id: ID,
  zh: '測試選訓營',
  en: 'Test Camp',
  entry: 'open',
  missSchool: true,
  days: 2,
  dayGap: 1,
  problemsPerDay: 4,
  duration: 240,
  difficulty: [10, 40],
  subtasks: [2, 4],
  field: { size: 20, mean: 15, sd: 8 },
  awards: [],
  qualifies: { id: ID, topK: 6 },
  ...extra,
});

/** Run fn with a test contest def (and schedule entries) installed. */
function withContest(def, weeks, fn) {
  const entries = weeks.map((week) => ({ week, type: 'contest', id: ID }));
  const calls = [];
  const hook = (state, r, d, info) => d.id === ID && calls.push({ week: state.week, score: r.score, r });
  CONTESTS[ID] = def;
  SCHEDULE.push(...entries);
  HOOKS.afterContest.push(hook);
  try {
    return fn(calls);
  } finally {
    delete CONTESTS[ID];
    for (const e of entries) SCHEDULE.splice(SCHEDULE.indexOf(e), 1);
    HOOKS.afterContest.splice(HOOKS.afterContest.indexOf(hook), 1);
  }
}

const playTo = (s, week, opts) => {
  while (s.week < week) advanceWeek(s, autoPlan(s), opts);
};
const ours = (s) => s.results.filter((r) => r.contestId === ID);
const weekMsgs = (s, w) => s.log.find((x) => x.week === w).messages;

test('dayGap 1: rounds fire in consecutive weeks; result and hooks only after the last round', () => {
  withContest(baseDef(), [WEEK], (calls) => {
    const s = newGame({ seed: 31, backgroundId: 'ordinary' });
    playTo(s, WEEK + 1);
    assert.ok(s.roundContest, 'session kept between rounds');
    assert.equal(s.roundContest.day, 0);
    assert.equal(s.roundContest.nextWeek, WEEK + 1);
    assert.equal(ours(s).length, 0);
    assert.equal(calls.length, 0);
    assert.ok(weekMsgs(s, WEEK).some((m) => m.zh.includes('第 1 場')));
    const round1 = s.roundContest.days[0].run.score;

    advanceWeek(s, autoPlan(s));
    assert.equal(s.roundContest, null);
    assert.equal(ours(s).length, 1);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].week, WEEK + 1);
    const r = calls[0].r;
    assert.equal(r.week, WEEK + 1);
    assert.equal(r.days.length, 2);
    assert.equal(r.days[0].run.score, round1);
    assert.equal(r.score, r.days[0].run.score + r.days[1].run.score, 'total = sum of rounds');
    assert.equal(r.maxScore, 800);
    assert.ok(weekMsgs(s, WEEK + 1).some((m) => m.tone === 'contest' && m.zh.startsWith('🏁')));
    // The missSchool cost is spread over the camp weeks.
    for (const w of [WEEK, WEEK + 1]) assert.ok(weekMsgs(s, w).some((m) => m.zh.includes('學校的課落後')));

    playTo(s, WEEK + 6);
    assert.equal(ours(s).length, 1, 'nothing fires again');
  });
});

test('a JSON round-trip between rounds replays the same game', () => {
  withContest(baseDef(), [WEEK], () => {
    const play = (roundTrip) => {
      let s = newGame({ seed: 32, backgroundId: 'early_coder' });
      playTo(s, WEEK + 1);
      assert.ok(s.roundContest);
      if (roundTrip) s = JSON.parse(JSON.stringify(s));
      playTo(s, WEEK + 4);
      return s;
    };
    const a = play(false);
    const b = play(true);
    assert.equal(ours(a).length, 1);
    assert.deepEqual(a.results, b.results);
    assert.deepEqual(a.player, b.player);
    assert.deepEqual(a.rng, b.rng);
  });
});

test('interactive: one pending screen per round, with an interim standing in between', () => {
  withContest(baseDef(), [WEEK], (calls) => {
    let s = newGame({ seed: 33, backgroundId: 'ordinary' });
    const opts = { interactiveContests: true };
    const screens = [];
    while (s.week < WEEK + 4) {
      advanceWeek(s, autoPlan(s), opts);
      if (!s.pendingContest) continue;
      const pc = s.pendingContest;
      screens.push({ week: pc.week, day: pc.day });
      assert.equal(pc.entered, false, 'each round waits for 進入比賽');
      assert.throws(() => advanceWeek(s, autoPlan(s), opts), /pending contest/);
      contestAction(s, { type: 'read' });
      s = JSON.parse(JSON.stringify(s)); // save / load mid-round
      autoPlayPendingContest(s);
      const r = finishPendingContest(s);
      assert.equal(s.pendingContest, null);
      if (pc.day === 0) {
        assert.equal(r.interim, true);
        assert.equal(r.round, 1);
        assert.equal(r.total, r.roundScore);
        assert.ok(r.rank >= 1 && r.rank <= r.fieldSize);
        assert.equal(calls.length, 0);
        assert.ok(s.roundContest);
        assert.ok(weekMsgs(s, WEEK).some((m) => m.tone === 'contest' && m.zh.includes('累計')));
        // Calendar: round 2 is next week.
        const up = upcomingEvents(s, 3).filter((u) => u.ev.id === ID);
        assert.equal(up.length, 1);
        assert.equal(up[0].inWeeks, 0);
        assert.match(up[0].name.zh, /二模/);
        assert.match(up[0].name.en, /Round 2/);
        s = JSON.parse(JSON.stringify(s)); // save / load between rounds
      } else {
        assert.ok(!r.interim);
        assert.equal(r.days.length, 2);
        assert.equal(r.score, r.days[0].run.score + r.days[1].run.score);
        assert.equal(calls.length, 1);
      }
    }
    assert.deepEqual(screens, [
      { week: WEEK, day: 0 },
      { week: WEEK + 1, day: 1 },
    ]);
    assert.equal(ours(s).length, 1);
  });
});

test('the calendar lists both rounds as 一模 / 二模', () => {
  withContest(baseDef(), [WEEK], () => {
    const s = newGame({ seed: 34 });
    const up = upcomingEvents(s, 10).filter((u) => u.ev.id === ID);
    assert.deepEqual(up.map((u) => u.inWeeks), [WEEK, WEEK + 1]);
    assert.match(up[0].name.zh, /一模/);
    assert.match(up[1].name.zh, /二模/);
    assert.match(up[0].name.en, /Round 1/);
  });
});

test('a schedule entry in a later round week does not double-fire', () => {
  withContest(baseDef(), [WEEK, WEEK + 1], (calls) => {
    const s = newGame({ seed: 35, backgroundId: 'ordinary' });
    assert.equal(upcomingEvents(s, 10).filter((u) => u.ev.id === ID).length, 2);
    playTo(s, WEEK + 4);
    assert.equal(ours(s).length, 1);
    assert.equal(calls.length, 1);
    assert.equal(s.results.find((r) => r.contestId === ID).week, WEEK + 1);
  });
});

test('eligibility is checked at round 1 only', () => {
  withContest(baseDef({ entry: 'zzPass' }), [WEEK], (calls) => {
    const s = newGame({ seed: 36, backgroundId: 'ordinary' });
    s.player.qualifications.push('zzPass@0');
    playTo(s, WEEK + 1);
    assert.ok(s.roundContest);
    s.player.qualifications = s.player.qualifications.filter((q) => q !== 'zzPass@0');
    advanceWeek(s, autoPlan(s));
    assert.equal(calls.length, 1);
  });
});

test('a game that ends between rounds does not crash', () => {
  for (const interactive of [false, true]) {
    withContest(baseDef(), [51], () => {
      const s = newGame({ seed: 37, backgroundId: 'ordinary' });
      while (!s.ending) {
        advanceWeek(s, autoPlan(s), { interactiveContests: interactive });
        if (s.pendingContest) {
          autoPlayPendingContest(s);
          finishPendingContest(s);
        }
      }
      assert.equal(s.week, TOTAL_WEEKS);
      assert.equal(s.roundContest, null);
      assert.equal(s.pendingContest, null);
      // Years 1 and 2 finish across the new school year; the last one is abandoned.
      assert.equal(ours(s).length, 2);
    });
  }
});

test('dayGap 0 (or missing) behaves exactly like before', () => {
  const noGap = baseDef();
  delete noGap.dayGap;
  const play = (def) =>
    withContest(def, [WEEK], (calls) => {
      const s = newGame({ seed: 38, backgroundId: 'early_coder' });
      playTo(s, WEEK + 1);
      assert.equal(s.roundContest, null);
      assert.equal(ours(s).length, 1, 'result in the scheduled week');
      assert.equal(calls.length, 1);
      playTo(s, WEEK + 3);
      return { results: s.results, player: s.player, rng: s.rng };
    });
  assert.deepEqual(play(baseDef({ dayGap: 0 })), play(noGap));

  // Session level: without `staged`, rounds play back to back as before.
  const p = createPlayer({ rng: createRng(1) });
  const a = runContest(baseDef(), p, createRng(5));
  const b = runContest(noGap, p, createRng(5));
  assert.deepEqual(a, b);
});

test('a staged session pauses between rounds and resumes with startNextRound', () => {
  const def = baseDef();
  const p = createPlayer({ rng: createRng(2) });
  const rng = createRng(9);
  const s = autoFinish(startContest(def, p, rng, { staged: true, week: 1 }), rng);
  assert.equal(s.awaitingRound, true);
  assert.equal(s.finished, false);
  assert.equal(s.run, null);
  assert.equal(act(s, { type: 'end' }, rng), false);
  assert.throws(() => finalizeContest(s, def));
  startNextRound(s, p, rng, { week: 2 });
  assert.equal(s.day, 1);
  assert.equal(s.week, 2);
  autoFinish(s, rng);
  assert.equal(s.finished, true);
  const r = finalizeContest(s, def);
  assert.equal(r.score, r.days[0].run.score + r.days[1].run.score);
});
