import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextSeed, startPaper } from '../../demo/school/paper.ts';
import { actRun, newRun, problemView, startContest, stressOptions } from '../../src/core/contestSession.ts';
import { topicGap } from '../../src/core/contest/paperTopics.ts';
import { drawSchool, schoolProblem } from '../../src/core/contest/school.ts';
import { compareDraft } from '../../src/core/contest/stress.ts';
import { advanceWeek, autoPlayPendingContest, finishPendingContest, migrateSave, newGame } from '../../src/core/game.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { contestDef, regionalMix, rollField } from '../../src/core/region.ts';
import { createRng } from '../../src/core/rng.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { REGIONS } from '../../src/data/regions.ts';
import { COMMON, REGIONAL, STYLE_IDS } from '../../src/data/problems/highSchool/regional.ts';
import { STYLES } from '../../src/data/problems/highSchool/styles.ts';
import { WEEKS_PER_YEAR } from '../../src/core/calendar.ts';
import { NATIONAL } from '../../src/data/problems/highSchool/national.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import type { Failure } from '../../src/core/contest/stressTypes.ts';
import type { Problem, Progress, ReadProblem } from '../../src/core/types.ts';

const nationals = new Set(NATIONAL.flat());
const cards = [...Object.values(REGIONAL), COMMON, NATIONAL].flat(2);
const byTitle = new Map(cards.map(c => [c.name.zh, c]));
const names = (paper: Problem[]) => paper.map(p => p.name.zh);
const regions = REGIONS.map(r => r.id);

test('a career keeps its main style and gets three distinct secondary styles without using gameplay RNG', () => {
  for (const region of regions) {
    const seen = new Set();
    for (let seed = 1; seed <= 120; seed++) {
      const g = newGame({ region, seed });
      const initial = structuredClone(g.rng);
      const { main } = regionalMix(g);
      const extras = new Set();
      seen.add(main);
      for (let year = 0; year < 3; year++) {
        g.week = year * WEEKS_PER_YEAR + 4;
        const mix = regionalMix(g);
        assert.equal(mix.main, main);
        assert.notEqual(mix.secondary, main);
        extras.add(mix.secondary);
        g.week += 8;
        assert.deepEqual(contestDef(g, 'regional').problemBank, mix);
      }
      assert.equal(extras.size, 3);
      assert.deepEqual(g.rng, initial);
    }
    assert.equal(seen.size, STYLE_IDS.length);
  }
});

test('all 72 style pairings draw 3 + 1 + 1 with both advertised traits and five distinct families', () => {
  assert.equal(COMMON.flat().length, 15);
  assert.equal(STYLE_IDS.length, 9);
  const rng = createRng(8);
  const seen = new Set();
  for (const main of STYLE_IDS) for (const secondary of STYLE_IDS) {
    if (secondary === main) continue;
    const def = { ...CONTESTS.regional, problemBank: { main, secondary } };
    for (let k = 0; k < 25; k++) {
      const paper = drawSchool(def, rng);
      const chosen = names(paper).map(t => byTitle.get(t)!);
      assert.equal(paper.length, 5);
      assert.ok(chosen[0].minutes <= 9);
      assert.ok(chosen.every((c, i) => !i || c.difficulty > chosen[i - 1].difficulty));
      assert.ok(chosen[1].difficulty <= 26 && chosen[2].difficulty <= 34);
      assert.ok(chosen[4].difficulty <= def.difficulty[1]);
      const from = (pools: (typeof cards)[]) => chosen.filter((c, i) => pools[i].includes(c));
      assert.equal(from(REGIONAL[main]).length, 3);
      assert.equal(from(REGIONAL[secondary]).length, 1);
      assert.equal(from(COMMON).length, 1);
      assert.ok(from(REGIONAL[main]).some(STYLES[main].matches));
      assert.ok(from(REGIONAL[secondary]).some(STYLES[secondary].matches));
      assert.equal(new Set(chosen.map(c => c.family)).size, 5);
      chosen.forEach(c => seen.add(c));
    }
  }
  assert.equal(seen.size, 105);
});

test('NHSPC keeps variable lengths, a short opener, two hard problems and the primary topic limits', () => {
  const def = CONTESTS.nhspc;
  const sizes = new Set();
  const seen = new Set();
  const rng = createRng(77);
  for (let i = 0; i < 150; i++) {
    const paper = drawSchool(def, rng);
    sizes.add(paper.length);
    const chosen = names(paper).map(t => byTitle.get(t)!);
    assert.equal(new Set(chosen.map(c => c.family)).size, paper.length);
    assert.ok(NATIONAL[0].includes(chosen[0]));
    for (const pool of NATIONAL.slice(-2)) assert.ok(chosen.some(c => pool.includes(c)));
    assert.deepEqual(topicGap(paper.map(p => p.primary!), def.topicRule!), { missing: 0, excess: 0 });
    paper.forEach((p, j) => {
      assert.equal(p.label, 'ABCDEFGHIJK'[j]);
      seen.add(p.name.zh);
    });
  }
  assert.deepEqual(sizes, new Set([9, 10, 11]));
  assert.equal(seen.size, 55);
});

test('every school problem has legal per-group checks, references and a full solution', () => {
  assert.equal(byTitle.size, 160);
  assert.equal(new Set(cards.map(c => c.name.en)).size, 160);
  const entity = startPaper('east', 1).pendingContest!.run!.me;
  for (const c of cards) {
    const p = schoolProblem(c, 0);
    const groups = p.subtasks;
    assert.equal(groups.reduce((s, g) => s + g.points, 0), 100, c.name.zh);
    assert.ok(groups.length >= 2 && groups.length <= (nationals.has(c) ? 4 : 3));
    assert.deepEqual(groups.at(-1)!.covers, groups.slice(0, -1).map((_, i) => i));
    assert.ok(p.limits!.en && p.limits!.zh && p.readMinutes! > 0);
    for (const [j, g] of groups.entries()) {
      assert.ok(g.rule!.en && g.rule!.zh && g.writeMinutes! > 0);
      assert.ok(g.covers.every(k => k < j));
      assert.ok(g.dependencies!.every(link => g.covers.includes(link.from)));
      for (const b of g.checks!) {
        assert.ok(b.rows.length > 3 && b.rows.some(row => row.logic));
        if (g.shape !== 'all') assert.equal(b.shape, g.shape);
        assert.ok(b.sources.every(k => k !== j && (groups[k].shape === 'all' || groups[k].shape === b.shape)));
        if (p.testKind === 'checker') assert.deepEqual(b.sources, []);
      }
    }
    const run = newRun(entity, [p], 300);
    actRun(run, { type: 'read', problem: 0 }, createRng(7));
    for (let mask = 1; mask < 2 ** groups.length; mask++) {
      const set = groups.flatMap((_, i) => (mask & (1 << i)) ? [i] : []);
      const targets = set.filter(i => !set.some(k => groups[k].covers.includes(i)));
      const plan = stressOptions(run, 0, set).at(-1);
      assert.equal(plan!.coverage!.checked, targets.length);
      const check = (failure?: Failure) => {
        const verdict = failure ? { kind: 'wa', reason: { failure } } : { kind: 'ac' };
        const draft = { set, version: 1, verdict };
        return compareDraft({ draft } as unknown as Progress, { ...plan!, scope: 'thorough' }, createRng(2));
      };
      assert.equal(check().mismatch, false, c.name.zh);
      assert.equal(check('logic').mismatch, true, c.name.zh);
      if (targets.some(k => groups[k].shape === 'all')) assert.equal(check('boundary').mismatch, true, c.name.zh);
    }
  }
});

test('the path implementation only checks paths, while small trees cover both batches', () => {
  const c = cards.find(c => c.family === 'relay' && c.plan === 'split');
  const run = newRun(startPaper('taipei', 1).pendingContest!.run!.me, [schoolProblem(c!, 0)], 180);
  actRun(run, { type: 'read', problem: 0 }, createRng(2));
  const st = run.progress[0];
  const full = () => stressOptions(run, 0, [2]).at(-1);
  st.implemented![1] = true;
  assert.deepEqual(full()!.checks!.map(b => b.source), [1, null]);
  assert.ok(full()!.reference > 0);
  st.implemented![0] = true;
  assert.deepEqual(full()!.checks!.map(b => b.source), [0, 0]);
  assert.equal(full()!.reference, 0);
});

test('preview codes use the career field, quota, papers and events, with fresh copies on replay', () => {
  for (const event of [...regions, 'nhspc'] as const) {
    const seed = 378;
    const { pendingContest: s } = startPaper(event, seed);
    const g = newGame({ seed, region: event === 'nhspc' ? undefined : event });
    const def = rollField(contestDef(g, s!.contestId), g.rng);
    g.player.stress = 20;
    const original = startContest(def, g.player, g.rng);
    assert.deepEqual(original.problemsByDay, s!.problemsByDay);
    assert.deepEqual(original.npcTotals, s!.npcTotals);
    assert.deepEqual(original.dayEvent, s!.dayEvent);
    assert.equal((problemView(s!, 0) as Partial<ReadProblem>).limits, undefined);
    const prev = names(s!.run!.problems);
    const next = nextSeed(event, prev, () => 0.01);
    assert.ok(next !== null);
    assert.ok(names(startPaper(event, next).pendingContest!.run!.problems).every(t => !prev.includes(t)));
    s!.run!.problems[0].subtasks[0].checks![0].rows.length = 0;
    assert.deepEqual(startPaper(event, seed, 35).pendingContest!.problemsByDay, original.problemsByDay);
  }
});

test('weekly play, reload and automatic play agree, and old generated games keep their paper', () => {
  for (const id of ['regional', 'nhspc'] as const) {
    const g = newGame({ seed: 39, region: 'tainan' });
    g.week = SCHEDULE.find(e => e.id === id)!.week;
    g.player.qualifications.push('nhspc@0');
    const auto = structuredClone(g);
    advanceWeek(g, autoPlan(g), { interactiveContests: true });
    advanceWeek(auto, autoPlan(auto));
    const saved = migrateSave(JSON.stringify(g));
    assert.ok(saved.pendingContest!.run!.problems.every(p => byTitle.has(p.name.zh)));
    autoPlayPendingContest(saved);
    finishPendingContest(saved);
    assert.deepEqual(saved.results, auto.results);
    assert.deepEqual(saved.rng, auto.rng);
    const def = { ...contestDef(g, id), problemBank: undefined };
    const old = startContest(def, g.player, g.rng);
    g.pendingContest = old;
    const restored = migrateSave(JSON.stringify(g)).pendingContest;
    assert.deepEqual(restored!.problemsByDay, old.problemsByDay);
    assert.deepEqual(restored!.npcTotals, old.npcTotals);
    const supplied = startContest(contestDef(g, id), g.player, g.rng, { papers: old.problemsByDay });
    assert.deepEqual(supplied.problemsByDay, old.problemsByDay);
  }
});
