import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.ts';
import { newRun, actRun, problemView, perceivedAttempt, attemptInfo } from '../../src/core/contestSession.ts';
import { migrateSave } from '../../src/core/save.ts';
import type { LiveSession, Problem, Progress, Session, Skills } from '../../src/core/types.ts';

type Example = LiveSession & { st: Progress };

function example(): Example {
  const me = { skills: { dp: 65 } as Skills, speed: 80, debug: 100, impl: 80, stress: 0, form: 0 };
  const covers = [[], [0], [], [0, 1], [0, 1, 2, 3]];
  const subtasks = [10, 20, 20, 20, 30].map((points, j) => ({
    points, req: [20, 30, 35, 65, 75][j], covers: covers[j],
    dependencies: [[], [], [], [{ from: 1, insight: 6 }], [{ from: 3, insight: 4 }]][j],
  }));
  const run = newRun(me, [{ primary: 'dp', difficulty: 75, subtasks } as unknown as Problem], 600);
  const st = run.progress[0];
  st.read = true;
  st.belief = [{ id: 'dp', conf: 1 }];
  return { run, st, day: 0, noise: [[0.5]] } as unknown as Example;
}

// Use a fresh, fixed random stream for each submission.
function write(s: LiveSession, subtasks: number[], seed = 7) {
  assert.ok(actRun(s.run, { type: 'attempt', problem: 0, subtasks }, createRng(seed)));
}

test('direct solutions unlock the next step only, without modifying retry insight', () => {
  const s = example();
  write(s, [1]);
  assert.equal(s.st.score, 30);
  assert.deepEqual(s.st.implemented, [false, true, false, false, false]);
  const control = structuredClone(s);
  control.run.progress[0].implemented![1] = false;
  for (const estimate of [(x: Session) => perceivedAttempt(x, 0, [3]), (x: Session) => attemptInfo(x.run!, 0, [3])]) {
    const a = estimate(s)!;
    const b = estimate(control)!;
    assert.ok(a.p !== null && b.p !== null && a.p > b.p);
    assert.equal(estimate(s)!.gain, 20);
  }
  assert.ok(attemptInfo(s.run, 0, [3])!.minutes < attemptInfo(control.run, 0, [3])!.minutes);
  assert.equal(perceivedAttempt(s, 0, [3])!.minutes, null);
  const readyEstimate = (game: LiveSession) => {
    const copy = structuredClone(game);
    assert.ok(actRun(copy.run, { type: 'think', problem: 0, subtasks: [3], budget: 'all' }, createRng(7)));
    const minutes = perceivedAttempt(copy, 0, [3])!.minutes;
    assert.ok(minutes !== null);
    return minutes;
  };
  assert.ok(readyEstimate(s) < readyEstimate(control));
  assert.deepEqual(perceivedAttempt(s, 0, [2]), perceivedAttempt(control, 0, [2]));
  const before = JSON.stringify(s);
  assert.deepEqual(problemView(s, 0)!.subtasks![3].sources, [1]);
  perceivedAttempt(s, 0, [3]);
  assert.equal(JSON.stringify(s), before);
  write(s, [3]);
  assert.equal(s.st.score, 50);
  write(s, [4]);
  assert.equal(s.st.score, 100);
});

test('redundant picks earn points but no solution, independent picks earn both', () => {
  const s = example();
  write(s, [0, 4]);
  assert.equal(s.st.score, 100);
  assert.deepEqual(s.st.implemented, [false, false, false, false, true]);
  const pair = example();
  write(pair, [1, 2]);
  assert.deepEqual(pair.st.implemented, [false, true, true, false, false]);
});

test('a failed idea does not unlock reuse and a successful fix does', () => {
  const s = example();
  write(s, [3], 1);
  assert.ok(s.st.failed[3]);
  assert.ok(!s.st.implemented!.some(Boolean));
  for (const status of ['wa', 'tle'] as const) {
    const x = example();
    x.st.pending = [1];
    x.st.status = status;
    assert.ok(!x.st.implemented![1]);
    actRun(x.run, { type: status === 'wa' ? 'attempt' : 'optimize', problem: 0 }, createRng(7));
    assert.ok(x.st.implemented![1]);
    assert.equal(x.st.score, 30);
  }
});

test('an older mid-contest save retains scores without inferring implementations', () => {
  const s = example();
  write(s, [1]);
  delete s.st.implemented;
  for (const sub of s.run.problems[0].subtasks) delete sub.dependencies;
  const loaded = migrateSave({ version: 2, pendingContest: { run: s.run } }).pendingContest as LiveSession;
  assert.equal(problemView(loaded, 0)!.subtasks![1].implemented, false);
  write(loaded, [3]);
  assert.equal(loaded.run.progress[0].score, 50);
  assert.deepEqual(loaded.run.progress[0].implemented, [false, false, false, true, false]);
});
