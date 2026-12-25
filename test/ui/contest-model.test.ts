// What the contest screen makes of a contest: the character's reactions, and the bars of the results.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advanceWeek } from '../../src/core/game.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { CLIPS } from '../../src/ui/pixel/clips.ts';
import { screenPicture } from '../../src/ui/pixel/screen.ts';
import { reactionTo } from '../../src/ui/contest/reaction.ts';
import { rankContest } from '../../src/core/contest/ranking.ts';
import { placeAt, scoreBar } from '../../src/ui/contest/standing.ts';
import type { ContestId, FinalizedResult, TopicId } from '../../src/core/types.ts';

test('contest reactions follow the verdict alone; the screen says nothing while judging', () => {
  const run = (...solved: boolean[]) => ({ progress: [{ solved }] }) as never;
  const to = (events: object[], r = run(true, false)) => reactionTo(r, events as never);
  assert.equal(to([{ kind: 'ac', problem: 0 }]), 'fist');
  assert.equal(to([{ kind: 'wait' }, { kind: 'ac', problem: 0 }, { kind: 'event' }], run(true, true)), 'cheer');
  assert.equal(to([{ kind: 'wa' }]), 'wa');
  assert.equal(to([{ kind: 'tle' }]), 'tle');
  assert.deepEqual([to([{ kind: 'hack', points: 7 }]), to([{ kind: 'hack', points: 0 }])], ['smirk', 'whistle']);
  assert.deepEqual([to([{ kind: 'stuck' }]), to([{ kind: 'debugfail' }]), to([])], ['stuck', 'stuck', null]);
  assert.deepEqual([to([{ kind: 'draft' }]), to([{ kind: 'repair' }]), to([{ kind: 'test', mismatch: false }])], ['written', 'found', 'stuck']);
  const tested = (status: string) => to([{ kind: 'test', problem: 0, mismatch: true }], { progress: [{ status }] } as never);
  assert.deepEqual([tested('idle'), tested('wa')], ['bug', 'found']);
  const nervous = CLIPS.nervous.reduce((n, [ms]) => n + ms, 0);
  assert.ok(nervous >= 3200, 'lasts as long as judging can');
  for (const show of ['write', 'judge', 'test', 'tle'] as const) {
    const at = (ms: number) => JSON.stringify(screenPicture({ w: 24, h: 13, show }, ms));
    assert.ok(new Set([0, 200, 400, 600, 5000].map(at)).size > 2, show);
  }
});

test('the bars of the results: at or above a line exactly when you got what it is for', () => {
  const seen: Record<string, number> = {};
  const check = (id: ContestId, r: Pick<FinalizedResult, 'score' | 'maxScore' | 'cutoff' | 'selection' | 'award' | 'qualified'>, totals: number[]) => {
    const def = CONTESTS[id];
    const bar = scoreBar(def, r, totals);
    for (const { kind, score } of bar.lines) {
      assert.ok(score >= 0 && score <= bar.max);
      const tiers = def.awards.map((a) => a.tier);
      const got = kind === 'cutoff' ? !!r.qualified : !!r.award && tiers.indexOf(r.award.tier) <= tiers.indexOf(kind);
      if (bar.score > 0 && bar.score !== score) assert.equal(bar.score > score, got, `${id} ${kind}`);
      else if (bar.score > 0 && !bar.weighted) assert.ok(got);
      seen[`${id} ${kind} ${got}`] = 1;
    }
    return bar.lines.map((x) => x.kind).join();
  };
  for (let score = 0; score <= 300; score += 7) {
    const totals = Array.from({ length: 299 }, (_, i) => (i * 37) % 280);
    for (const id of ['apio', 'ioi'] as const) assert.equal(check(id, rankContest(CONTESTS[id], score, totals, 300), totals), 'gold,silver,bronze');
    for (const id of ['regional', 'nhspc'] as const) assert.equal(check(id, rankContest(CONTESTS[id], score, totals, 300), totals), 'cutoff');
    assert.equal(check('ioicamp', rankContest(CONTESTS.ioicamp, score, totals, 300), totals), '');
  }
  for (const id of ['apio gold', 'ioi bronze', 'regional cutoff', 'nhspc cutoff']) assert.ok(seen[`${id} true`] && seen[`${id} false`], id);
  // the 複選 goes by its own score
  for (let seed = 1; seed <= 12; seed++) {
    const g = newGame({ seed });
    for (const k of Object.keys(g.player.skills) as TopicId[]) g.player.skills[k] = 20 + seed * 5;
    while (!g.ending) advanceWeek(g, autoPlan(g));
    for (const r of g.results as unknown as FinalizedResult[]) if (r.selection?.stage === 'prelim') check('toi1', r, []);
  }
  assert.ok(seen['toi1 cutoff true'] && seen['toi1 cutoff false']);
  assert.deepEqual([[1, 101], [101, 101], [51, 101], [1, 1]].map(([rank, fieldSize]) => placeAt({ rank, fieldSize })), [100, 0, 50, 0]);
});
