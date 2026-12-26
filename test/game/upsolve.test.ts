import assert from 'node:assert/strict';
import test from 'node:test';
import { performActivity } from '../../src/core/activities.ts';
import { advanceWeek, newGame } from '../../src/core/game.ts';
import { migrateSave } from '../../src/core/save.ts';
import type { Ctx, StudyProblem } from '../../src/core/types.ts';
import { studyFit } from '../../src/core/upsolve.ts';

function setup() {
  const g = newGame({ seed: 154 });
  const p = g.player;
  const q: StudyProblem = { id: 'a', contest: 'regional', year: 0, day: 0, label: 'A',
    name: { zh: '題目', en: 'Problem' }, score: 0, topic: 'graph', requirement: 40, kind: 'idea' };
  p.notebook = [q];
  p.energy = 90;
  const ctx: Ctx = { state: g, rng: g.rng, focus: 'dp', say: () => {}, upsolve: q.id };
  return { g, p, q, ctx };
}

test('an out-of-reach target stays in the notebook and its value changes with the player', () => {
  const { p, q, ctx } = setup();
  p.skills.graph = 20;
  assert.equal(studyFit(p, q), 'hard');
  assert.ok(performActivity(p, 'upsolve', ctx));
  assert.ok(p.skills.graph > 20);
  const small = p.skills.graph - 20;
  assert.deepEqual(p.notebook, [q]);
  p.skills.graph = 60;
  assert.equal(studyFit(p, q), 'easy');
  p.skills.graph = 36;
  assert.equal(studyFit(p, q), 'idea');
  assert.ok(performActivity(p, 'upsolve', ctx));
  assert.ok(p.skills.graph - 36 > small);
  assert.deepEqual(p.notebook, []);
  assert.equal(p.energy, 70);
  const free = structuredClone(p);
  assert.ok(performActivity(p, 'upsolve', ctx));
  assert.ok(performActivity(free, 'upsolve', { ...ctx, upsolve: undefined }));
  assert.deepEqual(p, free, 'a stale id cannot earn the same reward again');
});

test('a named target uses exactly its slot and survives a missed week and reload', () => {
  const { g, p, q } = setup();
  q.kind = 'code';
  p.notebook!.push({ ...q, id: 'b', kind: 'debug' });
  const plan = { plan: ['upsolve' as const, 'rest' as const], focus: 'dp' as const };
  for (const reason of ['sleep', 'burnout']) {
    const skipped = structuredClone(g);
    skipped.upsolves = { 0: 'a' };
    if (reason === 'sleep') skipped.player.energy = 0;
    else skipped.player.flags.burnout = 1;
    advanceWeek(skipped, plan);
    assert.deepEqual(skipped.player.notebook, p.notebook);
    assert.equal(skipped.upsolves, undefined);
  }
  g.upsolves = { 0: 'a' };
  const loaded = migrateSave(g);
  advanceWeek(loaded, plan);
  advanceWeek(g, { ...plan, upsolves: { 0: 'b' } });
  assert.deepEqual(loaded.player.notebook!.map(x => x.id), ['b']);
  assert.deepEqual(p.notebook!.map(x => x.id), ['a']);
  assert.ok(p.debug > loaded.player.debug && p.impl < loaded.player.impl);
  assert.equal(loaded.upsolves, undefined);
  assert.equal(g.upsolves, undefined);
});
