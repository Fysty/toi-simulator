// The numbers of the player on screen: stat changes, and the rating's titles and graphs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advanceWeek } from '../../src/core/game.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { calendarEvents } from '../../src/ui/calendarModel.ts';
import { shownStats } from '../../src/ui/stats.ts';
import { statsSnapshot } from '../../src/core/history.ts';
import type { TopicId } from '../../src/core/types.ts';
import { TITLES, titleOf, titleIndex, ratingChart, sparkline, titleRuns } from '../../src/ui/rating.ts';

test('rating history: recorded per online contest; old saves without it still work', () => {
  const s = newGame({ seed: 1 });
  advanceWeek(s, { plan: ['virtual', 'virtual', 'rest', 'rest', 'rest', 'rest'], focus: 'dp' });
  assert.equal(s.player.ratingHistory!.length, 2);
  assert.equal(s.player.ratingHistory![1].rating, s.player.rating);
  delete s.player.ratingHistory;
  calendarEvents(s);
  advanceWeek(s, { plan: ['virtual'], focus: 'dp' });
  assert.deepEqual(s.player.ratingHistory, [{ week: 1, rating: s.player.rating }]);
});

test('rating titles and graphs', () => {
  assert.equal(titleIndex(1199), 0);
  assert.equal(titleOf(1200).name, 'Pupil');
  assert.deepEqual([2299, 2300, 2400, 2600, 3000].map((r) => titleOf(r).name), ['Master', 'International Master', 'Grandmaster', 'International Grandmaster', 'Legendary Grandmaster']);
  for (const n of [0, 1, 2, 150]) {
    const hist = Array.from({ length: n }, (_, i) => ({ week: i, rating: 900 + i * 9 }));
    assert.equal(sparkline(hist) === null, n < 2);
    if (n) for (const graph of [ratingChart(hist), sparkline(hist)]) {
      JSON.stringify(graph, (key, v) => (assert.ok(key === 'min' || typeof v !== 'number' || Number.isFinite(v), key), v));
    }
  }
});

test('the small rating graph knows where the new part begins', () => {
  const hist = [1000, 1100, 1050, 1200].map((rating, week) => ({ week, rating }));
  assert.equal(sparkline(hist, 0)!.rest.toFixed(1), (100 - sparkline(hist)!.end.left).toFixed(1));
  assert.ok(sparkline(hist, 2)!.rest > sparkline(hist, 1)!.rest);
  assert.ok(sparkline(hist, 9)!.rest <= 100);
});

test('stat changes: nothing moved shows 0, and skills never seem to drop', () => {
  const p = newGame({ seed: 1 }).player;
  Object.assign(p, { speed: 12.46, grades: 70.49, energy: 50.5 });
  p.skills.greedy = 12.46; // stored as 12.5
  const { delta } = shownStats(p, statsSnapshot(p));
  const all = Object.values({ ...delta, ...delta.skills }).filter((x) => typeof x === 'number');
  assert.ok(all.every((d) => d === 0), JSON.stringify(delta));
  assert.deepEqual(shownStats(p, null).delta, {});
  const s = newGame({ seed: 8, backgroundId: 'early_coder' });
  while (!s.ending) {
    const before = (s.log.at(-1)?.stats ?? s.startStats)!;
    advanceWeek(s, autoPlan(s, 'grinder'));
    const { now, delta: d } = shownStats(s.player, before);
    for (const [id, x] of Object.entries(d.skills!) as [TopicId, number][]) {
      assert.ok(x >= 0, `week ${s.week}: ${id} ${x}`);
      assert.equal(Math.round(now.skills[id]) - Math.round(before.skills[id]), x);
    }
  }
});

test('好感 changes are shown; a snapshot from before it was recorded shows none', () => {
  const p = newGame({ seed: 1 }).player;
  p.favour = { teacher: 60, parents: 50 };
  const before = statsSnapshot(p);
  p.favour.teacher += 6;
  p.favour.parents -= 8;
  assert.deepEqual(shownStats(p, before).delta.favour, { teacher: 6, parents: -8 });
  delete before.favour;
  assert.equal(shownStats(p, before).delta.favour, undefined);
});

test('the rating line changes colour exactly where it crosses a threshold', () => {
  const runs = titleRuns([1100, 1300, 1300, 1500, 1150]);
  assert.deepEqual(runs.map((r) => TITLES[r.title].name), ['Newbie', 'Pupil', 'Specialist', 'Pupil', 'Newbie']);
  assert.deepEqual(runs[0].pts, [[0, 1100], [0.5, 1200]]);
  for (let i = 1; i < runs.length; i++) assert.deepEqual(runs[i].pts[0], runs[i - 1].pts.at(-1), 'no gap in the line');
  for (const { title, pts } of runs) for (const [, r] of pts) assert.ok(r >= TITLES[title].min && r <= TITLES[title + 1].min);
  assert.deepEqual(titleRuns([1200, 1300, 1200, 1100]).map((r) => TITLES[r.title].name), ['Pupil', 'Newbie']);
  assert.equal(titleRuns([1500, 1500]).length, 1);
});
