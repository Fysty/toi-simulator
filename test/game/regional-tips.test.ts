import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTerm, clubPlan } from '../../demo/school/paper.ts';
import { advanceWeek, migrateSave, newGame } from '../../src/core/game.ts';
import { WEEKS_PER_YEAR } from '../../src/core/calendar.ts';
import { regionalMix } from '../../src/core/region.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { REGIONS } from '../../src/data/regions.ts';
import { REGIONAL } from '../../src/data/problems/highSchool/regional.ts';
import { STYLES } from '../../src/data/problems/highSchool/styles.ts';
import type { ActivityId, GameState, Message } from '../../src/core/types.ts';

const exam = SCHEDULE.find(e => e.id === 'regional')!.week;
const advice = (m: Message) => m.art === 'regional_tip' || m.art === 'regional_practice';
const play = (s: GameState, plan: ActivityId[]) => advanceWeek(s, { plan, focus: 'math' }, { interactiveContests: true });

test('the club preview gives bilingual tips about the styles that appear on the saved paper', () => {
  for (const region of REGIONS) {
    let g = startTerm(region.id, 11);
    const { main, secondary } = regionalMix(g);
    const [first] = play(g, clubPlan).filter(advice);
    assert.equal(first.art, 'regional_tip');
    for (const lang of ['zh', 'en'] as const) {
      assert.ok(first[lang].includes(region[lang]));
      assert.ok(first[lang].includes(STYLES[main].advice[lang]));
    }
    g = migrateSave(JSON.stringify(g));
    const [second] = play(g, clubPlan).filter(advice);
    assert.equal(second.art, 'regional_practice');
    for (const lang of ['zh', 'en'] as const) assert.ok(second[lang].includes(STYLES[secondary].practice[lang]));
    while (g.week <= exam) assert.ok(!play(g, clubPlan).some(advice));
    const titles = g.pendingContest!.run!.problems.map(p => p.name.zh);
    for (const style of [main, secondary]) {
      const chosen = REGIONAL[style].flat().filter(c => titles.includes(c.name.zh));
      assert.ok(chosen.some(STYLES[style].matches));
      assert.ok(titles.every(t => !first.zh.includes(t) && !second.zh.includes(t)));
    }
  }
});

test('club and training help only when attended, with one chance per school week', () => {
  const messages = (seed: number, plan: ActivityId[], options: { week?: number; training?: boolean; burnout?: number; energy?: number } = {}) => {
    const s = newGame({ seed });
    s.week = options.week ?? 4;
    s.player.flags.trainingClass = options.training ?? true;
    s.player.flags.burnout = options.burnout ?? 0;
    s.player.energy = options.energy ?? 100;
    return play(s, plan).filter(advice);
  };
  // These seeds put the same weekly roll in each of the three bands.
  assert.equal(messages(22, ['book']).length, 1);
  assert.equal(messages(10, ['book']).length, 0);
  assert.equal(messages(10, ['training']).length, 1);
  assert.equal(messages(10, ['training'], { training: false }).length, 0);
  assert.equal(messages(7, ['training']).length, 0);
  assert.equal(messages(7, ['training', 'club']).length, 1);
  assert.equal(messages(7, ['club'], { energy: 0 }).length, 0);
  assert.equal(messages(7, ['club'], { burnout: 1 }).length, 0);
  assert.equal(messages(7, ['club'], { week: 0 }).length, 0);
  assert.equal(messages(7, ['club'], { week: exam }).length, 0);
  assert.equal(messages(7, ['club'], { week: exam + 1 }).length, 0);
  assert.equal(messages(7, ['rest', 'rest', 'rest', 'rest', 'club']).length, 0);
  assert.equal(messages(1, ['club', 'club', 'club', 'club']).length, 0);
});

test('practice changes each year, never consumes another draw or gives a stat bonus', () => {
  const g = startTerm('east', 11);
  const firstRoll = { ...g.rng };
  const control = structuredClone(g);
  control.player.flags.regionalTip = true;
  control.player.flags.regionalPracticeYear = 0;
  assert.ok(play(g, clubPlan).some(advice));
  assert.ok(!play(control, clubPlan).some(advice));
  assert.deepEqual(g.rng, control.rng);
  play(g, clubPlan);
  play(control, clubPlan);
  assert.deepEqual(g.rng, control.rng);
  assert.deepEqual(g.player, control.player);
  for (const year of [1, 2]) {
    g.week = year * WEEKS_PER_YEAR + 4;
    const { secondary } = regionalMix(g);
    g.rng = { ...firstRoll };
    const [tip] = play(g, clubPlan).filter(advice);
    assert.equal(tip.art, 'regional_practice');
    assert.ok(tip.zh.includes(STYLES[secondary].practice.zh));
    assert.equal(g.player.flags.regionalPracticeYear, year);
  }
});
