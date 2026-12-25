import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startPaper } from '../../demo/toi-prelim/paper.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { actRun, startContest, problemView, stressOptions, stressChoices } from '../../src/core/contestSession.ts';
import { prelimPapers } from '../../src/core/contest/prelim.ts';
import { advanceWeek, autoPlayPendingContest, finishPendingContest, migrateSave, newGame } from '../../src/core/game.ts';
import { createRng } from '../../src/core/rng.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { PRELIM_POOLS } from '../../src/data/problems/toiPrelim/index.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import type { Problem, ReadProblem } from '../../src/core/types.ts';

// Problems from the bank keep the id of their card.
const idOf = (p: Problem) => (p as Problem & { id: string }).id;

test('career prelims draw reproducible, independent copies of the same papers as the demo', () => {
  const legal = new Set(prelimPapers.candidates().map(code => prelimPapers.draw(code).map(p => idOf(p)).join()));
  const seen = new Set();
  const rolls = new Set();
  const def = CONTESTS.toiPrelim;
  for (let seed = 0; seed < 64; seed++) {
    const { player, rng } = newGame({ seed });
    const replay = structuredClone(rng);
    const session = startContest(def, player, rng, { npcs: [] });
    const paper = session.run!.problems;
    assert.deepEqual(paper, startContest(def, player, replay, { npcs: [] }).run!.problems);
    assert.deepEqual(rng, replay);
    assert.equal(session.maxScore, 500);
    const key = paper.map(p => idOf(p)).join();
    assert.ok(legal.has(key));
    rolls.add(key);
    for (const [slot, p] of paper.entries()) {
      const original = PRELIM_POOLS[slot].find(card => card.id === idOf(p));
      assert.deepEqual(p, original);
      assert.notEqual(p.subtasks[0].checks, original!.subtasks[0].checks);
      seen.add(idOf(p));
    }
  }
  assert.equal(seen.size, 25);
  assert.ok(rolls.size > 1);
});

test('explicit codes take priority, including papers excluded from fresh draws', () => {
  for (const code of [315, 1565, 379085, 750547]) {
    const session = startPaper(code).pendingContest;
    assert.deepEqual(session!.problemsByDay[0], prelimPapers.draw(code));
    const alternate = startPaper(code, 15).pendingContest;
    assert.deepEqual(alternate!.problemsByDay, session!.problemsByDay);
    assert.deepEqual(alternate!.npcTotals, session!.npcTotals);
  }
  const s = startPaper(379085).pendingContest;
  assert.equal(idOf(s!.run!.problems[0]), 'stamps');
  actRun(s!.run!, { type: 'read', problem: 0 }, createRng(5));
  const combined = stressOptions(s!.run!, 0, [0, 1]).at(-1);
  assert.deepEqual(combined!.checks!.map(b => b.id), ['small-ids', 'sparse']);
  assert.equal(combined!.limit, 24);
  assert.equal(combined!.minutes, 14);
});

test('every bank subtask has times, legal references, display limits and working combined checks', () => {
  let sets = 0;
  const ids = new Set();
  const rng = createRng(42);
  for (let position = 0; position < 5; position++) {
    const paper = PRELIM_POOLS.map(pool => structuredClone(pool[position]));
    const s = startContest(CONTESTS.toiPrelim, newGame({ seed: 55 }).player, rng, { papers: [paper], npcs: [] });
    const run = s.run;
    run!.dayEvent = null;
    for (const [i, p] of paper.entries()) {
      assert.equal(p.label, 'ABCDE'[i]);
      assert.ok(!ids.has(p.id), p.id);
      ids.add(p.id);
      assert.equal(p.primary, p.topics![0].id);
      assert.ok(p.name.en && p.name.zh && p.limits!.zh && p.limits!.en && p.readMinutes! > 0);
      assert.equal(p.subtasks.reduce((sum, sub) => sum + sub.points, 0), 100);
      assert.equal(p.subtasks.length, 4);
      assert.equal((problemView(s, i) as Partial<ReadProblem>).limits, undefined);
      const before = run!.t;
      assert.ok(actRun(run!, { type: 'read', problem: i }, rng));
      assert.equal(run!.t - before, p.readMinutes);
      const view = problemView(s, i);
      assert.deepEqual((view as ReadProblem).limits, p.limits);
      assert.doesNotMatch(JSON.stringify(view), /"checks"|"input"|"expected"|"statement"|"sample"|"complexity"/);
      for (const [j, sub] of p.subtasks.entries()) {
        const label = p.id + ' S' + (j + 1);
        assert.ok(sub.writeMinutes > 0 && sub.rule.zh && sub.rule.en, label);
        assert.deepEqual(view!.subtasks![j].rule, sub.rule);
        assert.ok(sub.covers.every(k => k >= 0 && k < j), label);
        assert.ok(sub.dependencies.every(link => link.from >= 0 && link.from < j), label);
        assert.ok(sub.checks.length, label);
        for (const b of sub.checks) {
          assert.ok(b.id && b.rows.length && b.generator > 0 && b.execute > 0, label);
          assert.ok(b.sources.every(k => Number.isInteger(k) && k >= 0 && k < p.subtasks.length && k !== j), label);
        }
      }
      for (let mask = 1; mask < 2 ** p.subtasks.length; mask++) {
        sets++;
        const set = p.subtasks.flatMap((_, j) => mask & (1 << j) ? [j] : []);
        const trial = structuredClone(run);
        const st = trial!.progress[i];
        st.draft = { set, version: 1, verdict: { kind: 'ac' } };
        const targets = set.filter(j => !set.some(k => p.subtasks[k].covers.includes(j)));
        const batches = targets.flatMap(j => p.subtasks[j].checks);
        const distinct = new Map(batches.map(b => [JSON.stringify(b), b]));
        const count = [...distinct.values()].reduce((n, b) => n + b.rows.length, 0);
        const [quick, full] = stressChoices(trial!, i);
        assert.equal(full.coverage!.checked, targets.length);
        // Seed 2 yields a sound reference and checker.
        assert.ok(actRun(trial!, { type: 'test', problem: i, scope: 'quick' }, createRng(2)));
        assert.ok(st.draft.report!.count <= 3);
        assert.ok(actRun(trial!, { type: 'test', problem: i, scope: 'thorough' }, createRng(2)));
        assert.equal(st.draft.report!.count, count, p.id);
        assert.equal(st.draft.report!.mismatch, false);
        assert.equal(trial!.t - run!.t, quick.minutes + full.minutes);
      }
    }
  }
  assert.equal(sets, 375);
});

test('a prelim in progress from before the bank keeps its generated paper and scores', () => {
  const g = newGame({ seed: 123 });
  const def = { ...CONTESTS.toiPrelim, problemBank: undefined };
  g.pendingContest = startContest(def, g.player, g.rng);
  const restored = migrateSave(JSON.stringify(g));
  assert.deepEqual(restored.pendingContest!.problemsByDay, g.pendingContest.problemsByDay);
  assert.deepEqual(restored.pendingContest!.npcTotals, g.pendingContest.npcTotals);
  autoPlayPendingContest(g);
  autoPlayPendingContest(restored);
  assert.deepEqual(restored.pendingContest!.days, g.pendingContest.days);
  assert.deepEqual(restored.rng, g.rng);
});

test('the scheduled prelim keeps its paper on reload and agrees with a headless week', () => {
  const g = newGame({ seed: 78 });
  g.week = SCHEDULE.find(e => e.id === 'toiPrelim')!.week;
  g.player.apcs = { conceptLevel: 3, implLevel: 3, implScore: 240 };
  const headless = structuredClone(g);
  advanceWeek(g, autoPlan(g), { interactiveContests: true });
  advanceWeek(headless, autoPlan(headless));
  const s = g.pendingContest;
  assert.equal(s!.contestId, 'toiPrelim');
  assert.equal(s!.npcTotals.length, 200);
  assert.ok(s!.run!.problems.every((p, i) => PRELIM_POOLS[i].some(card => card.id === idOf(p))));
  const restored = migrateSave(g);
  assert.deepEqual(restored.pendingContest!.problemsByDay, s!.problemsByDay);
  assert.deepEqual(restored.pendingContest!.npcTotals, s!.npcTotals);
  autoPlayPendingContest(restored);
  finishPendingContest(restored);
  assert.deepEqual(restored.results, headless.results);
  assert.deepEqual(restored.rng, headless.rng);
  assert.doesNotMatch(JSON.stringify(restored.results), /"checks"|"input"|"expected"/);
});
