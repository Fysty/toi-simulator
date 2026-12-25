// Contest data matches the user's first-hand notes (DESIGN.md §4):
// NHSPC 9–11 problems, TOI 初選 5 problems, and TOI 一階 / 二階 each two
// 4-problem mock exams a week apart, inside the real camp windows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.ts';
import { generateProblems } from '../../src/core/contest.ts';
import { weekInfo, TOTAL_WEEKS } from '../../src/core/calendar.ts';
import { newGame, advanceWeek } from '../../src/core/game.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';

test('NHSPC sets have 9–11 problems and both ends of the range occur', () => {
  const rng = createRng(2026);
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const n = generateProblems(CONTESTS.nhspc, rng).length;
    assert.ok(n >= 9 && n <= 11, `n=${n}`);
    seen.add(n);
  }
  assert.ok(seen.has(9) && seen.has(11), `seen ${[...seen]}`);
  assert.equal(CONTESTS.nhspc.duration, 300);
});

test('TOI 初選 has 5 problems in 3 hours', () => {
  assert.equal(generateProblems(CONTESTS.toiPrelim, createRng(1)).length, 5);
  assert.equal(CONTESTS.toiPrelim.duration, 180);
});

test('TOI camps: 2 rounds × 4 problems, a week apart', () => {
  for (const id of ['toi1', 'toi2']) {
    const def = CONTESTS[id];
    assert.equal(def.days, 2, id);
    assert.equal(def.dayGap, 1, id);
    assert.equal(def.problemsPerDay, 4, id);
    assert.equal(def.duration, 300, id);
    assert.equal(generateProblems(def, createRng(5)).length, 4, id);
  }
});

// Weeks of the year each contest occupies (every round).
const contestWeeks = () =>
  SCHEDULE.filter((e) => e.type === 'contest').map((e) => {
    const def = CONTESTS[e.id];
    const weeks = Array.from({ length: def.days ?? 1 }, (_, k) => e.week + k * (def.dayGap ?? 0));
    return { id: e.id, weeks: [...new Set(weeks)] };
  });

test('camp rounds fall in March (一階) and April (二階), clear of other contests', () => {
  const all = contestWeeks();
  const month = { toi1: 3, toi2: 4 };
  for (const id of ['toi1', 'toi2']) {
    const { weeks } = all.find((c) => c.id === id);
    assert.equal(weeks.length, 2, id);
    for (const w of weeks) {
      assert.equal(weekInfo(w).month, month[id], `${id} week ${w}`);
      for (const other of all) {
        if (other.id !== id) assert.ok(!other.weeks.includes(w), `${id} week ${w} collides with ${other.id}`);
      }
    }
  }
  const toi2End = Math.max(...all.find((c) => c.id === 'toi2').weeks);
  const apio = SCHEDULE.find((e) => e.id === 'apio').week;
  assert.ok(toi2End < apio, '二階 must end before APIO');
});

test('a full autoplayed game still completes', () => {
  const s = newGame({ seed: 4242, backgroundId: 'gifted_math' });
  let guard = 0;
  while (!s.ending && guard++ < TOTAL_WEEKS + 10) advanceWeek(s, autoPlan(s));
  assert.equal(s.week, TOTAL_WEEKS);
  assert.ok(s.ending.id);
});
