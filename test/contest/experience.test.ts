import assert from 'node:assert/strict';
import test from 'node:test';
import { campWeekPreview } from '../../demo/toi-camp/paper.ts';
import { chosenLesson, lessonChoices, questionReview, studyProblems } from '../../src/core/contest/debrief.ts';
import { contestPractice, practiceBonus, technique } from '../../src/core/contest/experience.ts';
import { addStress } from '../../src/core/contest/rules.ts';
import { actRun, autoFinish, estimatedDifficulty, newRun, startContest } from '../../src/core/contestSession.ts';
import {
  advanceWeek, autoPlayPendingContest, contestAction, finishPendingContest, newGame, pendingResult,
} from '../../src/core/game.ts';
import { createRng } from '../../src/core/rng.ts';
import { migrateSave } from '../../src/core/save.ts';
import type { Action, Problem, Session, Skills } from '../../src/core/types.ts';
import { campTalk, classroomExample } from '../../src/data/campTalk.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { FIRST } from '../../src/data/problems/toiCamp/first.ts';

test('practice needs real work on another problem, or your own prior implementation', () => {
  const me = {
    skills: { dp: 42, math: 70 } as Skills, stress: 0, speed: 50, impl: 50, debug: 50, form: 0,
    practice: { poise: 1, returning: 10, extending: 12 },
  };
  const pr: Problem = {
    primary: 'dp', label: 'A', day: 0, name: { zh: '題目', en: 'Problem' }, difficulty: 90,
    subtasks: [{ points: 15, req: 80, brute: false, covers: [] }, { points: 85, req: 90, brute: false, covers: [0] }],
  };
  const run = newRun(me, [pr, { ...pr, label: 'B' }], 300, 0, { track: true });
  const s = { run, day: 0, noise: [[1, 0]] } as Session;
  const st = run.progress[0];
  const rng = createRng(10);
  const play = (action: Action) => assert.ok(actRun(run, action, rng));
  const think = (problem: number) => play({ type: 'think', problem, budget: 5, subtasks: [1] });
  const bonus = (id: 'dp' | 'math') => practiceBonus(me, st, pr.subtasks[1], 1, [{ id, w: 1 }]);
  play({ type: 'read', problem: 0 });
  assert.equal(estimatedDifficulty(s, 0), null);
  think(0);
  const estimate = estimatedDifficulty(s, 0)!;
  const rookie = structuredClone(s);
  delete rookie.run!.me.practice;
  assert.ok(estimate > pr.difficulty && estimate < estimatedDifficulty(rookie, 0)!);
  play({ type: 'rest' });
  play({ type: 'read', problem: 1 });
  assert.equal(bonus('dp'), 0);
  think(1);
  assert.equal(bonus('dp'), 10);
  assert.equal(bonus('math'), 0, 'the estimated view uses its own topic');
  think(0);
  assert.equal(run.events.at(-1)!.technique, 'return');
  assert.equal(technique(st, pr.subtasks[0], 0), undefined, 'another target is still new');
  delete st.thinking;
  st.solved[0] = true;
  assert.equal(bonus('dp'), 0, 'covered points alone do not count');
  st.implemented = [true, false];
  assert.equal(bonus('dp'), 12);
  assert.equal(technique(st, { ...pr.subtasks[1], covers: [] }, 1), undefined);
  addStress(me, 10);
  assert.equal(me.stress, 8);
  addStress(me, -5);
  assert.equal(me.stress, 3);
});

test('the same event next year feels more familiar, with a fresh set of camp discussions', () => {
  const p = newGame({ seed: 12 }).player;
  assert.equal(contestPractice(p, 'toi1', 0), undefined);
  p.experience = { days: 15, returns: 1, extensions: 2, firstYear: { toi1: 0 }, camp: { year: 0, mocks: 2 } };
  const first = contestPractice(p, 'toi1', 0)!;
  const again = contestPractice(p, 'toi1', 1)!;
  assert.ok(again.poise > first.poise);
  assert.ok(again.extending > again.returning);
  assert.ok(contestPractice(p, 'toi2', 0)!.returning > contestPractice(p, 'toi2', 1)!.returning);
  const plain = structuredClone(p);
  delete plain.experience;
  const mock = (player: typeof p) => startContest(CONTESTS.toi1, player, createRng(1), { year: 1 });
  const before = mock(plain), after = mock(p);
  assert.deepEqual(after.npcTotals, before.npcTotals);
  assert.deepEqual(after.problemsByDay, before.problemsByDay);
  assert.ok(Math.abs(after.run!.me.form) < Math.abs(before.run!.me.form));
});

test('the first lesson settles once, affects the next mock and never re-scores either round', () => {
  const g = campWeekPreview('toi1', 3, 58, true);
  const s = g.pendingContest!;
  const q = studyProblems(s, 0);
  assert.ok(q.some(item => item.kind === 'code'));
  assert.ok(q.some(item => item.kind === 'extend'));
  assert.match(campTalk(s)!.zh, /圈/);
  assert.match(questionReview(s.days[0], 1).en, /solution/);
  const p = g.player;
  const original = structuredClone(g);
  const suggested = chosenLesson(s);
  assert.ok(suggested);
  const explain = lessonChoices(s).find(c => c.teach && c.problem === suggested.problem)!;
  assert.ok(explain);
  assert.deepEqual(g, original);
  s.lesson = { problem: explain.problem, teach: true };
  const saved = migrateSave(JSON.parse(JSON.stringify(g)));
  assert.equal(chosenLesson(saved.pendingContest!)?.teach, true);
  finishPendingContest(saved);
  finishPendingContest(original);
  assert.ok(saved.player.impl > original.player.impl && saved.player.debug > original.player.debug);
  assert.ok(saved.player.skills[explain.topic] < original.player.skills[explain.topic]);
  assert.deepEqual(saved.rng, original.rng);
  assert.equal(saved.player.experience!.days, 1);
  assert.equal(saved.player.experience!.camp!.mocks, 1);
  assert.ok(saved.player.experience!.extensions <= 1);
  assert.deepEqual(saved.player.notebook, q);
  assert.equal(saved.results.length, 0);
  assert.throws(() => finishPendingContest(saved));
  const plan = { plan: ['rest' as const], focus: 'dp' as const };
  advanceWeek(saved, plan, { interactiveContests: true });
  const second = saved.pendingContest!;
  assert.equal(second.lesson, undefined);
  assert.equal(second.entity.impl, saved.player.impl);
  assert.ok(second.run!.me.practice);
  autoPlayPendingContest(saved);
  const before = structuredClone(saved);
  const score = pendingResult(saved).score;
  assert.deepEqual(saved, before);
  assert.equal(p.experience, undefined);
  finishPendingContest(saved);
  assert.equal(saved.results[0].score, score);
  assert.equal(saved.player.experience!.days, 2);
  assert.equal(saved.player.experience!.camp!.mocks, 2);
  assert.deepEqual(saved.player.notebook, [...q, ...studyProblems(second, 1)]);
});

test('read and quit earns no experience, notebook entry or lecture', () => {
  const g = campWeekPreview('toi1', 3, 58, false);
  assert.ok(contestAction(g, { type: 'read' }));
  assert.ok(contestAction(g, { type: 'end' }));
  assert.equal(chosenLesson(g.pendingContest!), undefined);
  assert.equal(campTalk(g.pendingContest!), null);
  finishPendingContest(g);
  assert.equal(g.player.experience, undefined);
  assert.equal(g.player.notebook, undefined);
});

test('same-week multi-day contests settle all days together and keep the targets distinct', () => {
  const g = newGame({ seed: 45 });
  const p = g.player;
  const s = startContest(CONTESTS.ioi, p, g.rng, { week: 49, year: 0, pauseDays: true });
  g.pendingContest = autoFinish(s, g.rng);
  const targets = [...studyProblems(s, 0), ...studyProblems(s, 1)];
  assert.equal(new Set(targets.map(q => q.id)).size, targets.length);
  assert.ok(targets.some(q => q.day === 0) && targets.some(q => q.day === 1));
  finishPendingContest(g);
  assert.equal(p.experience!.days, 2);
  assert.deepEqual(p.notebook, targets);
});

test('a mock can teach a resource limit with a classroom exercise', () => {
  const card = FIRST.flat().find(c => c.family === 'probe')!;
  const example = classroomExample(card.name)!;
  assert.match(example.zh, /評測程式/);
  assert.match(example.en, /queries/);
});

test('the second mock can recall a shelved solution only when the player really came back to it', () => {
  const s = campWeekPreview('toi1', 3, 58, true).pendingContest!;
  const day = structuredClone(s.days[0]);
  s.days.push(day);
  const j = day.detail[0].implemented!.findIndex(Boolean);
  assert.ok(j >= 0);
  day.run.events = [
    { kind: 'think', problem: 0, subtasks: [j], t: 30, minutes: 15, idea: 'ready' },
    { kind: 'think', problem: 1, subtasks: [0], t: 45, minutes: 15 },
    { kind: 'ac', problem: 0, solved: [j], t: 65, points: 23 },
  ];
  assert.match(campTalk(s)!.zh, /A 題.*23 分/);
  day.detail[0].implemented![j] = false;
  assert.doesNotMatch(campTalk(s)!.zh, /23 分/);
  day.detail[0].implemented![j] = true;
  day.run.events.splice(1, 1);
  assert.doesNotMatch(campTalk(s)!.zh, /23 分/);
});
