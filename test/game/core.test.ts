import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, nextFloat } from '../../src/core/rng.ts';
import { createPlayer } from '../../src/core/player.ts';
import { learnGain } from '../../src/core/learning.ts';
import { generateProblems, simulateRun, makeNpc } from '../../src/core/contest.ts';
import { weekInfo, TOTAL_WEEKS } from '../../src/core/calendar.ts';
import { newGame, advanceWeek } from '../../src/core/game.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { CONTESTS } from '../../src/data/contests.ts';

test('rng is deterministic per seed', () => {
  const a = createRng(42);
  const b = createRng(42);
  for (let i = 0; i < 100; i++) assert.equal(nextFloat(a), nextFloat(b));
});

test('learning has diminishing returns', () => {
  const p = createPlayer({ rng: createRng(1) });
  p.skills.math = 10;
  const low = learnGain(p, 'math', 4);
  p.skills.math = 70;
  assert.ok(learnGain(p, 'math', 4) < low / 2);
});

test('learning far past prerequisites is slow', () => {
  const p = createPlayer({ rng: createRng(1) });
  p.skills.ds = 5;
  p.skills.graph = 30;
  const blocked = learnGain(p, 'graph', 4);
  p.skills.ds = 50;
  assert.ok(learnGain(p, 'graph', 4) > blocked * 2);
});

test('calendar starts in August of grade 10 and ends in grade 12', () => {
  const first = weekInfo(0);
  assert.equal(first.month, 8);
  assert.equal(first.grade, 10);
  assert.ok(first.vacation);
  assert.equal(weekInfo(22).month, 1);
  assert.equal(weekInfo(TOTAL_WEEKS - 1).grade, 12);
});

test('problem subtasks always sum to 100 points', () => {
  const rng = createRng(7);
  for (const def of Object.values(CONTESTS)) {
    for (const pr of generateProblems(def, rng)) {
      assert.equal(pr.subtasks.reduce((s, x) => s + x.points, 0), 100);
      assert.ok(pr.subtasks.every((x) => x.points > 0));
    }
  }
});

test('stronger contestants score higher on average', () => {
  const rng = createRng(3);
  const def = CONTESTS.nhspc;
  let weak = 0;
  let strong = 0;
  for (let i = 0; i < 50; i++) {
    const problems = generateProblems(def, rng);
    weak += simulateRun(makeNpc(rng, { mean: 30, sd: 0 }), problems, def.duration, rng).score;
    strong += simulateRun(makeNpc(rng, { mean: 60, sd: 0 }), problems, def.duration, rng).score;
  }
  assert.ok(strong > weak * 1.5, `strong=${strong} weak=${weak}`);
});

test('a full game is deterministic, ends, and survives JSON save/load', () => {
  const play = (roundTrip: boolean) => {
    let s = newGame({ seed: 123, backgroundId: 'early_coder' });
    while (!s.ending) {
      advanceWeek(s, autoPlan(s));
      if (roundTrip && s.week % 10 === 0) s = JSON.parse(JSON.stringify(s));
    }
    return s;
  };
  const a = play(false);
  const b = play(true);
  assert.equal(a.week, TOTAL_WEEKS);
  assert.ok(a.ending!.id);
  assert.deepEqual(a.player, b.player);
  assert.deepEqual(a.results, b.results);
});
