import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextSeed, startIoi } from '../../demo/ioi/paper.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { drawIoi, drawIoiCards, ioiProblem, makeIoiNpc } from '../../src/core/contest/ioi.ts';
import { makeNpc } from '../../src/core/contest/model.ts';
import { act, autoFinish, coverClosure, nextDay, problemView, startContest, stressOptions } from '../../src/core/contestSession.ts';
import { advanceWeek, finishPendingContest, migrateSave, newGame } from '../../src/core/game.ts';
import { createRng } from '../../src/core/rng.ts';
import type { Problem, ResultEntry } from '../../src/core/types.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { IOI } from '../../src/data/problems/ioi/cards.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';

const names = (days: Problem[][]) => days.flat().map(p => p.name.zh);

test('72 IOI cards have bilingual limits, independent skill thresholds and legal score increments', () => {
  assert.equal(IOI.length, 72);
  for (const lang of ['zh', 'en'] as const) assert.equal(new Set(IOI.map(c => c.name[lang])).size, 72);
  assert.equal(IOI.filter(c => c.format === 'ordinary').length, 54);
  const sizes = new Set<number>();
  for (const c of IOI) {
    const p = ioiProblem(c, 1, 1);
    const groups = p.subtasks;
    sizes.add(groups.length);
    assert.ok(groups.length >= (c.format === 'ordinary' ? 6 : 3) && groups.length <= 10);
    assert.equal(groups.reduce((a, g) => a + g.points, 0), 100, p.name.zh);
    assert.deepEqual(groups.map(g => g.req), c.requirements);
    assert.equal(groups.at(-1)!.req, p.difficulty);
    assert.equal(groups.at(-1)!.writeMinutes, Math.round(c.minutes * 1.25));
    assert.deepEqual(groups.at(-1)!.covers, groups.slice(1).map((_, j) => j));
    for (const lang of ['zh', 'en'] as const) {
      assert.ok(p.limits?.[lang] && p.name[lang] && groups.every(g => g.rule?.[lang]));
      assert.equal(new Set(groups.map(g => g.rule?.[lang])).size, groups.length);
    }
    for (const [j, g] of groups.entries()) {
      assert.ok(g.points > 0 && g.writeMinutes && g.writeMinutes > 0 && g.checks?.length);
      assert.ok(j === 0 || groups[j - 1].req < g.req);
      assert.deepEqual(coverClosure(p, g.covers), g.covers);
      assert.ok(g.dependencies?.every(x => g.covers.includes(x.from)));
      for (const k of g.covers) assert.ok(k < j && groups[k].writeMinutes! < g.writeMinutes, c.name.zh);
      for (const b of g.checks) {
        assert.ok(b.rows.length && !b.sources.includes(j));
        for (const k of b.sources) assert.ok(groups[k].checks?.some(other => other.id === b.id));
        if (p.testKind === 'checker') {
          assert.deepEqual(b.sources, []);
          assert.ok(b.rows.every(r => r.valid && r.valid !== r.expected));
        }
      }
      assert.ok(g.checks.some(b => b.rows.some(r => r.logic && r.logic !== r.expected)));
    }
    if (c.format === 'output') assert.match(p.limits!.en, /Output only/);
    if (['interactive', 'communication', 'circuit'].includes(c.format)) {
      const [a, b, last] = groups.slice(-3);
      assert.ok(b.covers.includes(groups.indexOf(a)));
      assert.ok(last.covers.includes(groups.indexOf(b)));
      assert.match(last.rule!.zh, /詢問次數|通訊量|邏輯閘數/);
    }
  }
  assert.deepEqual(sizes, new Set([3, 4, 5, 6, 7, 8, 9, 10]));
});

test('draw both days before play, shuffle the approachable task and keep the next two years fresh', () => {
  const seen = new Set();
  const editions = new Set();
  const letters = new Set();
  let full = 0, easierSecond = 0, regular = 0, shorter = 0;
  for (let seed = 0; seed < 1000; seed++) {
    const rng = createRng(seed);
    const past: string[] = [];
    for (let year = 0; year < 3; year++) {
      const { days, edition } = drawIoiCards(rng, past);
      if (edition.level === 'regular') {
        regular++;
        if (edition.shortSolution) shorter++;
      } else assert.equal(edition.shortSolution, edition.level === 'friendly');
      const all = days.flat();
      const graded = all.filter(c => c.format !== 'ordinary').length;
      assert.ok(graded >= 1 && graded <= 3);
      assert.equal(new Set(all.map(c => c.family)).size, 6);
      assert.ok(new Set(all.map(c => c.primary)).size >= 4);
      for (const ps of days) {
        assert.equal(ps.length, 3);
        assert.ok(ps.some(c => c.format === 'ordinary'));
        assert.ok(new Set(ps.map(c => c.primary)).size >= 2);
      }
      assert.ok(days[0].some(c => c.readMinutes <= 5 && c.requirements[0] <= 27 &&
        c.points.reduce((sum, v, j) => sum + (c.requirements[j] <= 68 ? v : 0), 0) >= 40));
      const dayOne = days[0].findIndex(c => c.difficulty <= 77);
      assert.equal(dayOne >= 0, edition.opening === 'full');
      if (dayOne >= 0) {
        full++;
        letters.add(dayOne);
      } else if (days[1].some(c => c.difficulty <= 77)) easierSecond++;
      editions.add(edition.level);
      for (const c of all) {
        past.push(c.name.zh);
        seen.add(c);
      }
    }
    assert.equal(new Set(past).size, 18, String(seed));
  }
  assert.ok(full > 2400 && full < 2700 && easierSecond > 0);
  assert.ok(shorter / regular > 0.45 && shorter / regular < 0.55);
  assert.equal(letters.size, 3);
  assert.equal(seen.size, 72);
  assert.equal(editions.size, 4);
  const exhausted = drawIoi(createRng(1), IOI.map(c => c.name.zh));
  assert.equal(new Set(names(exhausted.days)).size, 6);
});

test('only the easiest full solution can change, even when it is on day two', () => {
  const seen = new Set<number>();
  for (const seed of [3, 7, 24, 31, 36, 58, 96]) {
    const { days, edition } = drawIoi(createRng(seed));
    const cards = drawIoiCards(createRng(seed)).days.flat();
    const lowest = Math.min(...cards.map(c => c.difficulty));
    const chosen = edition.shortSolution ? cards.findIndex(c => c.difficulty === lowest) : -1;
    for (const [i, p] of days.flat().entries()) {
      const original = ioiProblem(cards[i], i % 3, Math.floor(i / 3));
      if (i !== chosen) {
        assert.deepEqual(p, original);
        continue;
      }
      seen.add(p.day);
      assert.deepEqual(p.subtasks.slice(0, -1), original.subtasks.slice(0, -1));
      const full = p.subtasks.at(-1)!;
      const prior = p.subtasks.at(-2)!;
      assert.equal(p.difficulty, full.req);
      assert.ok(full.req >= 60 && full.req > prior.req && full.req < original.difficulty);
      assert.equal(full.writeMinutes, Math.round(original.subtasks.at(-1)!.writeMinutes! * 0.78));
      assert.ok(full.writeMinutes > prior.writeMinutes!);
      assert.deepEqual(full, { ...original.subtasks.at(-1), req: full.req, writeMinutes: full.writeMinutes });
    }
  }
  assert.deepEqual(seen, new Set([0, 1]));
});

test('only the lower end of the IOI field changes, without extra draws', () => {
  const field = CONTESTS.ioi.field;
  const before = createRng(908);
  const after = createRng(908);
  let adjusted = 0;
  for (let i = 0; i < 1000; i++) {
    const a = makeNpc(before, field);
    const b = makeIoiNpc(after, field);
    const average = TOPIC_IDS.reduce((s, id) => s + a.skills[id], 0) / TOPIC_IDS.length;
    if (average >= 50) {
      assert.deepEqual(b, a);
      continue;
    }
    adjusted++;
    const gap = 1.35 * (50 - average);
    for (const id of TOPIC_IDS) assert.equal(b.skills[id], Math.max(0, a.skills[id] - gap));
    const share = field.general ?? 0.9;
    for (const k of ['speed', 'impl', 'debug'] as const) assert.equal(b[k], Math.max(0, a[k] - share * gap));
    assert.equal(b.stress, a.stress);
  }
  assert.ok(adjusted > 150 && adjusted < 280);
  assert.deepEqual(before, after);
});

test('a chain and a unit tree share only their intersection and a tiny brute force can check both', () => {
  const game = startIoi(58, 76);
  const s = game.pendingContest!;
  const p = s.run!.problems[0];
  assert.equal(p.name.zh, '訊號塔');
  assert.equal(problemView(s, 0)?.subtasks, null);
  assert.deepEqual(coverClosure(p, [3, 5]), [1, 3, 5]);
  assert.deepEqual(coverClosure(p, [6]), [0, 2, 4, 6]);
  assert.equal(p.subtasks[0].req, 18);
  assert.equal(p.difficulty, 98);
  assert.ok(act(s, { type: 'read', problem: 0 }, game.rng));
  const st = s.run!.progress[0];
  st.implemented![3] = true;
  const thorough = () => stressOptions(s.run!, 0, [7]).at(-1)!;
  assert.ok(thorough().reference > 0);
  st.implemented![0] = true;
  assert.equal(thorough().source, 0);
  assert.equal(thorough().reference, 0);
});

test('career IOI keeps day two and the field on reload, then retires both days of questions', () => {
  function enter(past: ResultEntry[] = []) {
    const game = newGame({ seed: 305 });
    game.week = SCHEDULE.find(e => e.id === 'ioi')!.week;
    game.player.qualifications.push('ioi@0');
    game.results.push(...past);
    advanceWeek(game, autoPlan(game), { interactiveContests: true });
    return game;
  }
  const game = enter();
  const s = game.pendingContest!;
  assert.ok(s.ioi && s.pauseDays);
  assert.equal(s.maxScore, 600);
  assert.equal(s.npcTotals.length, 340);
  const first = names(s.problemsByDay);
  assert.ok(first.every(t => IOI.some(c => c.name.zh === t)));
  assert.ok(act(s, { type: 'end' }, game.rng));
  assert.ok(s.dayOver);
  const saved = migrateSave(JSON.stringify(game));
  for (const g of [game, saved]) {
    const session = g.pendingContest!;
    nextDay(session, g.rng);
    assert.deepEqual(session.run!.problems, s.problemsByDay[1]);
    assert.deepEqual(session.npcTotals, s.npcTotals);
    autoFinish(session, g.rng);
    finishPendingContest(g);
  }
  assert.deepEqual(saved.rng, game.rng);
  assert.deepEqual(saved.results, game.results);
  const next = enter(game.results).pendingContest!;
  assert.equal(new Set([...first, ...names(next.problemsByDay)]).size, 12);
  const explicit = startContest(CONTESTS.ioi, game.player, game.rng, { papers: s.problemsByDay, npcs: [] });
  assert.equal(explicit.ioi, undefined);
  assert.deepEqual(explicit.problemsByDay, s.problemsByDay);
});

test('one preview code fixes the paper and opponents and 換一卷 replaces all six questions', () => {
  const a = startIoi(41, 64).pendingContest!;
  const b = startIoi(41, 82).pendingContest!;
  assert.deepEqual(a.problemsByDay, b.problemsByDay);
  assert.deepEqual(a.npcTotals, b.npcTotals);
  assert.deepEqual(a.dayEvent, b.dayEvent);
  assert.ok(a.pauseDays && !a.dayOver);
  for (const [d, ps] of a.problemsByDay.entries()) {
    assert.equal(ps.map(p => p.label).join(''), 'ABC');
    assert.ok(ps.every(p => p.day === d));
  }
  const seed = nextSeed(41, () => 0.000041);
  assert.ok(seed !== null);
  const next = drawIoi(createRng(seed));
  assert.equal(new Set([...names(a.problemsByDay), ...names(next.days)]).size, 12);
});

test('the score observer can reconstruct totals without changing a session or its RNG', () => {
  const { player, rng } = newGame({ seed: 10 });
  const other = { ...rng };
  const scores: number[][] = [[], []];
  const s = startContest(CONTESTS.ioi, player, rng, {
    onNpcDay: (d, k, points) => { scores[d][k] = points.reduce((a, b) => a + b); },
  });
  assert.deepEqual(s.npcTotals, scores[0].map((x, k) => x + scores[1][k]));
  assert.deepEqual(s, startContest(CONTESTS.ioi, player, other));
  assert.deepEqual(rng, other);
});
