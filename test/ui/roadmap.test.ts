// The roadmap says the same as the rules, in every week of whole games.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeAutoPlanner } from '../../src/core/autoplay.ts';
import { weekInfo } from '../../src/core/calendar.ts';
import { advanceWeek, newGame } from '../../src/core/game.ts';
import { isEligible } from '../../src/core/game/schedule.ts';
import type { GameState } from '../../src/core/types.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { roadmap, type StopStatus } from '../../src/ui/roadmap.ts';

const seen = new Set<StopStatus>();
function check(g: GameState) {
  if (g.ending) return;
  const { year, grade } = weekInfo(g.week);
  for (const stop of roadmap(g)) {
    const where = `${stop.id} in week ${g.week}: ${stop.status}`;
    seen.add(stop.status);
    const ev = SCHEDULE.find((e) => e.type === 'contest' && e.id === stop.id)!;
    assert.equal(stop.conditions.some((c) => c.state === 'met'), isEligible({ ...g.player, grade }, ev, year), where);
    const over = stop.dates.week < g.week;
    if (stop.status === 'ready' || stop.status === 'locked') assert.ok(!over, where);
    if (stop.status === 'done') assert.ok(over && stop.result, where);
    if (stop.status === 'live') assert.ok(g.roundContest || g.pendingContest, where);
  }
}

test('conditions agree with who the rules let in; what is given up on never comes back', () => {
  for (const persona of ['grinder', 'balanced']) {
    for (let seed = 1; seed <= 6; seed++) {
      const g = newGame({ seed, backgroundId: seed % 2 ? 'early_coder' : 'ordinary' });
      if (seed % 3 === 0) for (const id of Object.keys(g.player.skills) as (keyof typeof g.player.skills)[]) g.player.skills[id] = 90;
      const plan = makeAutoPlanner(persona);
      let closed = new Set<string>();
      while (!g.ending) {
        const { year } = weekInfo(g.week);
        check(g);
        const now = new Set(roadmap(g).filter((s) => s.status === 'closed').map((s) => `${year}:${s.id}`));
        for (const id of closed) if (id.startsWith(`${year}:`)) assert.ok(now.has(id), `${id} came back in week ${g.week}`);
        closed = now;
        advanceWeek(g, plan(g));
      }
    }
  }
  for (const s of ['live', 'done', 'skipped', 'ready', 'locked', 'closed'] as const) assert.ok(seen.has(s), `never seen: ${s}`);
});

test('a contest waiting to be entered is going on', () => {
  const g = newGame({ seed: 5 });
  while (!g.pendingContest) advanceWeek(g, { plan: ['rest'], focus: 'math' }, { interactiveContests: true });
  assert.equal(roadmap(g)[0].status, 'live');
  assert.equal(roadmap(g)[1].status, 'locked');
});
