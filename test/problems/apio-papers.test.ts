import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextSeed, startApio } from '../../demo/apio/paper.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { drawApio } from '../../src/core/contest/apio.ts';
import { apioProblem } from '../../src/core/contest/apioProblem.ts';
import { autoFinish, coverClosure, problemView, startContest, stressOptions } from '../../src/core/contestSession.ts';
import { advanceWeek, finishPendingContest, migrateSave, newGame } from '../../src/core/game.ts';
import { createRng } from '../../src/core/rng.ts';
import type { Problem, ResultEntry } from '../../src/core/types.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { APIO, STYLES } from '../../src/data/problems/apio/cards.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';

const byName = new Map(APIO.map(c => [c.name.zh, c]));
const names = (ps: Problem[]) => ps.map(p => p.name.zh);

test('48 APIO problems have bilingual rules, closed coverage and usable small cases', () => {
  assert.equal(APIO.length, 48);
  assert.equal(byName.size, 48);
  assert.equal(new Set(APIO.map(c => c.name.en)).size, 48);
  for (const style of STYLES) assert.equal(APIO.filter(c => c.style === style).length, 8);
  for (const c of APIO) {
    const p = apioProblem(c, 0);
    const groups = p.subtasks;
    assert.ok(groups.length >= 3 && groups.length <= 9);
    assert.equal(groups.reduce((a, g) => a + g.points, 0), 100, p.name.zh);
    assert.ok(p.limits);
    assert.equal(groups.at(-1)!.req, p.difficulty);
    assert.deepEqual(groups.at(-1)!.covers, groups.slice(1).map((_, j) => j));
    for (const lang of ['zh', 'en'] as const) {
      assert.ok(p.limits[lang] && p.name[lang] && groups.every(g => g.rule?.[lang]));
      assert.equal(new Set(groups.map(g => g.rule?.[lang])).size, groups.length);
    }
    for (const [j, g] of groups.entries()) {
      assert.ok(g.points > 0 && g.writeMinutes && g.writeMinutes > 0 && g.checks?.length);
      for (const k of g.covers) {
        assert.ok(k < j && groups[k].req < g.req && groups[k].writeMinutes! < g.writeMinutes, c.name.zh);
      }
      assert.deepEqual(coverClosure(p, g.covers), g.covers);
      assert.ok(g.dependencies?.every(x => g.covers.includes(x.from)));
      for (const b of g.checks) {
        assert.ok(b.rows.length && !b.sources.includes(j));
        if (p.testKind === 'checker') {
          assert.deepEqual(b.sources, []);
          assert.ok(b.rows.every(r => r.valid && r.valid !== r.expected));
        }
        for (const k of b.sources) assert.ok(groups[k].checks?.some(other => other.id === b.id));
      }
      assert.ok(g.checks.some(b => b.rows.some(r => r.logic && r.logic !== r.expected)));
    }
  }
});

test('annual draws mix styles, shuffle the letters and avoid reusing questions across three years', () => {
  const seen = new Set();
  const editions = new Set();
  const easiest = new Set();
  const hits = { main: 0, secondary: 0, other: 0 };
  let doubles = 0;
  for (let seed = 0; seed < 200; seed++) {
    const rng = createRng(seed);
    const past: string[] = [];
    for (let year = 0; year < 3; year++) {
      const { edition, problems } = drawApio(rng, past);
      const cards = names(problems).map(title => byName.get(title)!);
      assert.equal(problems.map(p => p.label).join(''), 'ABC');
      assert.ok(problems.every(p => p.day === 0 && p.difficulty >= 69));
      assert.equal(new Set(cards.map(c => c.family)).size, 3);
      assert.ok(new Set(cards.map(c => c.primary)).size >= 2);
      const count = problems.reduce((a, p) => a + p.subtasks.length, 0);
      assert.ok(count >= 16 && count <= 24);
      const graded = cards.filter(c => ['interactive', 'construction'].includes(c.style)).length;
      assert.ok(graded <= 2);
      if (graded === 2) doubles++;
      assert.notEqual(edition.main, edition.secondary);
      editions.add(edition.level);
      easiest.add(problems.toSorted((a, b) => a.difficulty - b.difficulty)[0].label);
      for (const c of cards) {
        seen.add(c);
        hits[c.style === edition.main ? 'main' : c.style === edition.secondary ? 'secondary' : 'other']++;
      }
      past.push(...names(problems));
    }
    assert.equal(new Set(past).size, 9);
  }
  assert.ok(doubles > 0 && hits.main > hits.secondary && hits.secondary > hits.other / 4);
  assert.equal(seen.size, 48);
  assert.equal(editions.size, 4);
  assert.equal(easiest.size, 3);
  const exhausted = drawApio(createRng(4), [...byName.keys()]);
  assert.equal(new Set(names(exhausted.problems)).size, 3);
});

test('a path and a unit tree share points, but a path alone cannot check all light trees', () => {
  const s = startApio(41, 74).pendingContest;
  assert.ok(s?.run);
  const { run } = s;
  const p = run.problems[1];
  assert.equal(p.name.zh, '森林鐵道');
  assert.equal(problemView(s, 1)?.subtasks, null);
  const points = (set: number[]) => coverClosure(p, set).reduce((n, k) => n + p.subtasks[k].points, 0);
  assert.deepEqual([[2], [3], [2, 3], [4], [5]].map(points), [17, 17, 29, 17, 36]);
  const progress = run.progress[1];
  assert.ok(progress.implemented);
  progress.read = true;
  progress.implemented[2] = true;
  const thorough = () => stressOptions(run, 1, [5]).at(-1)!;
  assert.deepEqual(thorough().checks!.map(b => b.source), [2, null, null]);
  assert.ok(thorough().reference > 0);
  progress.implemented[0] = true;
  assert.equal(thorough().reference, 0);
  assert.equal(thorough().source, 0);
});

test('resource tiers add up and an optimal small construction need not solve feasibility at full size', () => {
  const p = apioProblem(byName.get('深夜的電報')!, 0);
  assert.deepEqual(p.subtasks.map(g => g.covers), [[], [0], [0, 1]]);
  assert.deepEqual(p.subtasks.map(g => g.points), [8, 17, 75]);
  assert.ok(p.subtasks.every(g => !g.brute && g.rule?.en.includes('bits')));
  const q = apioProblem(byName.get('燈籠彩繪')!, 0);
  assert.deepEqual(q.subtasks[1].covers, []);
  assert.deepEqual(q.subtasks[3].covers, [0]);
  assert.ok(q.subtasks.at(-1)?.dependencies?.some(x => x.from === 1));
});

test('career APIO uses past titles, reloads in place and keeps explicit papers intact', () => {
  function enter(past: ResultEntry[] = []) {
    const g = newGame({ seed: 744 });
    g.week = SCHEDULE.find(e => e.id === 'apio')!.week;
    g.player.qualifications.push('toi2@0');
    g.results.push(...past);
    advanceWeek(g, autoPlan(g), { interactiveContests: true });
    return g;
  }
  const game = enter();
  const s = game.pendingContest;
  assert.ok(s?.apio?.host.zh);
  assert.equal(s.maxScore, 300);
  assert.ok(names(s.problemsByDay[0]).every(t => byName.has(t)));
  const saved = migrateSave(JSON.stringify(game));
  autoFinish(s, game.rng);
  assert.ok(saved.pendingContest);
  autoFinish(saved.pendingContest, saved.rng);
  assert.deepEqual(saved.pendingContest.days, JSON.parse(JSON.stringify(s.days)));
  assert.deepEqual(game.rng, saved.rng);
  finishPendingContest(game);
  const fresh = enter(game.results).pendingContest!;
  assert.equal(new Set([...names(s.problemsByDay[0]), ...names(fresh.problemsByDay[0])]).size, 6);
  const explicit = startContest(CONTESTS.apio, game.player, game.rng, { papers: fresh.problemsByDay, npcs: [] });
  assert.deepEqual(explicit.problemsByDay, fresh.problemsByDay);
  assert.equal(explicit.apio, undefined);
});

test('the preview keeps the field across levels and deals three fresh questions on a new code', () => {
  const a = startApio(4, 68).pendingContest;
  const b = startApio(4, 80).pendingContest;
  assert.ok(a && b);
  assert.deepEqual(a.apio, b.apio);
  assert.deepEqual(a.problemsByDay, b.problemsByDay);
  assert.deepEqual(a.npcTotals, b.npcTotals);
  assert.equal(a.npcTotals.length, 300);
  const seed = nextSeed(4, () => 0.000004);
  assert.ok(seed !== null);
  const next = drawApio(createRng(seed));
  assert.equal(new Set([...names(next.problems), ...names(a.problemsByDay[0])]).size, 6);
});
