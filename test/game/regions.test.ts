// Home regions (state.region) and the 區賽 / NHSPC fields: the region is rolled
// from the seed, the 區賽 sends the region's top `quota` to NHSPC from a field
// rolled in the region's range, NHSPC has 47 ± 1 contestants and fixed award
// counts (一等 3, 二等 7, 三等 10, no 佳作), and old saves get a region
// without touching state.rng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advanceWeek, autoPlayPendingContest, finishPendingContest, migrateSave, SAVE_VERSION } from '../../src/core/game.ts';
import { makeAutoPlanner } from '../../src/core/autoplay.ts';
import { findAward, rankContest } from '../../src/core/contest.ts';
import { currentScore } from '../../src/core/contest/session.ts';
import { contestDef, regionFromSeed, rollField } from '../../src/core/region.ts';
import { createRng } from '../../src/core/rng.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { REGIONS, REGION_BY_ID } from '../../src/data/regions.ts';
import { FIXTURES, loadFixture } from '../support/fixtures.ts';
import type { FinalizedResult, GameState, RegionId } from '../../src/core/types.ts';

// Play until `done(state)` or the end of the game.
function playUntil(seed: number, done: (s: GameState) => unknown, opts: { region?: RegionId } = {}) {
  const s = newGame({ seed, backgroundId: 'early_coder', ...opts });
  const plan = makeAutoPlanner('grinder');
  while (!s.ending && !done(s)) advanceWeek(s, plan(s));
  return s;
}

test('the home region is rolled from the seed, weighted, and replays', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const a = newGame({ seed });
    assert.ok(REGION_BY_ID[a.region], a.region);
    assert.equal(newGame({ seed }).region, a.region);
    seen.add(a.region);
  }
  assert.equal(seen.size, REGIONS.length, 'every region turns up');
  // A given region still draws the roll, so the rest of the game is the same.
  const a = newGame({ seed: 42 });
  const b = newGame({ seed: 42, region: 'east' });
  assert.equal(b.region, 'east');
  assert.deepEqual(b.rng, a.rng);
  assert.deepEqual(b.player, a.player);
});

test('the 區賽 is played in the region: its range, its quota', () => {
  const regional = (s: GameState) => s.results.find((r) => r.contestId === 'regional');
  for (const region of REGIONS) {
    for (const seed of [1, 2, 3]) {
      const s = playUntil(seed, regional, { region: region.id });
      const r = regional(s);
      assert.ok(r, `${region.id}: a 區賽 result`);
      assert.ok(r.fieldSize >= region.field[0] && r.fieldSize <= region.field[1], `${region.id}: ${r.fieldSize} entrants`);
      assert.equal(r.qualified === 'nhspc', r.score > 0 && r.rank <= region.quota, `${region.id}: rank ${r.rank}`);
      const log = s.log.find((e) => e.week === r.week)!.messages.map((m) => m.zh).join('\n');
      assert.match(log, new RegExp(region.zh), 'the messages name the region');
    }
  }
  // The def the game plays: the region's quota and entrants, rolled per contest.
  const def = contestDef({ region: 'tainan' }, 'regional');
  assert.deepEqual(def.qualifies, { id: 'nhspc', topK: 4 });
  const rng = createRng(9);
  for (let i = 0; i < 50; i++) {
    const n = rollField(def, rng).field.size + 1;
    assert.ok(n >= 40 && n <= 55, `${n}`);
  }
  assert.equal(contestDef({ region: 'tainan' }, 'nhspc'), CONTESTS.nhspc);
});

test('NHSPC: 46–48 contestants, 一等 3 / 二等 7 / 三等 10, no 佳作', () => {
  const def = CONTESTS.nhspc;
  const rng = createRng(5);
  const sizes = new Set();
  for (let i = 0; i < 200; i++) sizes.add(rollField(def, rng).field.size + 1);
  assert.deepEqual([...sizes].sort(), [46, 47, 48]);
  for (const n of [46, 47, 48]) {
    const count: Record<string, number> = {};
    for (let rank = 1; rank <= n; rank++) {
      const tier = findAward(def.awards, rank, n)?.tier ?? 'none';
      count[tier] = (count[tier] ?? 0) + 1;
    }
    assert.deepEqual(count, { first: 3, second: 7, third: 10, none: n - 20 });
  }
  assert.ok(!def.awards.some((a) => a.tier === 'honorable' || /佳作/.test(a.zh)));
  // 一、二等獎 (top 10) go straight to 一階; the cutoff is the 10th score.
  const npc = Array.from({ length: 46 }, (_, i) => 1000 - i * 10);
  assert.equal(rankContest(def, 915, npc).qualified, 'toi1'); // rank 10
  assert.equal(rankContest(def, 905, npc).qualified, null); // rank 11
  assert.equal(rankContest(def, 905, npc).cutoff, 910);
  // In a game: a real NHSPC result has 46–48 contestants.
  const s = playUntil(1, (x) => x.results.some((r) => r.contestId === 'nhspc'));
  const r = s.results.find((x) => x.contestId === 'nhspc');
  assert.ok(r && r.fieldSize >= 46 && r.fieldSize <= 48, `${r?.fieldSize}`);
});

test('save migration 2 → 3 gives a region from the seed, without touching rng', () => {
  assert.ok(SAVE_VERSION >= 3);
  const s = newGame({ seed: 77 });
  for (let i = 0; i < 3; i++) advanceWeek(s, { plan: ['judge', 'judge', 'judge', 'judge'], focus: 'dp' });
  const old = JSON.parse(JSON.stringify(s));
  delete old.region;
  old.version = 2;
  const m = migrateSave(old);
  assert.equal(m.version, SAVE_VERSION);
  assert.equal(m.region, regionFromSeed(77));
  assert.deepEqual(m.rng, s.rng);
  assert.equal(migrateSave(old).region, m.region, 'the same save gets the same region');
  // A current save keeps its region.
  assert.equal(migrateSave(JSON.parse(JSON.stringify(s))).region, s.region);
  // Seeds spread over the regions.
  const seen = new Set(Array.from({ length: 300 }, (_, i) => regionFromSeed(i)));
  assert.equal(seen.size, REGIONS.length);
});

test('a 區賽 saved mid-contest before regions keeps the old top-12 rule', () => {
  const seed = 12;
  assert.equal(regionFromSeed(seed), 'east');
  assert.equal(REGION_BY_ID.east.quota, 2);
  const s = newGame({ seed, backgroundId: 'early_coder' });
  const plan = makeAutoPlanner('grinder');
  while (!s.ending && s.pendingContest?.contestId !== 'regional') {
    if (s.pendingContest) {
      autoPlayPendingContest(s);
      finishPendingContest(s);
    } else advanceWeek(s, plan(s), { interactiveContests: true });
  }
  assert.equal(s.pendingContest?.contestId, 'regional');
  autoPlayPendingContest(s);
  // An old-sized field (81) with the player 5th.
  const score = currentScore(s.pendingContest);
  assert.ok(score > 0, 'the player scored');
  s.pendingContest.npcTotals = [...Array(4).fill(score + 1), ...Array(76).fill(score - 1)];
  const old = JSON.parse(JSON.stringify(s));
  delete old.region;
  old.version = 2;
  const m = migrateSave(old);
  assert.equal(m.region, 'east');
  assert.equal(m.pendingContest!.topK, 12);
  const r = finishPendingContest(m) as FinalizedResult;
  assert.equal(r.rank, 5);
  assert.equal(r.fieldSize, 81);
  assert.equal(r.qualified, 'nhspc', 'top 12 under the old rule');
  // The same contest in a current east game goes by the region's quota (2).
  const cur = migrateSave({ ...JSON.parse(JSON.stringify(s)), region: 'east' });
  assert.equal(cur.pendingContest!.topK, undefined);
  assert.equal((finishPendingContest(cur) as FinalizedResult).qualified, null);
  assert.deepEqual(contestDef({ region: 'east' }, 'regional').qualifies, { id: 'nhspc', topK: 2 });
});

test('old fixtures load with a region and play on', () => {
  const plan = makeAutoPlanner('grinder');
  for (const name of FIXTURES) {
    const s = loadFixture(name);
    assert.equal(s.version, SAVE_VERSION);
    assert.ok(REGION_BY_ID[s.region], `${name}: ${s.region}`);
    if (s.pendingContest) continue; // golden.test.ts plays those through the contest
    for (let i = 0; i < 20 && !s.ending; i++) advanceWeek(s, plan(s));
  }
});
