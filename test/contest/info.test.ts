// Information in contests: reading, hidden topics and beliefs, subtask sets
// with coverage, partial failure, timed contest-day events, old saves.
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
  finalizeContest,
  newRun,
  actRun,
  canAct,
  problemView,
  perceivedAttempt,
  attemptInfo,
  coverClosure,
  readMinutes,
} from '../../src/core/contestSession.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { CONTEST_DAY_EVENTS } from '../../src/data/contestDayEvents.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';
import type { ContestId, Session, Subtask, TopicId } from '../../src/core/types.ts';

const player = (seed = 1, level = 50) => {
  const p = createPlayer({ rng: createRng(seed) });
  for (const k of Object.keys(p.skills) as TopicId[]) p.skills[k] = level;
  p.speed = level;
  p.debug = level;
  p.stress = 20;
  return p;
};
const entity = (level: number) => {
  const p = player(1, level);
  return { skills: { ...p.skills }, speed: p.speed, debug: p.debug, impl: p.impl, stress: 0, form: 0 };
};

test('unread problems expose nothing but label and title', () => {
  const rng = createRng(1);
  const s = startContest(CONTESTS.toi1, player(), rng);
  s.run!.problems.forEach((pr, i) => {
    const v = problemView(s, i);
    assert.equal(v!.read, false);
    assert.equal(v!.subtasks, null);
    assert.equal(v!.difficultyEst, null);
    assert.deepEqual(v!.belief, []);
    assert.equal(v!.label, pr.label);
    const json = JSON.stringify(v);
    for (const id of TOPIC_IDS) assert.ok(!json.includes(`"${id}"`), id);
    assert.equal(perceivedAttempt(s, i), null);
    assert.equal(perceivedAttempt(s, i, [0]), null);
    assert.equal(canAct(s.run, { type: 'attempt', problem: i }), false);
    assert.equal(canAct(s.run, { type: 'test', problem: i }), false);
    assert.equal(canAct(s.run, { type: 'read', problem: i }), true);
  });
  assert.equal(act(s, { type: 'attempt', problem: 0, subtasks: [0] }, rng), false);
});

test('reading one problem reveals its subtasks; bulk read is cheaper per problem', () => {
  const rng = createRng(2);
  const s = startContest(CONTESTS.toi1, player(), rng);
  const n = s.run!.problems.length;
  assert.ok(readMinutes(s.run!) / n < readMinutes(s.run!, 0));
  const t = s.run!.t;
  assert.ok(act(s, { type: 'read', problem: 1 }, rng));
  assert.ok(Math.abs(s.run!.t - t - readMinutes(s.run!, 1)) < 1e-9);
  const v = problemView(s, 1);
  const pr = s.run!.problems[1];
  assert.equal(v!.read, true);
  assert.deepEqual(v!.subtasks.map((x) => x.points), pr.subtasks.map((x) => x.points));
  assert.deepEqual(v!.subtasks.map((x) => x.covers), pr.subtasks.map((x) => x.covers));
  assert.equal(v!.difficultyEst, null);
  assert.ok(v!.belief.length >= 1 && v!.belief.every((b) => b.conf > 0 && b.conf <= 1));
  assert.equal(problemView(s, 0)!.read, false);
  assert.equal(canAct(s.run, { type: 'read', problem: 1 }), false);
  const p = perceivedAttempt(s, 1, [pr.subtasks.length - 1]);
  assert.equal(p!.kind, 'attempt');
  assert.equal(p!.gain, 100);
  assert.equal(p!.minutes, null);
  assert.equal(p!.p, null);
  // Bulk read reads the rest.
  assert.ok(act(s, { type: 'read' }, rng));
  assert.ok(s.run!.progress.every((x) => x.read));
  assert.equal(canAct(s.run, { type: 'read' }), false);
});

test('the gut feeling uses believed topics, not the true ones', () => {
  const rng = createRng(3);
  const p = player(3, 30);
  p.skills.dp = 90;
  p.skills.geometry = 0;
  const s = startContest(CONTESTS.nhspc, p, rng);
  act(s, { type: 'read', problem: 2 }, rng);
  act(s, { type: 'think', problem: 2, subtasks: [1], budget: 5 }, rng);
  const before = perceivedAttempt(s, 2, [0]);
  assert.equal(typeof before!.p, 'number');
  s.run!.problems[2].topics = [{ id: 'geometry', w: 1 }]; // the truth changes; the belief doesn't
  assert.deepEqual(perceivedAttempt(s, 2, [0]), before);
  assert.notEqual(attemptInfo(s.run!, 2, [0])!.p, undefined);
});

test('belief accuracy improves with work on the problem', () => {
  const rng = createRng(4);
  const N = 6;
  const trueConf = new Array(N + 1).fill(0);
  const wrongConf = new Array(N + 1).fill(0);
  let count = 0;
  for (let k = 0; k < 150; k++) {
    const run = newRun(entity(40), generateProblems(CONTESTS.toi1, rng), 100000, 0, { track: true });
    actRun(run, { type: 'read', problem: 0 }, rng);
    const truth = new Set(run.problems[0].topics!.map((t) => t.id));
    const snap = (step: number) => {
      const b = run.progress[0].belief;
      for (const id of truth) trueConf[step] += (b.find((x) => x.id === id)?.conf ?? 0) / truth.size;
      wrongConf[step] += b.filter((x) => !truth.has(x.id)).reduce((a, x) => a + x.conf, 0);
    };
    snap(0);
    for (let step = 1; step <= N; step++) {
      assert.ok(actRun(run, { type: 'test', problem: 0, subtasks: [0] }, rng));
      snap(step);
    }
    count++;
  }
  const t = trueConf.map((x) => x / count);
  const w = wrongConf.map((x) => x / count);
  assert.ok(t[0] < 0.85, `the first impression is unsure: ${t[0]}`);
  assert.ok(w[0] > 0.3, `the first impression has wrong guesses: ${w[0]}`);
  assert.ok(t[N] > t[0] + 0.15, `true topics: ${t.join()}`);
  assert.ok(w[N] < w[0] * 0.6, `wrong topics: ${w.join()}`);
});

test('subtask coverage: transitively closed, lower-index only, the last covers all', () => {
  let special = 0;
  for (const id of Object.keys(CONTESTS)) {
    for (let seed = 0; seed < 30; seed++) {
      for (const pr of generateProblems(CONTESTS[id as ContestId], createRng(seed))) {
        const k = pr.subtasks.length;
        pr.subtasks.forEach((sub, j) => {
          assert.ok(Array.isArray(sub.covers));
          assert.ok(sub.covers.every((c) => c < j && c >= 0), `${id} ${j} ${sub.covers.join()}`);
          for (const c of sub.covers) for (const d of pr.subtasks[c].covers) assert.ok(sub.covers.includes(d));
          if (j > 0 && j < k - 1 && !sub.covers.includes(0)) special++;
        });
        assert.deepEqual(pr.subtasks[k - 1].covers, Array.from({ length: k - 1 }, (_, j) => j));
        assert.deepEqual(coverClosure(pr, [k - 1]), Array.from({ length: k }, (_, j) => j));
      }
    }
  }
  assert.ok(special > 0, 'some special-case subtasks exist');
});

test('a set attempt solves the whole closure on AC', () => {
  const rng = createRng(5);
  let checked = 0;
  for (let k = 0; k < 200 && checked < 30; k++) {
    const run = newRun(entity(200), generateProblems(CONTESTS.toi1, rng), 100000);
    actRun(run, { type: 'read' }, rng);
    const pr = run.problems[0];
    const j = pr.subtasks.findIndex((x, idx) => idx < pr.subtasks.length - 1 && x.covers.length > 0);
    if (j < 0) continue;
    const S = [j];
    const info = attemptInfo(run, 0, S);
    assert.equal(info!.gain, coverClosure(pr, S).reduce((a, c) => a + pr.subtasks[c].points, 0));
    actRun(run, { type: 'attempt', problem: 0, subtasks: S }, rng);
    const st = run.progress[0];
    if (st.status !== 'idle') continue; // WA/TLE: pending is the set
    const closure = new Set(coverClosure(pr, S));
    st.solved.forEach((x, idx) => assert.equal(x, closure.has(idx), `${idx}`));
    assert.equal(st.score, info!.gain);
    checked++;
  }
  assert.ok(checked >= 10, `checked ${checked}`);
  // WA keeps the set as pending; debugging resubmits it.
  const run = newRun({ ...entity(200), debug: 0, stress: 100 }, generateProblems(CONTESTS.toi1, createRng(6)), 100000);
  actRun(run, { type: 'read' }, rng);
  const last = run.problems[0].subtasks.length - 1;
  for (let k = 0; k < 50 && run.progress[0].status === 'idle' && !run.progress[0].solved[last]; k++) {
    actRun(run, { type: 'attempt', problem: 0, subtasks: [last] }, rng);
  }
  const st = run.progress[0];
  if (st.status !== 'idle') {
    assert.deepEqual(st.pending, [last]);
    assert.deepEqual(problemView({ run, noise: [[0]], day: 0 } as unknown as Session, 0)!.pending, [last]);
  }
});

test('a failed idea marks only part of a problem', () => {
  const rng = createRng(7);
  let checked = 0;
  for (let k = 0; k < 300 && checked < 10; k++) {
    const run = newRun(entity(0), generateProblems(CONTESTS.toi1, rng), 100000);
    actRun(run, { type: 'read' }, rng);
    const pr = run.problems[0];
    const n = pr.subtasks.length;
    const j = pr.subtasks.findIndex((x, idx) => idx > 0 && idx < n - 1 && x.covers.length === 0);
    if (j < 0) continue;
    actRun(run, { type: 'attempt', problem: 0, subtasks: [j] }, rng);
    const st = run.progress[0];
    if (!st.failed[j]) continue; // the idea came anyway
    assert.equal(st.failed[n - 1], true, 'the full solution covers it, so it fails too');
    assert.equal(st.failed[0], false, 'the brute force is still open');
    assert.equal(st.stuck, false);
    assert.ok(canAct(run, { type: 'attempt', problem: 0, subtasks: [0] }));
    assert.ok(canAct(run, { type: 'attempt', problem: 0, subtasks: [j] }), 'a failed subtask can be retried');
    assert.ok(canAct(run, { type: 'hack', problem: 0 }));
    assert.ok(run.events.some((e) => e.kind === 'stuck' && e.failed!.includes(j)));
    checked++;
  }
  assert.ok(checked >= 5, `checked ${checked}`);
  // Failing the brute force (covered by every chain step) leaves only special cases.
  const run = newRun(entity(-100), generateProblems(CONTESTS.toi1, createRng(8)), 100000);
  actRun(run, { type: 'read' }, rng);
  const st = run.progress[0];
  for (let k = 0; k < 20 && !st.stuck; k++) {
    const open = st.solved.map((x, j) => (x || st.failed[j] ? -1 : j)).filter((j) => j >= 0);
    actRun(run, { type: 'attempt', problem: 0, subtasks: [open[0]] }, rng);
  }
  assert.equal(st.stuck, true);
  assert.ok(st.failed.every((x, j) => x || st.solved[j]));
  // Stuck is display-only: the problem can still be rethought.
  assert.ok(canAct(run, { type: 'attempt', problem: 0 }));
});

test('mid-contest events fire when the clock gets there', () => {
  const ghost = CONTEST_DAY_EVENTS.find((e) => e.id === 'ghost_bug')!;
  assert.ok(Array.isArray(ghost.at) && ghost.at[0] >= 50);
  for (const id of ['late_start', 'alarm', 'coffee', 'hsr_delay', 'teammates_cheer'] as const) {
    const e = CONTEST_DAY_EVENTS.find((x) => x.id === id);
    if (e) assert.ok(!e.at, id);
  }
  // Injected event: logged at its minute, extends the day.
  const rng = createRng(9);
  const run = newRun(entity(40), generateProblems(CONTESTS.toi1, rng), 240, 0, { event: { ...ghost, at: 70 } });
  while (!run.over && run.t < 60) actRun(run, { type: 'rest' }, rng);
  assert.ok(!run.events.some((e) => e.kind === 'event'));
  assert.equal(run.duration, 240);
  while (!run.over && run.t < 100) actRun(run, { type: 'rest' }, rng);
  const ev = run.events.find((e) => e.kind === 'event');
  assert.equal(ev!.t, 70);
  assert.equal(run.duration, 240 + ghost.extraMinutes!);
  // In real sessions ghost_bug never shows up before minute 50.
  let seen = 0;
  for (let seed = 0; seed < 3000 && seen < 4; seed++) {
    const r = createRng(seed);
    const s = startContest(CONTESTS.toi2, player(seed), r);
    if (s.dayEvent?.id !== 'ghost_bug') continue;
    seen++;
    assert.ok(s.dayEvent.at! >= 50);
    assert.equal(s.run!.duration, CONTESTS.toi2.duration);
    assert.equal(s.durations[0], CONTESTS.toi2.duration + ghost.extraMinutes!, 'NPCs had the extra time');
    autoFinish(s, r);
    for (const e of s.days[0].run.events) if (e.kind === 'event') assert.ok(e.t >= 50, `t=${e.t}`);
    finalizeContest(s);
  }
  assert.ok(seen > 0);
});

test('an old-format session (subtasks in order, `next`) is migrated on load and plays', () => {
  const rng = createRng(10);
  const s = startContest(CONTESTS.toi1, player(), rng);
  act(s, { type: 'read' }, rng);
  for (let k = 0; k < 4; k++) act(s, { type: 'attempt', problem: 0 }, rng);
  // Turn it into the old shape.
  const old = JSON.parse(JSON.stringify(s));
  delete old.v;
  delete old.run.v;
  delete old.run.track;
  delete old.run.dayEvent;
  old.run.readAll = true;
  for (const ps of [...old.problemsByDay, old.run.problems]) for (const pr of ps) for (const sub of pr.subtasks) delete sub.covers;
  for (const st of old.run.progress) {
    const next = st.solved.findIndex((x: boolean) => !x);
    st.next = next < 0 ? st.solved.length : next;
    for (const k of ['solved', 'failed', 'read', 'pending', 'belief', 'ev', 'obs'] as const) delete st[k];
  }
  migrateSession(old);
  const v = problemView(old, 0);
  assert.equal(v!.read, true);
  assert.equal(v!.subtasks.filter((x) => x.solved).length, old.run.progress[0].solved.filter(Boolean).length);
  assert.ok(old.run.problems[0].subtasks.every((x: Subtask, j: number) => x.covers.length === j));
  perceivedAttempt(old, 1);
  canAct(old.run, { type: 'attempt', problem: 1 });
  autoFinish(old, rng);
  const r = finalizeContest(old);
  assert.ok(r.score >= 0);
});
