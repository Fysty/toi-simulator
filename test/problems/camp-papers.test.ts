import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextMock, nextSeed, papers, startCamp } from '../../demo/toi-camp/paper.ts';
import { advanceWeek, newGame } from '../../src/core/game.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { autoFinish, coverClosure, problemView, stressOptions } from '../../src/core/contestSession.ts';
import { campProblem } from '../../src/core/contest/campProblem.ts';
import { drawCamp } from '../../src/core/contest/camp.ts';
import { topicGap } from '../../src/core/contest/paperTopics.ts';
import { createRng } from '../../src/core/rng.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { isScored } from '../../src/data/problems/toiCamp/cards.ts';
import { FIRST } from '../../src/data/problems/toiCamp/first.ts';
import { SECOND } from '../../src/data/problems/toiCamp/second.ts';
import type { Problem, ResultEntry } from '../../src/core/types.ts';

const cards = [...FIRST, ...SECOND].flat();
const byName = new Map(cards.map(c => [c.name.zh, c]));
const names = (pair: Problem[][]) => pair.flat().map(p => p.name.zh);
const sorted = (ps: Problem[]) => ps.every((p, i) => !i || ps[i - 1].difficulty < p.difficulty);

test('64 bilingual camp problems have closed coverage, distinct constraints and legal checks', () => {
  assert.deepEqual([FIRST.flat().length, SECOND.flat().length], [32, 32]);
  assert.equal(byName.size, 64);
  assert.equal(new Set(cards.map(c => c.name.en)).size, 64);
  for (const c of cards) {
    const p = campProblem(c, 0, 0);
    const groups = p.subtasks;
    assert.ok(p.limits!.zh && p.limits!.en && p.name.zh && p.name.en);
    assert.ok(groups.length >= 4 && groups.length <= 7);
    assert.equal(groups.reduce((a, g) => a + g.points, 0), 100, p.name.zh);
    for (const lang of ['zh', 'en'] as const) assert.equal(new Set(groups.map(g => g.rule![lang])).size, groups.length);
    assert.deepEqual(groups.at(-1)!.covers, groups.slice(1).map((_, i) => i));
    for (const [j, g] of groups.entries()) {
      assert.ok(g.points > 0 && g.writeMinutes! > 0 && g.checks!.length);
      for (const i of g.covers) {
        assert.ok(i < j && groups[i].req < g.req && groups[i].writeMinutes! < g.writeMinutes!, p.name.zh);
      }
      assert.deepEqual(coverClosure(p, g.covers), g.covers);
      assert.ok(g.dependencies!.every(link => g.covers.includes(link.from)));
      const rows = g.checks!.flatMap(b => b.rows);
      assert.ok(rows.some(r => r.logic && r.logic !== r.expected), p.name.zh);
      if (g.shape === 'all') assert.ok(rows.some(r => r.boundary && r.boundary !== r.expected), p.name.zh);
      for (const b of g.checks!) {
        assert.ok(b.rows.length && !b.sources.includes(j));
        if (p.testKind === 'checker') assert.deepEqual(b.sources, []);
        for (const k of b.sources) assert.ok(groups[k].checks!.some(s => s.id === b.id));
      }
    }
  }
});

test('draw both mocks together, prefer fresh titles, reserve an easy first A and allow inversions', () => {
  for (const id of ['toi1', 'toi2'] as const) {
    const def = CONTESTS[id];
    const seen = new Set();
    const ordered = [0, 0];
    const min = id === 'toi1' ? 2 : 3;
    for (let seed = 0; seed < 200; seed++) {
      const rng = createRng(seed);
      const past = [];
      for (let year = 0; year < 3; year++) {
        const pair = drawCamp(id, def.topicRule!, rng, past);
        const selected = names(pair).map(title => byName.get(title)!);
        assert.equal(new Set(selected.map(c => c.family)).size, 8);
        assert.deepEqual(topicGap(pair.flat().map(p => p.primary!), def.topicRule!), { missing: 0, excess: 0 });
        assert.ok([min, min + 1].includes(selected.filter(isScored).length));
        for (const [d, ps] of pair.entries()) {
          assert.equal(ps.map(p => p.label).join(''), 'ABCD');
          assert.ok(ps.every(p => p.day === d && p.difficulty >= def.difficulty[0] && p.difficulty <= def.difficulty[1]));
          if (d === 0 && id === 'toi1') {
            assert.ok(ps[0].difficulty <= 51);
            assert.equal(ps[0].difficulty, Math.min(...ps.map(p => p.difficulty)));
          }
          if (sorted(ps)) ordered[d]++;
        }
        past.push(...names(pair));
        selected.forEach(c => seen.add(c));
      }
      assert.equal(new Set(past).size, 24);
    }
    assert.equal(seen.size, 32);
    for (const count of ordered) {
      if (id === 'toi1') assert.ok(count > 150 && count < 520);
      else assert.ok(count > 0 && count < 75);
    }
    const exhausted = drawCamp(id, def.topicRule!, createRng(9), [...byName.keys()]);
    assert.equal(new Set(names(exhausted)).size, 8);
  }
});

test('a real camp uses history when dealing a fresh pair', () => {
  const week = SCHEDULE.find(e => e.id === 'toi1')!.week;
  function enter(previous?: Problem[][]) {
    const g = newGame({ seed: 12 });
    g.week = week;
    g.player.qualifications.push('toi1@0');
    if (previous) g.results.push({ contestId: 'toi1', days: previous.map(problems => ({ problems })) } as unknown as ResultEntry);
    advanceWeek(g, autoPlan(g), { interactiveContests: true });
    return g.pendingContest!.problemsByDay;
  }
  const first = enter();
  const second = enter(first);
  assert.ok(names(first).every(title => FIRST.flat().includes(byName.get(title)!)));
  assert.equal(new Set([...names(first), ...names(second)]).size, 16);
});

test('a path cannot serve as a general graph oracle; a small unrestricted solution can', () => {
  const s = startCamp('toi1', 4, 64).pendingContest;
  const i = s!.run!.problems.findIndex(p => p.name.zh === '鐵路重建');
  assert.equal(problemView(s!, i)!.subtasks, null);
  const st = s!.run!.progress[i];
  st.read = true;
  assert.deepEqual(problemView(s!, i)!.subtasks!.map(t => t.covers), [[], [], [1], [0], [0, 1, 2, 3]]);
  st.implemented![1] = true;
  const full = () => stressOptions(s!.run!, i, [4]).at(-1);
  assert.deepEqual(full()!.checks!.map(b => b.source), [1, null, null]);
  assert.ok(full()!.reference > 0);
  st.implemented![0] = true;
  assert.equal(full()!.source, 0);
  assert.equal(full()!.reference, 0);
});

test('communication tiers are cumulative and checker objectives have independent special cases', () => {
  const p = campProblem(byName.get('深海通訊')!, 0, 0);
  const scores = p.subtasks.map((_, i) => coverClosure(p, [i]).reduce((n, k) => n + p.subtasks[k].points, 0));
  assert.deepEqual(scores, [5, 30, 60, 100]);
  assert.deepEqual(p.subtasks.slice(1).map(g => g.rule!.en), ['Communication ≤ 32N bits', 'Communication ≤ 12N bits', 'Communication ≤ 4N bits']);
  const feasible = campProblem(byName.get('迎新分隊')!, 0, 0);
  assert.deepEqual(feasible.subtasks[1].covers, []);
  assert.ok(feasible.subtasks.at(-1)!.dependencies!.some(link => link.from === 1));
});

test('preview jumps use the same papers, real cohort and previous score; a fresh code replaces all eight', () => {
  for (const stage of ['toi1', 'toi2'] as const) {
    const g = startCamp(stage, 19, 64);
    const s = g.pendingContest;
    assert.equal(s!.cohort!.ids.length, stage === 'toi1' ? 29 : 11);
    autoFinish(s!, g.rng);
    nextMock(g);
    const jumped = startCamp(stage, 19, 64, true);
    assert.deepEqual(jumped, g);
    assert.deepEqual(s!.problemsByDay, startCamp(stage, 19, 76).pendingContest!.problemsByDay);
    const next = nextSeed(stage, 19, () => 0.000019);
    assert.notEqual(next, null);
    assert.equal(new Set([...names(s!.problemsByDay), ...names(papers(stage, next!))]).size, 16);
  }
});
