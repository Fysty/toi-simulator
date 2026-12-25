import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTESTS } from '../../src/data/contests.ts';
import { createRng, nextFloat } from '../../src/core/rng.ts';
import { newGame } from '../../src/core/game.ts';
import { migrateSave } from '../../src/core/save.ts';
import { autoFinish, startContest, startNextRound } from '../../src/core/contestSession.ts';
import { generateProblems, planPapers } from '../../src/core/contest/problems.ts';
import { primaryOf, topicGap } from '../../src/core/contest/paperTopics.ts';
import { paperPool } from '../../src/core/contest/paperPool.ts';
import { prelimPapers } from '../../src/core/contest/prelim.ts';
import { PRELIM_POOLS as slots } from '../../src/data/problems/toiPrelim/index.ts';
import { hash } from '../support/games.ts';
import type { Problem, TopicId, TopicMix } from '../../src/core/types.ts';

const prelim = CONTESTS.toiPrelim.topicRule!;
const ok = { excess: 0, missing: 0 };

test('only primary topics count, across both rounds of each camp', () => {
  assert.deepEqual(topicGap(['ds', 'ds', 'ds', 'graph', 'math'], prelim), ok);
  assert.deepEqual(topicGap(['ds', 'ds', 'ds', 'graph', 'graph'], prelim), { excess: 0, missing: 1 });
  assert.deepEqual(topicGap(['ds', 'ds', 'ds', 'ds', 'graph'], prelim), { excess: 1, missing: 1 });
  for (const id of ['toi1', 'toi2'] as const) {
    const rule = CONTESTS[id].topicRule!;
    const first: TopicId[] = ['ds', 'ds', 'ds', 'dp'];
    assert.deepEqual(topicGap([...first, 'dp', 'math', 'math', 'graph'], rule), ok);
    assert.equal(topicGap([...first, 'ds', 'math', 'math', 'graph'], rule).excess, 1);
  }
  assert.throws(() => primaryOf({ label: 'A', secondary: 'math' } as TopicMix), /primary topic for A/);
  assert.throws(() => primaryOf({ label: 'B', primary: 'unknown' as TopicId }), /primary topic for B/);
});

test('a new topic never rerolls a slot, name, difficulty or point split', () => {
  const counts = new Set();
  for (const def of [CONTESTS.nhspc, CONTESTS.toiPrelim, CONTESTS.toi1, CONTESTS.toi2]) {
    for (let seed = 0; seed < 100; seed++) {
      const rng = createRng(seed);
      const control = createRng(seed);
      const { days, fallback } = planPapers(def, rng, new Set())!;
      assert.equal(fallback, undefined);
      assert.equal(days.length, def.days);
      const all = days.flat();
      assert.deepEqual(topicGap(all.map(primaryOf), def.topicRule!), ok);
      assert.equal(new Set(all.map(p => p.name.zh)).size, all.length);
      if (def.id === 'nhspc') counts.add(all.length);
      const used = new Set<string>();
      for (const [day, paper] of days.entries()) {
        const base = generateProblems({ ...def, topicRule: undefined }, control, day, { used });
        const slots = (ps: Problem[]) => ps.map(p => [p.name, p.day, p.label, p.difficulty, p.subtasks]);
        assert.deepEqual(slots(paper), slots(base));
        assert.ok(paper.every(p => p.primary === p.topics![0].id && p.secondary === (p.topics![1] ?? p.topics![0]).id));
      }
      assert.deepEqual(rng, control);
    }
  }
  assert.deepEqual(counts, new Set([9, 10, 11]));
});

test('the old regional field keeps its papers and NPC scores before the player starts thinking', () => {
  for (const id of ['regional', 'ioicamp', 'apio', 'ioi'] as const) {
    const rng = createRng(977);
    assert.equal(planPapers(CONTESTS[id], rng, new Set()), undefined);
    assert.deepEqual(rng, createRng(977));
  }
  const g = newGame({ seed: 977 });
  const old = { ...CONTESTS.regional, field: { ...CONTESTS.regional.field, mean: 31 } };
  const s = startContest(old, g.player, g.rng);
  assert.equal(g.rng.state, 1456997293); // paper and NPC rolls
  assert.equal(hash(s.problemsByDay, (_, v) => typeof v === 'number' ? +v.toFixed(10) : v), '4f6a3c5fa123ca77');
  assert.equal(hash(s.npcTotals), '384afd8a8d745574'); // NPC nerves start at stress 45 (model.ts NERVES_FROM)
  autoFinish(s, g.rng);
  assert.ok(s.days[0].run.events.some(e => e.kind === 'think'));
  assert.equal(g.rng.state, 723338926); // includes discovery rolls from player auto-play
});

test('both camp papers are fixed before NPC play and survive the break between rounds', () => {
  for (const def of [CONTESTS.toi1, CONTESTS.toi2]) {
    const g = newGame({ seed: 344 });
    const rng = structuredClone(g.rng);
    const s = startContest(def, g.player, g.rng, { staged: true });
    const other = startContest({ ...def, duration: 1 }, g.player, rng, { staged: true });
    assert.deepEqual(s.problemsByDay, other.problemsByDay);
    assert.notDeepEqual(s.npcTotals, other.npcTotals);
    const before = structuredClone(s.problemsByDay);
    assert.deepEqual(s.run!.problems, before[0]);
    autoFinish(s, g.rng);
    assert.ok(s.awaitingRound);
    g.roundContest = s;
    const loaded = migrateSave(JSON.stringify(g));
    for (const state of [g, loaded]) {
      const session = startNextRound(state.roundContest!, state.player, state.rng);
      assert.deepEqual(session.run!.problems, before[1]);
      autoFinish(session, state.rng);
    }
    assert.deepEqual(loaded.rng, g.rng);
    assert.deepEqual(loaded.roundContest!.days, JSON.parse(JSON.stringify(s.days)));
    assert.deepEqual(loaded.roundContest!.npcTotals, s.npcTotals);
  }
});

test('an impossible pool reports the smallest shortfall and explicit rounds are preserved', () => {
  const def = CONTESTS.toi1;
  const { days, fallback } = planPapers(def, createRng(3), new Set(), [], ['dp'])!;
  assert.deepEqual(fallback, { excess: 5, missing: 3 });
  assert.equal(days.flat().length, 8);
  assert.ok(days.flat().every(p => p.primary === 'dp'));
  const fixed = structuredClone(days);
  const mixed = planPapers(def, createRng(3), new Set(), [fixed[0]]);
  assert.deepEqual(mixed!.days[0], days[0]);
  assert.deepEqual(mixed!.fallback, { excess: 1, missing: 0 });
  assert.ok(mixed!.days[1].every(p => p.primary !== 'dp'));
  const g = newGame({ seed: 3 });
  g.pendingContest = startContest(def, g.player, g.rng, { papers: fixed });
  assert.deepEqual(g.pendingContest.problemsByDay, days);
  assert.deepEqual(migrateSave(g).pendingContest!.problemsByDay, days);
});

test('all paper codes still replay, only eligible combinations can be freshly drawn', () => {
  const { combinations, draw, candidates, freshSeed } = prelimPapers;
  const rng = createRng(103);
  const seen = new Set();
  const eligible = candidates();
  assert.equal(combinations, 3125);
  assert.equal(eligible.length, 3053);
  assert.ok(draw(315).every(p => p.primary === 'ds'));
  assert.ok(!eligible.includes(315));
  // Exercise every bin of the uniform random draw, including the last.
  for (const [i, index] of eligible.entries()) {
    const seed = freshSeed(undefined, () => (i + 0.5) / eligible.length);
    assert.equal(seed! % combinations, index);
    draw(seed!).forEach(p => seen.add(p.id));
  }
  assert.equal(seen.size, 25);
  let fewest = Infinity;
  for (let i = 0; i < combinations; i++) {
    const previous = draw(i);
    assert.deepEqual(previous, slots.map((pool, k) => pool[Math.floor(i / 5 ** k) % 5]));
    assert.deepEqual(draw(i + 319 * combinations), previous);
    const available = candidates(previous);
    fewest = Math.min(fewest, available.length);
    const next = freshSeed(previous, () => nextFloat(rng));
    assert.ok(next! >= 0 && next! < 1_000_000);
    assert.ok(available.includes(next! % combinations));
    assert.ok(draw(next!).every(p => !previous.includes(p)));
    assert.deepEqual(topicGap(draw(next!).map(primaryOf), prelim), ok);
  }
  assert.equal(fewest, 967);
  const one = paperPool(slots.map(pool => [pool[0]]), prelim);
  assert.equal(one.freshSeed(one.draw(0), () => 0), null);
  assert.throws(() => paperPool([[{ id: 'bad' }]], prelim), /primary topic for bad/);
});
