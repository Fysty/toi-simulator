import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { createPlayer, rollTalent, TALENT_MIN, TALENT_MAX } from '../src/core/player.js';
import { newGame, advanceWeek } from '../src/core/game.js';
import { autoPlan, makeAutoPlanner, PERSONAS } from '../src/core/autoplay.js';
import { TOTAL_WEEKS } from '../src/core/calendar.js';

test('talent is log-normal: clamped, median near 1, prodigies rare', () => {
  const rng = createRng(2024);
  const xs = Array.from({ length: 4000 }, () => rollTalent(rng)).sort((a, b) => a - b);
  assert.ok(xs[0] >= TALENT_MIN && xs.at(-1) <= TALENT_MAX);
  const median = xs[xs.length >> 1];
  assert.ok(median > 0.92 && median < 1.02, `median=${median}`);
  const above = (t) => xs.filter((x) => x > t).length / xs.length;
  assert.ok(above(1.3) > 0.03 && above(1.3) < 0.15, `>1.3: ${above(1.3)}`);
  assert.ok(above(1.5) < 0.03, `>1.5: ${above(1.5)}`);
  assert.ok(xs.filter((x) => x < 0.8).length / xs.length > 0.1, 'a real low tail exists');
});

test('createPlayer keeps talent in range for every background', () => {
  for (const backgroundId of ['ordinary', 'early_coder', 'gifted_math', 'cram_kid']) {
    for (let seed = 0; seed < 50; seed++) {
      const p = createPlayer({ backgroundId, rng: createRng(seed) });
      assert.ok(p.talent >= TALENT_MIN && p.talent <= TALENT_MAX);
    }
  }
});

const play = (persona, seed, backgroundId = 'ordinary') => {
  const plan = makeAutoPlanner(persona);
  const s = newGame({ seed, backgroundId });
  while (!s.ending) advanceWeek(s, plan(s));
  return s;
};

test('every persona plays a full game with valid plans', () => {
  for (const persona of PERSONAS) {
    const s = play(persona, 7);
    assert.equal(s.week, TOTAL_WEEKS, persona);
    assert.ok(s.ending?.id, persona);
  }
  // Default and named grinder are the same player.
  const s = newGame({ seed: 5 });
  assert.deepEqual(autoPlan(s), autoPlan(s, 'grinder'));
  assert.deepEqual(autoPlan(s, 'grades-first'), autoPlan(s, 'gradesFirst'));
  assert.throws(() => autoPlan(s, 'nope'));
});

test('reckless burns out more than balanced', () => {
  let reckless = 0;
  let balanced = 0;
  for (let seed = 1; seed <= 4; seed++) {
    reckless += play('reckless', seed).player.burnouts;
    balanced += play('balanced', seed).player.burnouts;
  }
  assert.ok(reckless >= 4, `reckless burnouts=${reckless}`);
  assert.ok(reckless > balanced, `reckless=${reckless} balanced=${balanced}`);
});
