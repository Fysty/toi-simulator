// Retrying failed subtasks (user's notes: 「感覺想不到卡住直接啥事不能做太苦了」):
// a failed idea is never a dead end. Insight accumulates on failed tries, time
// away gives fresh eyes, and `stuck` is display-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.ts';
import { createPlayer } from '../../src/core/player.ts';
import { generateProblems } from '../../src/core/contest.ts';
import { migrateSession } from '../../src/core/save.ts';
import {
  startContest,
  act,
  autoFinish,
  autoAction,
  finalizeContest,
  newRun,
  actRun,
  canAct,
  problemView,
  perceivedAttempt,
  attemptInfo,
  freshEyes,
  retryBonus,
  INSIGHT_FAIL,
  INSIGHT_CAP,
  FRESH_RATE,
  FRESH_CAP,
} from '../../src/core/contestSession.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import type { Session, TopicId } from '../../src/core/types.ts';

const entity = (level: number) => {
  const p = createPlayer({ rng: createRng(1) });
  for (const k of Object.keys(p.skills) as TopicId[]) p.skills[k] = level;
  return { skills: { ...p.skills }, speed: level, debug: level, impl: level, stress: 0, form: 0 };
};

// A read run where problem 0's brute force fails for sure (hopeless entity).
function failedRun(level = -100, duration = 100000, seed = 3) {
  const rng = createRng(seed);
  const run = newRun(entity(level), generateProblems(CONTESTS.toi1, rng), duration);
  actRun(run, { type: 'read' }, rng);
  return { run, rng };
}

test('a failed subtask can be attempted again', () => {
  const { run, rng } = failedRun();
  const st = run.progress[0];
  actRun(run, { type: 'attempt', problem: 0, subtasks: [0] }, rng);
  assert.equal(st.failed[0], true);
  assert.ok(canAct(run, { type: 'attempt', problem: 0, subtasks: [0] }));
  assert.ok(canAct(run, { type: 'attempt', problem: 0 }), 'stuck blocks nothing');
  const n = run.events.length;
  assert.ok(actRun(run, { type: 'attempt', problem: 0, subtasks: [0] }, rng));
  const ev = run.events.slice(n).find((e) => e.kind === 'stuck');
  assert.equal(ev!.retry, true);
  // Solved subtasks still can't be chosen; hacking still ends real work.
  st.solved[1] = true;
  assert.equal(canAct(run, { type: 'attempt', problem: 0, subtasks: [1] }), false);
  actRun(run, { type: 'hack', problem: 0 }, rng);
  assert.equal(canAct(run, { type: 'attempt', problem: 0, subtasks: [0] }), false);
  assert.equal(canAct(run, { type: 'attempt', problem: 0 }), false);
});

test('insight accumulates on each failed try and is capped', () => {
  const { run, rng } = failedRun();
  const st = run.progress[0];
  let prev = 0;
  for (let k = 1; k <= 6; k++) {
    actRun(run, { type: 'attempt', problem: 0, subtasks: [0] }, rng);
    assert.equal(st.insight[0], Math.min(INSIGHT_CAP, k * INSIGHT_FAIL));
    assert.ok(st.insight[0] >= prev);
    prev = st.insight[0];
  }
  assert.equal(st.insight[0], INSIGHT_CAP);
  // Related subtasks (anything covering the brute force) learn a little too.
  const last = run.problems[0].subtasks.length - 1;
  assert.ok(st.insight[last] > 0 && st.insight[last] <= INSIGHT_CAP);
  const v = problemView({ run, noise: [[0]], day: 0 } as unknown as Session, 0);
  assert.equal(v!.subtasks![0].insight, 1);
  assert.ok(v!.subtasks!.every((x) => x.insight >= 0 && x.insight <= 1));
});

test('fresh eyes is 0 right after failing and grows with time away, capped', () => {
  const { run, rng } = failedRun();
  const st = run.progress[0];
  actRun(run, { type: 'attempt', problem: 0, subtasks: [0] }, rng);
  assert.equal(freshEyes(st, 0, run.t), 0);
  assert.equal(retryBonus(st, 0, run.t), st.insight[0]);
  const t0 = run.t;
  actRun(run, { type: 'rest' }, rng);
  const f1 = freshEyes(st, 0, run.t);
  assert.ok(f1 > 0);
  assert.ok(Math.abs(f1 - (run.t - t0) / FRESH_RATE) < 0.01);
  actRun(run, { type: 'rest' }, rng);
  assert.ok(freshEyes(st, 0, run.t) > f1);
  assert.equal(freshEyes(st, 0, t0 + 10 * FRESH_RATE * FRESH_CAP), FRESH_CAP);
  // Never failed: no fresh-eyes bonus.
  assert.equal(freshEyes(run.progress[1], 0, run.t), 0);
  // Retrying immediately adds stress; after a break it doesn't.
  const s0 = run.me.stress;
  actRun(run, { type: 'attempt', problem: 0, subtasks: [0] }, rng); // fresh eyes > 1 now
  const calm = run.me.stress - s0;
  const s1 = run.me.stress;
  actRun(run, { type: 'attempt', problem: 0, subtasks: [0] }, rng); // right away
  assert.ok(run.me.stress - s1 > calm);
});

test('a retry has at least the first-try chance in the same state', () => {
  let checked = 0;
  for (let seed = 0; seed < 400 && checked < 10; seed++) {
    const rng = createRng(seed);
    const run = newRun(entity(45), generateProblems(CONTESTS.toi1, rng), 100000);
    actRun(run, { type: 'read' }, rng);
    const last = run.problems[0].subtasks.length - 1;
    const first = attemptInfo(run, 0, [last]);
    actRun(run, { type: 'attempt', problem: 0, subtasks: [last] }, rng);
    if (!run.progress[0].failed[last]) continue;
    const again = attemptInfo(run, 0, [last]);
    assert.ok(again!.retry);
    assert.ok(again!.p >= first!.p, `${again!.p} < ${first!.p}`);
    assert.ok(again!.p > first!.p, 'insight helps');
    actRun(run, { type: 'rest' }, rng);
    actRun(run, { type: 'rest' }, rng);
    assert.ok(attemptInfo(run, 0, [last])!.p > again!.p, 'fresh eyes help');
    checked++;
  }
  assert.ok(checked >= 5, `checked ${checked}`);
});

test('perceivedAttempt reports retries and their bonus', () => {
  const rng = createRng(5);
  const s = startContest(CONTESTS.toi1, { ...createPlayer({ rng: createRng(5) }), stress: 0 }, rng);
  act(s, { type: 'read' }, rng);
  const st = s.run!.progress[0];
  act(s, { type: 'think', problem: 0, subtasks: [0], budget: 5 }, rng);
  const before = perceivedAttempt(s, 0, [0]);
  assert.equal(before!.retry, false);
  assert.equal(before!.bonus, 0);
  st.failed[0] = true;
  st.failedAt[0] = s.run!.t - 3 * FRESH_RATE;
  st.insight[0] = 5;
  const after = perceivedAttempt(s, 0, [0]);
  assert.equal(after!.retry, true);
  assert.equal(after!.bonus, 8);
  assert.ok(after!.p !== null && before!.p !== null && after!.p >= before!.p);
});

test('a successful retry logs ac with retry: true', () => {
  for (let seed = 0; seed < 50; seed++) {
    const rng = createRng(seed);
    const run = newRun(entity(60), generateProblems(CONTESTS.regional, rng), 100000);
    actRun(run, { type: 'read' }, rng);
    run.progress[0].failed[0] = true;
    run.progress[0].failedAt[0] = 0;
    actRun(run, { type: 'attempt', problem: 0, subtasks: [0] }, rng);
    const ac = run.events.find((e) => e.kind === 'ac');
    if (!ac) continue;
    assert.equal(ac.retry, true);
    assert.equal(run.progress[0].failed[0], false);
    return;
  }
  assert.fail('no AC in 50 tries');
});

test('the greedy policy retries failed subtasks when it is worth it', () => {
  const rng = createRng(11);
  const run = newRun(entity(70), generateProblems(CONTESTS.regional, rng), 180);
  actRun(run, { type: 'read' }, rng);
  // Everything but problem 0 is done; problem 0 has failed everywhere.
  run.progress.forEach((st, i) => {
    if (i === 0) {
      st.failed = st.failed.map(() => true);
      st.failedAt = st.failedAt.map(() => 0);
      st.stuck = true;
    } else st.solved = st.solved.map(() => true);
  });
  run.t = 60;
  const a = autoAction(run);
  assert.equal(a!.type, 'attempt');
  assert.equal(a!.problem, 0);
});

test('a player who only ever retries still cannot exceed the time limit', () => {
  for (let seed = 0; seed < 20; seed++) {
    const { run, rng } = failedRun(10, 240, seed);
    let steps = 0;
    while (!run.over) {
      const st = run.progress[0];
      const j = st.solved.findIndex((x, k) => !x && st.failed[k]);
      const S = [j >= 0 ? j : st.solved.findIndex((x) => !x)];
      if (S[0] < 0 || !canAct(run, { type: 'attempt', problem: 0, subtasks: S })) break;
      actRun(run, { type: 'attempt', problem: 0, subtasks: S }, rng);
      assert.ok(run.t <= run.duration);
      assert.ok(++steps < 500);
    }
    assert.ok(run.t <= run.duration);
  }
});

test('an old session without insight fields is migrated on load and plays', () => {
  const rng = createRng(12);
  const p = createPlayer({ rng: createRng(12) });
  for (const k of Object.keys(p.skills) as TopicId[]) p.skills[k] = 50;
  const s = startContest(CONTESTS.toi1, p, rng);
  act(s, { type: 'read' }, rng);
  for (let k = 0; k < 3; k++) act(s, { type: 'attempt', problem: 0 }, rng);
  assert.equal(s.day, 0);
  const old = JSON.parse(JSON.stringify(s));
  for (const st of old.run.progress) {
    delete st.insight;
    delete st.failedAt;
  }
  migrateSession(old);
  const v = problemView(old, 0);
  assert.ok(v!.subtasks!.every((x) => x.insight === 0));
  assert.ok(perceivedAttempt(old, 0));
  canAct(old.run, { type: 'attempt', problem: 0, subtasks: [0] });
  assert.ok(Array.isArray(old.run.progress[0].insight));
  autoFinish(old, rng);
  assert.ok(finalizeContest(old).score >= 0);
});
