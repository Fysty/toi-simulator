// The player's auto play (自動打完, headless play) decides only with what the
// player can see; NPCs keep the true-value greedy policy. 唬爛 works on any
// read, unfinished problem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, normal } from '../../src/core/rng.ts';
import { createPlayer } from '../../src/core/player.ts';
import { generateProblems, runApcs } from '../../src/core/contest.ts';
import { conceptLevel, implementationLevel, startApcs } from '../../src/core/contest/apcs.ts';
import {
  startContest,
  act,
  autoFinish,
  autoAction,
  playerAutoAction,
  newRun,
  actRun,
  canAct,
  estimatedDifficulty,
  simulateRun,
} from '../../src/core/contestSession.ts';
import { NOISE_READ } from '../../src/core/contest/rules.ts';
import { trueView } from '../../src/core/contest/sets.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';
import type { SeenSession, TopicId } from '../../src/core/types.ts';

const player = (seed = 1, level = 45) => {
  const p = createPlayer({ rng: createRng(seed) });
  for (const k of Object.keys(p.skills) as TopicId[]) p.skills[k] = level + ((k.length * 7) % 13);
  p.speed = level;
  p.debug = level;
  p.stress = 55; // above 50: the estimate's noise depends on stress too
  return p;
};

// The same session with different hidden truth: other true topics, every
// difficulty shifted by d, and the noise moved so the estimates stay the same.
// Everything the player can see (subtasks, points, covers, beliefs, estimates,
// own stats, clock) is unchanged.
function twin<S extends SeenSession>(s: S, d: number): S {
  const t = structuredClone(s);
  const run = t.run;
  run!.problems.forEach((pr, i) => {
    const before = estimatedDifficulty(t, i);
    pr.topics = (pr.topics ?? [{ id: pr.primary!, w: 1 }]).map((x) => ({
      id: TOPIC_IDS[(TOPIC_IDS.indexOf(x.id) + 3) % TOPIC_IDS.length],
      w: x.w,
    }));
    pr.difficulty += d;
    for (const sub of pr.subtasks) sub.req += d;
    if (before !== null) {
      const st = run!.progress[i];
      const sd = NOISE_READ / Math.sqrt(1 + (st.obs ?? 0)) + Math.max(0, run!.me.stress - 50) / 5;
      t.noise[t.day][i] -= d / sd;
      assert.ok(Math.abs(estimatedDifficulty(t, i)! - before) < 1e-9);
    }
  });
  return t;
}

test('the player policy never reads true topics or true difficulty', () => {
  let steps = 0;
  let npcDiffers = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    for (const id of ['toiPrelim', 'toi1', 'nhspc'] as const) {
      const rng = createRng(seed * 31 + id.length);
      const s = startContest(CONTESTS[id], player(seed), rng);
      let guard = 0;
      while (!s.finished && guard++ < 200) {
        const a = playerAutoAction(s);
        for (const d of [-15, 12]) {
          const t = twin(s, d);
          assert.deepEqual(playerAutoAction(t), a, `${id} seed ${seed} step ${guard} d ${d}`);
          if (JSON.stringify(autoAction(t.run!)) !== JSON.stringify(autoAction(s.run!))) npcDiffers++;
        }
        steps++;
        act(s, a, rng);
      }
    }
  }
  assert.ok(steps > 100, `${steps} decisions checked`);
  // The twins really differ: the true-value policy notices.
  assert.ok(npcDiffers > 10, `${npcDiffers}`);
});

test('auto-play tries the full solution first, rotates after a miss and never ranks untouched problems', () => {
  const rng = createRng(5);
  const s = startContest(CONTESTS.toi1, player(5, 0), rng);
  act(s, { type: 'read' }, rng);
  const run = s.run!;
  const first = { type: 'think', problem: 0, subtasks: [run.problems[0].subtasks.length - 1], budget: 15 } as const;
  assert.deepEqual(playerAutoAction(s), first);
  for (const st of run.progress) st.belief = [{ id: 'dp', conf: 1 }];
  assert.deepEqual(playerAutoAction(s), first);
  for (const sub of run.problems[0].subtasks) sub.req = 100;
  act(s, playerAutoAction(s), rng);
  assert.deepEqual(playerAutoAction(s), {
    type: 'think', problem: 1, subtasks: [run.problems[1].subtasks.length - 1], budget: 15,
  });
  autoFinish(s, rng);
  for (const day of s.days) {
    assert.ok(!day.run.events.some(e => ['hack', 'test', 'stuck'].includes(e.kind)));
    assert.ok(day.run.events.filter(e => e.kind === 'think').every(e => e.minutes! <= 15));
  }
});

test('autoFinish plays the player policy', () => {
  for (const seed of [1, 2, 3]) {
    const p = player(seed);
    const r1 = createRng(seed);
    const a = autoFinish(startContest(CONTESTS.toi1, p, r1), r1);
    const r2 = createRng(seed);
    const b = startContest(CONTESTS.toi1, p, r2);
    while (!b.finished) act(b, playerAutoAction(b), r2);
    assert.deepEqual(r1, r2);
    assert.deepEqual(a.days, b.days);
  }
});

test('NPCs keep the true-value greedy policy', () => {
  const problems = generateProblems(CONTESTS.toi1, createRng(9), 0);
  const e = { ...player(2, 50), form: 0 };
  const ent = { skills: { ...e.skills }, speed: e.speed, debug: e.debug, impl: e.impl, stress: 30, form: 0 };
  // simulateRun is autoAction on the true view, step by step.
  const r1 = createRng(4);
  const sum = simulateRun(ent, problems, 300, r1);
  const r2 = createRng(4);
  const run = newRun(ent, problems, 300);
  while (!run.over) {
    const a = autoAction(run);
    assert.deepEqual(autoAction(run, (i) => trueView(run.problems[i])), a);
    actRun(run, a, r2);
  }
  assert.deepEqual(r1, r2);
  assert.equal(sum.score, run.progress.reduce((x, p) => x + p.score, 0));
  // Neither policy hacks.
  assert.ok(!sum.events.some((ev) => ev.kind === 'hack'));
});

test('唬爛 is allowed right after reading, not before, not after finishing or hacking', () => {
  const rng = createRng(3);
  const problems = generateProblems(CONTESTS.toi1, rng, 0);
  const run = newRun({ ...player(1, 50), form: 0 }, problems, 300, 0, { track: true });
  assert.equal(canAct(run, { type: 'hack', problem: 0 }), false, 'unread');
  assert.equal(actRun(run, { type: 'hack', problem: 0 }, rng), false);
  actRun(run, { type: 'read', problem: 0 }, rng);
  const st = run.progress[0];
  assert.equal(st.status, 'idle');
  assert.ok(!st.failed.some(Boolean) && !st.stuck);
  assert.equal(canAct(run, { type: 'hack', problem: 0 }), true, 'fresh, read problem');
  assert.equal(canAct(run, { type: 'hack', problem: 1 }), false, 'other problem still unread');
  assert.equal(actRun(run, { type: 'hack', problem: 0 }, rng), true);
  assert.equal(st.hacked, true);
  assert.equal(canAct(run, { type: 'hack', problem: 0 }), false, 'already hacked');
  // A hack still ends real work on the problem.
  assert.equal(canAct(run, { type: 'attempt', problem: 0 }), false);
  assert.equal(canAct(run, { type: 'attempt', problem: 0, subtasks: [0] }), false);
  assert.equal(canAct(run, { type: 'test', problem: 0 }), false);
  // A finished problem cannot be hacked.
  actRun(run, { type: 'read', problem: 1 }, rng);
  run.progress[1].solved.fill(true);
  assert.equal(canAct(run, { type: 'hack', problem: 1 }), false, 'finished');
});

test('APCS: the player policy never reads true topics or true difficulty', () => {
  let steps = 0;
  let npcDiffers = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const rng = createRng(seed * 17);
    const s = startApcs(player(seed, 20 + seed * 5), rng);
    let guard = 0;
    while (!s.run.over && guard++ < 200) {
      const a = playerAutoAction(s);
      for (const d of [-15, 12]) {
        const t = twin(s, d);
        assert.deepEqual(playerAutoAction(t), a, `APCS seed ${seed} step ${guard} d ${d}`);
        if (JSON.stringify(autoAction(t.run)) !== JSON.stringify(autoAction(s.run))) npcDiffers++;
      }
      steps++;
      actRun(s.run, a, rng);
    }
    assert.ok(s.run.over);
  }
  assert.ok(steps > 40, `${steps} decisions checked`);
  assert.ok(npcDiffers > 5, `${npcDiffers}`);
});

test('APCS level three is accessible earlier, with the same upper cutoffs', () => {
  assert.deepEqual([49, 50, 129, 130, 249, 250, 349, 350].map(implementationLevel), [1, 2, 2, 3, 3, 4, 4, 5]);
  assert.deepEqual([7, 8, 13, 14, 39, 40, 54, 55].map(conceptLevel), [1, 2, 2, 3, 3, 4, 4, 5]);
});

test('practising the basics makes the opening APCS problems easier without changing the rest of the paper', () => {
  const p = createPlayer({ rng: createRng(10) });
  const paper = () => startApcs(p, createRng(17)).run.problems;
  const novice = paper();
  p.skills.ds = p.skills.greedy = p.skills.math = 10;
  const prepared = paper();
  assert.deepEqual(prepared.slice(2), novice.slice(2));
  for (const i of [0, 1]) {
    assert.ok(prepared[i].difficulty < novice[i].difficulty);
    assert.deepEqual(prepared[i].topics, novice[i].topics);
    prepared[i].subtasks.forEach((sub, j) => {
      assert.ok(sub.req < novice[i].subtasks[j].req);
      assert.equal(sub.points, novice[i].subtasks[j].points);
    });
  }
  p.skills.ds = p.skills.greedy = p.skills.math = 80;
  assert.deepEqual(paper(), prepared, 'basic familiarity is capped');
});

test('runApcs plays the player policy on the APCS session', () => {
  for (const seed of [1, 2, 3]) {
    const p = player(seed);
    const r1 = createRng(seed);
    const a = runApcs(p, r1);
    const r2 = createRng(seed);
    const s = startApcs(p, r2);
    while (!s.run.over) actRun(s.run, playerAutoAction(s), r2);
    assert.equal(a.implScore, s.run.progress.reduce((x, q) => x + q.score, 0));
    // Only the concept-test roll is left on r1.
    normal(r2, 0, 5);
    assert.deepEqual(r1, r2);
  }
});
