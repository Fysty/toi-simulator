import assert from 'node:assert/strict';
import test from 'node:test';
import { createRng } from '../../src/core/rng.ts';
import { compactEvent, formatEvent, localizer } from '../../src/core/history.ts';
import {
  actRun, attemptInfo, canAct, estimatedDifficulty, newRun, perceivedAttempt, playerAutoAction, problemView,
} from '../../src/core/contestSession.ts';
import type { Action, DayEvent, Problem, Session, Skills, ThinkBudget } from '../../src/core/types.ts';

function example(req = 90, event?: DayEvent) {
  const me = { skills: { dp: 50 } as Skills, speed: 60, debug: 60, impl: 50, form: 0, stress: 30 };
  const pr: Problem = {
    label: 'A', name: { zh: '背包', en: 'Knapsack' }, day: 0, primary: 'dp', difficulty: req,
    subtasks: [
      { points: 20, req: 5, brute: false, covers: [] },
      { points: 80, req, brute: false, covers: [0], dependencies: [{ from: 0, insight: 8 }] },
    ],
  };
  const run = newRun(me, [pr], 300, 0, { track: true, event });
  const rng = createRng(19);
  const s = { run, day: 0, noise: [[1]] } as Session;
  const play = (action: Action) => assert.ok(actRun(run, action, rng), JSON.stringify(action));
  const think = (budget: ThinkBudget, ...subtasks: number[]) => play({ type: 'think', problem: 0, subtasks, budget });
  return { run, rng, s, st: run.progress[0], pr, play, think };
}

const read: Action = { type: 'read' };
const write: Action = { type: 'write', problem: 0, subtasks: [1] };
const submit: Action = { type: 'attempt', problem: 0 };

test('thinking needs valid unsolved targets, a read problem and a real preset', () => {
  const { run, rng, play } = example();
  const action: Action = { ...write, type: 'think', budget: 5 };
  assert.equal(canAct(run, action), false);
  play(read);
  const before = structuredClone({ run, rng });
  for (const invalid of [write, { ...action, budget: undefined }, { ...action, budget: 8 as ThinkBudget },
    { ...action, subtasks: [] }, { ...action, subtasks: [2] }, { ...action, problem: -1 }]) {
    assert.equal(actRun(run, invalid, rng), false);
  }
  assert.deepEqual({ run, rng }, before);
  assert.equal(canAct(run, action), true);
  play({ type: 'hack', problem: 0 });
  assert.equal(canAct(run, action), false);
});

test('splitting a budget or adding covered ticks gives no extra progress, observations or rolls', () => {
  const event = { at: 11, id: 'delay', zh: '延遲', en: 'Delay', minutesLost: 4, stress: 18 };
  const a = example(90, event);
  const b = example(90, event);
  for (const x of [a, b]) {
    x.pr.subtasks[0].req = 85;
    x.play(read);
  }
  assert.equal(estimatedDifficulty(a.s, 0), null);
  a.think(15, 1);
  b.think(5, 1, 0);
  b.think(5, 1);
  b.think(5, 0, 1);
  assert.equal(a.st.thinking!.minutes, 15);
  assert.equal(a.run.t, b.run.t);
  assert.equal(a.run.t, a.run.events[0].t + 15 + 4);
  assert.equal(a.run.events.filter(e => e.kind === 'event').length, 1);
  assert.deepEqual(a.st, b.st);
  assert.deepEqual(a.rng, b.rng);
  assert.ok(estimatedDifficulty(a.s, 0)! < a.pr.difficulty + 5);
  assert.doesNotMatch(JSON.stringify(problemView(a.s, 0)), /remaining|total|req|threshold/);
  assert.equal(playerAutoAction(a.s)?.type, 'end');
});

test('an early partial solution survives a break and a reload. Coding it does not erase the full idea', () => {
  const { run, s, st, rng, play, think } = example(70);
  play(read);
  think(30, 1);
  const partial = { ...write, subtasks: [0] };
  assert.equal(canAct(run, write), false);
  assert.ok(canAct(run, partial));
  assert.equal(perceivedAttempt(s, 0, [0])?.idea, 'ready');
  assert.ok(perceivedAttempt(s, 0, [0])!.minutes! > 0);
  assert.equal(perceivedAttempt(s, 0, [1])!.minutes, null);
  assert.equal(perceivedAttempt(s, 0, [0, 1])!.minutes, null);
  assert.equal(run.events.at(-1)!.idea, 'ready');
  assert.ok(run.events.at(-1)!.minutes! < 30);
  assert.equal(st.score, 0);
  const remaining = st.thinking!.ideas[1]!.remaining;
  play({ type: 'rest' });
  const copy = JSON.parse(JSON.stringify({ run, rng }));
  play(partial);
  assert.ok(actRun(copy.run, partial, copy.rng));
  assert.deepEqual(copy, { run, rng });
  assert.equal(st.thinking!.ideas[1]!.remaining, remaining);
  assert.ok(st.draft);
  assert.equal(run.lastSubmit, null);
  assert.equal(canAct(run, { ...write, type: 'think', budget: 5 }), false);
  st.draft.verdict = { kind: 'ac' };
  play(submit);
  assert.equal(st.score, 20);
  assert.deepEqual(st.implemented, [true, false]);
  const control = structuredClone(run);
  control.progress[0].implemented![0] = false;
  assert.ok(actRun(control, { ...write, type: 'think', budget: 5 }, structuredClone(rng)));
  think(5, 1);
  assert.ok(st.thinking!.ideas[1]!.remaining < control.progress[0].thinking!.ideas[1]!.remaining);
});

test('skill changes the stopping time. A solution can be simplified once and never rerolls during coding', () => {
  const fast = example(10);
  const slow = example(53);
  for (const x of [fast, slow]) {
    x.pr.subtasks[1].covers = [];
    x.play(read);
    x.think('all', 1);
    assert.ok(canAct(x.run, write));
  }
  assert.ok(fast.run.t < slow.run.t);
  const { run, st, s, rng, play, think } = fast;
  const old = attemptInfo(run, 0, [1])!.minutes;
  const estimate = perceivedAttempt(s, 0, [1])!.minutes;
  assert.ok(estimate !== null);
  const t = run.t;
  think(15, 1);
  assert.ok(run.t > t && run.t < t + 15);
  const factor = st.thinking!.ideas[1]!.codingFactor!;
  assert.ok(factor < 1);
  assert.ok(Math.abs(attemptInfo(run, 0, [1])!.minutes - old * factor) < 1e-9);
  assert.ok(Math.abs(perceivedAttempt(s, 0, [1])!.minutes! - estimate * factor) < 1e-9);
  assert.equal(canAct(run, { ...write, type: 'think', budget: 5 }), false);
  assert.equal(st.score, 0);
  const e = compactEvent(run.events.at(-1)!);
  for (const lang of ['zh', 'en'] as const) {
    const { L, tr } = localizer(lang);
    assert.match(formatEvent(e, run.problems, L, tr).text, /解法簡化|Simpler solution/);
  }
  // Even if the current effective skill would give a fresh attempt almost no chance.
  run.me.skills.dp = 0;
  run.me.form = -50;
  run.duration = run.t + attemptInfo(run, 0, [1])!.minutes;
  play(write);
  assert.ok(st.draft);
  assert.equal(run.t, run.duration);
  assert.deepEqual(playerAutoAction(s), submit);
  const rngAtBell = structuredClone(rng);
  st.draft.verdict = { kind: 'wa' };
  play(submit);
  assert.equal(st.status, 'wa');
  assert.deepEqual(rng, rngAtBell);
  assert.ok(run.over);
});

test('simplifying can save nothing and changing the plan never rerolls an earlier result', () => {
  const { run, st, pr, play, think, rng, s } = example(10);
  pr.subtasks[1].covers = [];
  play(read);
  think('all', 0);
  think('all', 1);
  const first: Action = { type: 'think', problem: 0, subtasks: [0], budget: 'all' };
  const before = structuredClone(run);
  const factors = new Set<number>();
  for (let seed = 0; seed < 50; seed++) {
    const copy = structuredClone(before);
    assert.ok(actRun(copy, first, createRng(seed)));
    factors.add(copy.progress[0].thinking!.ideas[0]!.codingFactor!);
  }
  assert.deepEqual(factors, new Set([1, 0.9, 0.8, 0.7, 0.6]));
  Object.assign(rng, createRng(1));
  const original = perceivedAttempt(s, 0, [0])!.minutes;
  think('all', 0);
  assert.equal(run.events.at(-1)?.idea, 'unchanged');
  assert.equal(perceivedAttempt(s, 0, [0])!.minutes, original);
  assert.ok(canAct(run, { ...write, subtasks: [0] }));
  const copy = JSON.parse(JSON.stringify({ run, rng }));
  assert.equal(actRun(run, first, rng), false);
  assert.deepEqual({ run, rng }, copy);
  think('all', 0, 1);
  assert.ok(actRun(copy.run, { ...first, subtasks: [0, 1] }, copy.rng));
  assert.deepEqual({ run, rng }, copy);
  assert.equal(st.thinking!.ideas[0]!.codingFactor, 1);
  assert.ok(st.thinking!.ideas[1]!.codingFactor! < 1);
  assert.equal(perceivedAttempt(s, 0, [0])!.minutes, original);
  assert.equal(canAct(run, { ...first, subtasks: [0, 1] }), false);
});

test('implementation skill speeds up simplification and pausing preserves the same work and rolls', () => {
  const { run, st, s, rng, play, think } = example(45);
  play(read);
  st.thinking = { minutes: 10, ideas: [null, { total: 1, remaining: 0, minutes: 10 }] };
  run.me.impl = 0;
  Object.assign(rng, createRng(1));
  const slow = structuredClone({ run, rng });
  const fast = structuredClone({ run, rng });
  const typist = structuredClone({ run, rng });
  typist.run.me.speed = 100;
  fast.run.me.impl = 100;
  const action: Action = { ...write, type: 'think', budget: 15 };
  assert.ok(actRun(fast.run, action, fast.rng));
  assert.ok(actRun(slow.run, action, slow.rng));
  assert.ok(actRun(typist.run, action, typist.rng));
  assert.equal(typist.run.t, slow.run.t);
  assert.deepEqual(typist.run.progress, slow.run.progress);
  assert.ok(attemptInfo(typist.run, 0, [1])!.minutes < attemptInfo(slow.run, 0, [1])!.minutes);
  assert.ok(fast.run.t < slow.run.t);
  assert.ok(fast.run.progress[0].thinking!.ideas[1]!.codingFactor);
  const before = attemptInfo(run, 0, [1])!.minutes;
  think(5, 1);
  assert.ok(canAct(run, write));
  assert.equal(attemptInfo(run, 0, [1])!.minutes, before);
  assert.equal(perceivedAttempt(s, 0, [1])!.simplification, 'search');
  assert.doesNotMatch(JSON.stringify(perceivedAttempt(s, 0, [1])), /remaining|total|codingFactor/);
  const copy = JSON.parse(JSON.stringify({ run, rng }));
  for (let i = 0; i < 2; i++) assert.ok(actRun(copy.run, { ...action, budget: 5 }, copy.rng));
  assert.deepEqual(copy.run.progress, slow.run.progress);
  assert.deepEqual(copy.rng, slow.rng);
  assert.equal(copy.run.t, slow.run.t);
  for (const game of [copy, slow]) assert.ok(actRun(game.run, { ...action, budget: 'all' }, game.rng));
  assert.deepEqual(copy.run.progress, slow.run.progress);
  assert.deepEqual(copy.rng, slow.rng);
  assert.equal(copy.run.t, slow.run.t);
  assert.ok(copy.run.progress[0].thinking.ideas[1].codingFactor);
});

test('thinking through partial code can finish a nearby full solution even when the code stays the same', () => {
  const { run, st, s, play, think, rng } = example(50);
  play(read);
  st.thinking = { minutes: 12, ideas: [
    { total: 1, remaining: 0, minutes: 2 },
    { total: 1, remaining: 0.15, minutes: 10 },
  ] };
  const t = run.t;
  Object.assign(rng, createRng(0));
  think('all', 0);
  const e = compactEvent(run.events.at(-1)!);
  assert.equal(e.idea, 'unchanged');
  assert.equal(e.inspiration, 'ready');
  const view = problemView(s, 0);
  assert.ok(view?.read);
  assert.equal(view.thoughtMinutes, 12 + e.minutes!);
  assert.equal(run.t - t, e.minutes);
  assert.equal(st.score, 0);
  assert.ok(canAct(run, write));
  assert.ok(canAct(run, { ...write, subtasks: [0] }));
  for (const lang of ['zh', 'en'] as const) {
    const { L, tr } = localizer(lang);
    assert.match(formatEvent(e, run.problems, L, tr).text, /想到滿分解了|Found the full solution/);
  }
});

test('thinking about implementation can itself get stuck and a different focus gives it a break', () => {
  const { run, st, pr, play, think, rng } = example(100);
  play(read);
  run.me.impl = 0;
  pr.subtasks[0].req = 100;
  st.thinking = { minutes: 12, ideas: [{ total: 1, remaining: 0, minutes: 12 }, null] };
  Object.assign(rng, createRng(1));
  think('all', 0);
  const e = compactEvent(run.events.at(-1)!);
  assert.ok(e.blindSpot && e.simplifying);
  assert.equal(e.minutes, 45);
  const simplify: Action = { type: 'think', problem: 0, subtasks: [0], budget: 5 };
  assert.ok(!canAct(run, simplify));
  assert.ok(canAct(run, { ...write, subtasks: [0] }));
  const work = structuredClone(st.thinking.ideas[0]!.simplification);
  think(5, 1);
  assert.equal(run.thinkingStreak?.simplifying, 40);
  assert.equal(run.thinkingStreak?.minutes, 5);
  assert.deepEqual(st.thinking.ideas[0]!.simplification, work);
  assert.ok(canAct(run, simplify));
  think(30, 0);
  assert.equal(run.events.at(-1)!.minutes, 5);
  assert.ok(run.events.at(-1)!.blindSpot);
  play({ type: 'rest' });
  think('all', 0);
  assert.ok(st.thinking.ideas[0]!.codingFactor);
});

test('all in with no solution stops at the bell, including a fractional last minute', () => {
  const { run, pr, st, play, think } = example();
  pr.subtasks[1].covers = [];
  play(read);
  run.duration = run.t + 7.5;
  think('all', 1);
  assert.ok(run.over);
  assert.equal(run.t, run.duration);
  assert.equal(st.thinking!.minutes, 7.5);
  assert.equal(run.lastSubmit, null);
  assert.equal(st.draft, undefined);
  assert.equal(st.score, 0);
});

test('auto-play thinks before writing and submits the same version', () => {
  const { s, run, play, st } = example(40);
  play(read);
  st.solved[0] = true;
  st.score = 20;
  st.belief = [{ id: 'dp', conf: 1 }];
  const next = playerAutoAction(s);
  assert.deepEqual(next, { type: 'think', problem: 0, subtasks: [1], budget: 15 });
  play(next);
  assert.ok(canAct(run, write));
  const code = playerAutoAction(s);
  assert.deepEqual(code, write);
  play(code);
  assert.equal(run.lastSubmit, null);
  play(playerAutoAction(s)!);
  assert.notEqual(run.lastSubmit, null);
  assert.ok(!run.events.some(e => e.kind === 'stuck'));
});

test('tunnel vision spans subtasks and budgets, survives a reload and clears only after time spent elsewhere', () => {
  const { run, st, pr, rng, play, think } = example(100);
  pr.subtasks[0].req = 100;
  pr.subtasks[1].covers = [];
  run.problems.push({ ...pr, label: 'B' });
  run.progress.push(structuredClone(st));
  play(read);
  think(15, 0);
  think(5, 1);
  think('all', 0);
  assert.equal(st.thinking!.minutes, 45);
  const blocked = run.events.at(-1)!;
  assert.equal(blocked.minutes, 25);
  assert.ok(compactEvent(blocked).blindSpot);
  const action: Action = { type: 'think', problem: 0, subtasks: [1], budget: 5 };
  const saved = JSON.parse(JSON.stringify(run));
  assert.equal(actRun(saved, action, rng), false);
  assert.deepEqual(saved, run);
  assert.ok(actRun(saved, { type: 'rest' }, rng));
  assert.ok(canAct(saved, action));
  play({ ...action, problem: 1 });
  assert.ok(canAct(run, action));
  play(action);
  assert.equal(st.thinking!.minutes, 50);
  assert.equal(run.thinkingStreak!.minutes, 5);
});

test('a blind spot blocks further thinking but keeps the partial solution usable', () => {
  const { run, play, think } = example(100);
  play(read);
  think('all', 1);
  think('all', 1);
  assert.equal(run.thinkingStreak?.minutes, 45);
  assert.equal(canAct(run, { ...write, type: 'think', budget: 5 }), false);
  play({ ...write, subtasks: [0] });
  assert.ok(run.progress[0].draft);
  assert.equal(run.thinkingStreak, undefined);
});
