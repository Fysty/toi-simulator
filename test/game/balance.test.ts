import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.ts';
import { createPlayer, rollTalent, TALENT_MIN, TALENT_MAX } from '../../src/core/player.ts';
import { newGame } from '../../src/core/game.ts';
import { autoPlan, PERSONAS } from '../../src/core/autoplay.ts';
import { TOTAL_WEEKS } from '../../src/core/calendar.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';
import { STRATEGIES } from '../../scripts/strategies.ts';
import { headless } from '../support/games.ts';

function strategyPlan(name: string, game: ReturnType<typeof newGame>) {
  const strategy = STRATEGIES.find(([id]) => id === name);
  assert.ok(strategy, name);
  const planWeek = strategy[1]();
  return planWeek(structuredClone(game)).plan;
}

test('talent is log-normal: clamped, median near 1, prodigies rare', () => {
  const rng = createRng(2024);
  const xs = Array.from({ length: 4000 }, () => rollTalent(rng)).sort((a, b) => a - b);
  assert.ok(xs[0] >= TALENT_MIN && xs.at(-1)! <= TALENT_MAX);
  const median = xs[xs.length >> 1];
  assert.ok(median > 0.92 && median < 1.02, `median=${median}`);
  const above = (t: number) => xs.filter((x) => x > t).length / xs.length;
  assert.ok(above(1.3) > 0.03 && above(1.3) < 0.15, `>1.3: ${above(1.3)}`);
  assert.ok(above(1.5) < 0.03, `>1.5: ${above(1.5)}`);
  assert.ok(xs.filter((x) => x < 0.8).length / xs.length > 0.1, 'a real low tail exists');
});

test('createPlayer keeps talent in range for every background', () => {
  for (const backgroundId of ['ordinary', 'early_coder', 'gifted_math', 'cram_kid'] as const) {
    for (let seed = 0; seed < 50; seed++) {
      const p = createPlayer({ backgroundId, rng: createRng(seed) });
      assert.ok(p.talent >= TALENT_MIN && p.talent <= TALENT_MAX);
    }
  }
});

test('every persona plays a full game with valid plans', () => {
  for (const persona of PERSONAS) {
    const s = headless(persona, 'ordinary', 7);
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
    reckless += headless('reckless', 'ordinary', seed).player.burnouts;
    balanced += headless('balanced', 'ordinary', seed).player.burnouts;
  }
  assert.ok(reckless >= 4, `reckless burnouts=${reckless}`);
  assert.ok(reckless > balanced, `reckless=${reckless} balanced=${balanced}`);
});

test('book strategies substitute only practice slots on weak topics', () => {
  const s = newGame({ seed: 3 });
  s.player.flags.trainingClass = true;
  const plan = (name: string) => strategyPlan(name, s);
  for (const [base, all, once] of [['all-round', 'book30', 'bookOnce'], ['clubMix', 'bookClub', 'bookOnceClub']]) {
    const regular = plan(base);
    const replace = regular.map(id => id === 'judge' || id === 'training' ? 'book' : id);
    assert.ok(replace.filter(id => id === 'book').length >= 2);
    assert.deepEqual(plan(all), replace);
    assert.deepEqual(plan(once), regular.with(replace.indexOf('book'), 'book'));
  }
  assert.deepEqual(plan('bookEarlyClub'), plan('bookOnceClub'));
  for (const k of TOPIC_IDS) s.player.skills[k] = 15;
  assert.deepEqual(plan('bookEarlyClub'), plan('clubMix'));
  assert.ok(plan('bookOnceClub').includes('book'));
  for (const k of TOPIC_IDS) s.player.skills[k] = 30;
  assert.deepEqual(plan('book30'), plan('all-round'));
  assert.deepEqual(plan('bookClub'), plan('clubMix'));
});

test('school comparisons distinguish cram school, finals and the science project', () => {
  const s = newGame({ seed: 3, backgroundId: 'science_class' });
  s.week = 4;
  s.player.grades = 40;
  s.player.flags.projectIdle = 5;
  const duties = (name: string) => strategyPlan(name, s)
    .filter(id => id === 'study' || id === 'cram' || id === 'project');
  assert.deepEqual(duties('all-round'), ['project', 'study']);
  assert.deepEqual(duties('all-round cram'), ['project', 'cram']);
  assert.deepEqual(duties('all-round ignore school'), ['project']);
  assert.deepEqual(duties('all-round skip all'), []);
  assert.deepEqual(duties('bookEarlyClub cram'), ['project', 'cram']);
  assert.deepEqual(duties('bookEarlyClub ignore school'), ['project']);
  assert.deepEqual(duties('bookEarlyClub skip all'), []);
  assert.deepEqual(duties('all-round finals'), ['project']);
  s.week = SCHEDULE.find(ev => ev.type === 'exam' && ev.final)!.week;
  assert.deepEqual(duties('all-round finals'), ['project', 'cram', 'cram', 'cram']);
});
