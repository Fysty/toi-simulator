import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTESTS } from '../../src/data/contests.ts';
import { newGame } from '../../src/core/game.ts';
import { createRng } from '../../src/core/rng.ts';
import { startContest, actRun, canAct, newRun, problemView, stressChoices, stressOptions, attemptInfo } from '../../src/core/contestSession.ts';
import type { CheckBatch, Failure, Shape, TestKind, TestReport } from '../../src/core/contest/stressTypes.ts';
import type { Action, ActionType, LiveSession, Problem, ReadProblem, Rng, Skills } from '../../src/core/types.ts';

// A session with one problem to test drafts on, with the rng that plays it.
type Example = LiveSession & { rng: Rng };

function example(testKind: TestKind = 'sequence', seed = 24, ready = false): Example {
  const me = { impl: 50, skills: { dp: 84 } as Skills, speed: 50, debug: 64, stress: 20, form: 0 };
  const subtasks = [
    { points: 20, req: 24, brute: testKind === 'sequence', covers: [] },
    { points: 80, req: 52, covers: [0] },
  ];
  const run = newRun(me, [{ label: 'A', testKind, primary: 'dp', difficulty: 52, subtasks } as unknown as Problem], 180);
  const s = { run, rng: createRng(seed) } as unknown as Example;
  play(s, 'read');
  if (ready) play(s, 'attempt', [0]);
  return s;
}

function play(s: Example, type: ActionType, subtasks?: number[], scope?: string) {
  assert.ok(actRun(s.run, { type, problem: 0, subtasks, scope }, s.rng), type);
  return s.run.events.at(-1);
}

function findSolution(s: Example) {
  assert.ok(actRun(s.run, { type: 'think', problem: 0, subtasks: [1], budget: 15 }, s.rng));
  assert.ok(canAct(s.run, { type: 'write', problem: 0, subtasks: [1] }));
}

const draft = (s: Example) => problemView(s, 0)!.draft;
const sampleOf = (s: Example) => (draft(s)!.report as TestReport).sample!;

test('the contest offers two timed choices without exposing the task or the tests', () => {
  for (const kind of ['sequence', 'pairs', 'tree', 'checker'] as const) {
    const s = example(kind, 2);
    const pr = s.run.problems[0];
    Object.assign(pr, { statement: { zh: 'secret' }, sample: { zh: 'secret' } });
    pr.limits = { zh: 'N ≤ 500', en: 'N ≤ 500' };
    pr.subtasks[0].rule = { zh: 'N ≤ 10', en: 'N ≤ 10' };
    assert.deepEqual(stressChoices(s.run, 0), []);
    findSolution(s);
    play(s, 'write', [1]);
    const before = structuredClone(s);
    const choices = stressChoices(s.run, 0);
    assert.deepEqual(choices.map(p => p.scope), ['quick', 'thorough']);
    assert.ok(choices[0].minutes < choices[1].minutes);
    const v = problemView(s, 0) as ReadProblem;
    assert.deepEqual(v.limits, pr.limits);
    assert.deepEqual(v.subtasks[0].rule, pr.subtasks[0].rule);
    assert.doesNotMatch(JSON.stringify(v), /secret/);
    assert.deepEqual(s, before);
    s.run.duration = s.run.t + choices[0].minutes;
    const action: Action = { type: 'test', problem: 0, submitIfClean: true };
    assert.equal(canAct(s.run, { ...action, scope: 'thorough' }), false);
    assert.equal(canAct(s.run, { ...action, scope: 'quick' }), true);
  }
});

test('a spot check can miss a WA and does not buy tools for a later full run', () => {
  const s = example('tree', 33, true);
  findSolution(s);
  play(s, 'write', [1]);
  const [quick, thorough] = stressChoices(s.run, 0);
  const [narrow, wide] = stressOptions(s.run, 0);
  assert.equal(quick.source, narrow.source);
  assert.equal(quick.setup, 0);
  assert.equal(thorough.minutes, wide.minutes);
  const t = s.run.t;
  assert.ok(actRun(s.run, { type: 'test', problem: 0, scope: 'quick', submitIfClean: true }, s.rng));
  assert.equal(s.run.t, t + quick.minutes);
  assert.deepEqual(s.run.events.slice(-2).map(e => e.kind), ['test', 'wa']);
  const at = s.run.lastSubmit;
  const before = problemView(s, 0)!.debug!.p;
  const [, retry] = stressChoices(s.run, 0);
  assert.equal(s.run.progress[0].kit, undefined);
  assert.equal(retry.minutes, thorough.minutes);
  assert.equal(play(s, 'test', undefined, 'thorough')!.mismatch, true);
  assert.equal(s.run.lastSubmit, at);
  assert.ok(problemView(s, 0)!.debug!.p > before);
  assert.doesNotMatch(JSON.stringify(draft(s)), /sample|expected|actual|chain|scope/);
  assert.deepEqual(stressChoices(s.run, 0), []);
});

test('no test without a target, an implementation and enough time to build the tools', () => {
  const s = example('sequence', 1);
  const { run, rng } = s;
  const before = structuredClone(s);
  for (const subtasks of [undefined, [], [2]]) {
    assert.equal(actRun(run, { type: 'test', problem: 0, subtasks }, rng), false);
  }
  assert.equal(actRun(run, { type: 'test', problem: 0, subtasks: [1], scope: 'chain' }, rng), false);
  assert.deepEqual(s, before);
  run.problems[0].subtasks[1].req = 1000;
  assert.equal(play(s, 'test', [1])!.kind, 'stuck');
  assert.equal(draft(s), null);
  assert.equal(run.progress[0].kit, undefined);
  const short = example('sequence', 24, true);
  short.run.duration = 85;
  assert.equal(play(short, 'test', [1])!.kind, 'timeout');
  assert.equal(short.run.progress[0].score, 20);
  assert.equal(short.run.progress[0].kit, undefined);
  assert.equal(short.run.events.at(-2)!.kind, 'draft');
  assert.ok(short.run.over);
});

test('only an implemented compatible subtask can serve as a reference', () => {
  const { run } = example('sequence', 24, true);
  const [reuse] = stressOptions(run, 0, [1]);
  assert.equal(reuse.source, 0);
  assert.equal(reuse.reference, 0);
  const st = run.progress[0];
  assert.ok(st.solved[0]);
  st.implemented![0] = false; // covered by another subtask
  const [cold] = stressOptions(run, 0, [1]);
  assert.equal(cold.source, null);
  assert.ok(cold.reference > 0);
  assert.equal(cold.minutes, reuse.minutes + cold.reference);
  delete st.implemented; // older save
  assert.deepEqual(stressOptions(run, 0, [1]), [cold]);
  const pairs = example('pairs', 24, true);
  assert.ok(pairs.run.progress[0].implemented![0]);
  assert.equal(stressOptions(pairs.run, 0, [1])[0].source, null);
});

test('direct and tested attempts write the same candidate, retests only cost execution and cannot reroll WA', () => {
  const s = example('sequence', 24, true);
  const direct = structuredClone(s);
  const wa = play(direct, 'attempt', [1]);
  assert.equal(wa!.kind, 'wa');
  const { run } = s;
  const last = run.lastSubmit;
  const [plan] = stressOptions(run, 0, [1]);
  const first = play(s, 'test', [1]);
  assert.equal(first!.kind, 'test');
  assert.equal(first!.minutes, plan.minutes);
  assert.equal(run.t, direct.run.t + plan.minutes);
  assert.equal(run.lastSubmit, last);
  assert.equal(run.progress[0].score, 20);
  assert.deepEqual(sampleOf(s), { input: '8 5 3 7 4 8 6 6 2', expected: 3, actual: 4 });
  assert.doesNotMatch(JSON.stringify(problemView(s, 0)), /verdict|badRef|reason/);
  const loaded = JSON.parse(JSON.stringify(s));
  for (let j = 0; j < 3; j++) {
    assert.equal(play(loaded, 'test')!.minutes, plan.execute);
    assert.equal(draft(loaded)!.version, 1);
  }
  const t = loaded.run.t;
  assert.deepEqual(play(loaded, 'attempt'), { ...wa, t: Math.round(t * 10) / 10 });
  assert.equal(loaded.run.t, t);
  const at = direct.run.t;
  assert.equal(play(direct, 'test')!.kind, 'test');
  assert.equal(direct.run.t, at + plan.minutes);
  assert.deepEqual(draft(direct)!.report, draft(s)!.report);
});

test('a traced candidate fix invalidates evidence but awards points only on submission', () => {
  const s = example('sequence', 24, true);
  const st = s.run.progress[0];
  play(s, 'test', [1]);
  const fail = { ...s, run: structuredClone(s.run), rng: createRng(36) };
  assert.equal(play(fail, 'repair')!.kind, 'debugfail');
  assert.deepEqual(draft(fail), draft(s));
  const t = s.run.t;
  const { repair } = draft(s)!;
  assert.ok(repair! > 0);
  assert.equal(play(s, 'repair')!.repaired, 'candidate');
  assert.equal(s.run.t, t + repair!);
  assert.equal(draft(s)!.version, 2);
  assert.equal(draft(s)!.counterexample, null);
  assert.equal(draft(s)!.report, null);
  assert.equal(canAct(s.run, { type: 'repair', problem: 0 }), false);
  assert.equal(play(s, 'test')!.mismatch, false);
  assert.equal(st.score, 20);
  assert.equal(st.implemented![1], false);
  assert.equal(play(s, 'attempt')!.kind, 'ac');
  assert.equal(st.score, 100);
  assert.equal(draft(s), null);
  assert.deepEqual(stressOptions(s.run, 0, [1]), []);
});

test('a wrong standalone reference can be repaired without changing the submitted program', () => {
  const s = example('pairs', 13);
  play(s, 'test', [1]);
  assert.deepEqual(sampleOf(s), { input: 'K = 6  ·  7 5 6 3 2 4', expected: 2, actual: 1 });
  assert.deepEqual(stressOptions(s.run, 0, [0]), []);
  assert.equal(play(s, 'repair')!.repaired, 'reference');
  assert.equal(draft(s)!.version, 1);
  assert.equal(play(s, 'test')!.mismatch, false);
  assert.equal(s.run.progress[0].score, 0);
  assert.equal(play(s, 'attempt')!.kind, 'ac');
  assert.deepEqual(s.run.progress[0].implemented, [false, true]);
});

test('a restricted generator can miss a defect and a later pass cannot erase an earlier counterexample', () => {
  const s = example('tree', 33, true);
  const [chain, full] = stressOptions(s.run, 0, [1]);
  assert.equal(chain.source, 0);
  assert.equal(full.source, null);
  assert.ok(full.reference && full.generator > chain.generator);
  assert.equal(play(s, 'test', [1], 'chain')!.mismatch, false);
  assert.equal(play(structuredClone(s), 'attempt')!.kind, 'wa');
  const all = play(s, 'test', undefined, 'all');
  assert.equal(all!.minutes, full.minutes - full.script);
  assert.equal(all!.mismatch, true);
  const evidence = draft(s)!.counterexample as { scope: string };
  assert.equal(evidence.scope, 'all');
  assert.equal(play(s, 'test', undefined, 'chain')!.mismatch, false);
  assert.deepEqual(draft(s)!.counterexample, evidence);
  assert.ok(canAct(s.run, { type: 'repair', problem: 0 }));
  play(s, 'hack');
  assert.equal(draft(s), null);
  assert.deepEqual(stressOptions(s.run, 0, [1]), []);
});

test('multiple answers require a checker, accepting valid differences and rejecting fixed points', () => {
  const s = example('checker', 2);
  const [plan] = stressOptions(s.run, 0, [1]);
  assert.equal(plan.reference, 0);
  assert.ok(plan.script > 0);
  assert.equal(play(s, 'test', [1])!.mismatch, false);
  const sample = sampleOf(s);
  assert.notEqual(sample.expected, sample.actual);
  assert.equal(sample.ok, true);
  const wrong = example('checker', 1);
  assert.equal(play(wrong, 'test', [1])!.mismatch, true);
  assert.equal(sampleOf(wrong).ok, false);
  assert.equal(sampleOf(wrong).fixedSeat, 4);
});

test('passing small tests cannot fix overflow or time limits', () => {
  for (const [seed, kind] of [[3, 'wa'], [27, 'tle']] as const) {
    const s = example('sequence', seed);
    assert.equal(play(s, 'test', [1])!.mismatch, false);
    assert.equal(draft(s)!.repair, null);
    assert.equal(play(s, 'attempt')!.kind, kind);
    if (kind === 'tle') {
      assert.equal(draft(s), null);
      assert.deepEqual(stressOptions(s.run, 0), []);
    }
  }
});

test('writing reserves one version and direct submission never charges for it twice', () => {
  const s = example('checker', 2);
  findSolution(s);
  const direct = structuredClone(s);
  assert.equal(play(direct, 'attempt', [1])!.kind, 'ac');
  assert.equal(play(s, 'write', [1])!.kind, 'draft');
  assert.equal(s.run.lastSubmit, null);
  assert.equal(s.run.progress[0].score, 0);
  assert.equal(canAct(s.run, { type: 'write', problem: 0, subtasks: [0] }), false);
  assert.equal(s.run.progress[0].kit, undefined);
  assert.doesNotMatch(JSON.stringify(problemView(s, 0)), /verdict|reason/);
  assert.deepEqual(play(s, 'attempt'), direct.run.events.at(-1));
  assert.equal(s.run.t, direct.run.t);
  assert.deepEqual(s.rng, direct.rng);
});

test('test and submit stops on a discrepancy and submits exactly once on a clean batch', () => {
  const testAndSend: Action = { type: 'test', problem: 0, submitIfClean: true };
  for (const seed of [1, 2]) {
    const s = example('checker', seed);
    assert.equal(canAct(s.run, { ...testAndSend, subtasks: [1] }), false);
    findSolution(s);
    play(s, 'write', [1]);
    assert.ok(actRun(s.run, testAndSend, s.rng));
    if (seed === 1) {
      assert.ok(draft(s)!.counterexample);
      assert.equal(s.run.lastSubmit, null);
      assert.equal(s.run.progress[0].score, 0);
    } else {
      assert.equal(draft(s), null);
      assert.deepEqual(s.run.events.slice(-2).map(e => e.kind), ['test', 'ac']);
      assert.equal(s.run.progress[0].score, 100);
    }
    assert.equal(canAct(s.run, testAndSend), false);
  }
});

test('only a reproduced failure improves WA debugging, including the actual resubmission roll', () => {
  const s = example('tree', 33, true);
  findSolution(s);
  play(s, 'write', [1]);
  assert.ok(actRun(s.run, { type: 'test', problem: 0, scope: 'chain', submitIfClean: true }, s.rng));
  const failedAt = s.run.lastSubmit;
  assert.equal(s.run.events.at(-1)!.kind, 'wa');
  const before = problemView(s, 0)!.debug;
  assert.equal(before!.p, 0.77);
  assert.equal(play(s, 'test', undefined, 'chain')!.mismatch, false);
  assert.deepEqual(problemView(s, 0)!.debug, before);
  const blind = structuredClone(s);
  assert.equal(play(s, 'test', undefined, 'all')!.mismatch, true);
  assert.equal(s.run.lastSubmit, failedAt);
  const after = problemView(s, 0)!.debug;
  assert.equal(after!.p, 0.95);
  assert.equal(attemptInfo(s.run, 0)!.p, after!.p);
  assert.ok(after!.minutes < before!.minutes);
  // Same first random draw (about .92) lies between the two success rates.
  blind.rng = createRng(4);
  s.rng = createRng(4);
  assert.equal(play(blind, 'attempt')!.kind, 'debugfail');
  assert.equal(play(s, 'attempt')!.kind, 'ac');
  assert.equal(s.run.progress[0].score, 100);
  assert.equal(problemView(s, 0)!.debug, undefined);
});

test('a version completed exactly at the deadline can still be submitted directly', () => {
  const s = example('checker', 2);
  findSolution(s);
  s.run.duration = s.run.t + attemptInfo(s.run, 0, [1])!.minutes;
  play(s, 'write', [1]);
  assert.equal(s.run.over, false);
  assert.equal(play(s, 'attempt')!.kind, 'ac');
  assert.ok(s.run.over);
});

test('generated contests use the existing paper and disclose only limits after reading', () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 15; seed++) {
    const { player, rng } = newGame({ seed, backgroundId: 'ordinary' });
    const s = startContest({ ...CONTESTS.toiPrelim, problemBank: undefined }, player, rng, { npcs: [] });
    const { run } = s;
    for (const [i, pr] of run!.problems.entries()) {
      assert.equal((problemView(s, i) as Partial<ReadProblem>).limits, undefined);
      assert.equal('bank' in pr, false);
      assert.ok(actRun(run!, { type: 'read', problem: i }, rng));
      kinds.add(pr.testKind);
      const v = problemView(s, i) as ReadProblem;
      assert.match(v.limits!.zh, /N ≤/);
      assert.doesNotMatch(JSON.stringify(v), /complexity|shape|testKind|statement|sample|failure/);
      assert.equal(v.subtasks.at(-1)!.rule!.zh, '無額外限制');
      assert.equal(pr.subtasks[0].complexity, 'simple');
      assert.equal(pr.subtasks.at(-1)!.shape, 'all');
      assert.equal(new Set(v.subtasks.map((x) => x.rule!.zh)).size, pr.subtasks.length);
      for (const [j, sub] of pr.subtasks.entries()) {
        assert.ok(v.subtasks[j].rule!.en);
        if (j && !sub.covers.includes(0)) assert.notEqual(sub.shape, 'all');
        assert.equal(stressOptions(run!, i, [j]).at(-1)!.shape, sub.shape);
      }
    }
  }
  assert.deepEqual([...kinds].sort(), ['checker', 'pairs', 'sequence', 'tree']);
});

function generated(kind: TestKind, failure: Failure = 'boundary', shape: Shape = 'all') {
  const s = example(kind);
  const pr = s.run.problems[0];
  Object.assign(pr.subtasks[0], { shape, complexity: 'simple' });
  Object.assign(pr.subtasks[1], { shape: 'all', complexity: 'intricate' });
  const st = s.run.progress[0];
  st.draft = { set: [1], version: 1, verdict: { kind: 'wa', reason: { failure } as never } };
  s.rng = createRng(2);
  return s;
}

test('the cost and available tests are independent of the hidden verdict', () => {
  for (const kind of ['sequence', 'pairs', 'tree', 'checker'] as const) {
    const s = generated(kind);
    const choices = stressChoices(s.run, 0);
    const [quick, full] = choices;
    assert.equal(quick.limit, 3);
    assert.ok(quick.minutes <= 5 && quick.minutes < full.minutes);
    assert.equal(full.setup + full.execute, full.minutes);
    const clean = structuredClone(s);
    clean.run.progress[0].draft!.verdict = { kind: 'ac' };
    assert.deepEqual(stressChoices(clean.run, 0), choices);
    assert.deepEqual(problemView(clean, 0), problemView(s, 0));
    assert.equal(play(s, 'test', undefined, 'thorough')!.mismatch, true);
    assert.equal(play(clean, 'test', undefined, 'thorough')!.mismatch, false);
    const [, warm] = stressChoices(clean.run, 0);
    assert.equal(warm.minutes, full.execute);
    assert.equal(warm.setup, 0);
    const loaded = JSON.parse(JSON.stringify(clean));
    assert.equal(play(loaded, 'test', undefined, 'thorough')!.minutes, warm.minutes);
    const scale = generated(kind, 'scale');
    assert.equal(play(scale, 'test', undefined, 'thorough')!.mismatch, false);
    assert.equal(play(scale, 'attempt')!.kind, 'wa');
  }
});

test('restricted solutions and tools cannot silently expand their domain', () => {
  for (const [kind, shape] of [['tree', 'chain'], ['sequence', 'distinct'], ['pairs', 'distinct']] as const) {
    const s = generated(kind, 'boundary', shape);
    const st = s.run.progress[0];
    st.solved[0] = true;
    assert.equal(stressChoices(s.run, 0)[0].source, null);
    st.implemented![0] = true;
    const [quick, full] = stressChoices(s.run, 0);
    assert.equal(quick.shape, shape);
    assert.equal(quick.source, 0);
    assert.equal(full.source, null);
    assert.equal(full.shape, 'all');
    assert.equal(play(s, 'test', undefined, 'quick')!.mismatch, false);
    assert.equal(st.kit, undefined);
    assert.equal(play(s, 'test', undefined, 'thorough')!.mismatch, true);
    const narrow = generated(kind, 'scale', shape);
    narrow.run.progress[0].draft!.set = [0];
    play(narrow, 'test', undefined, 'thorough');
    narrow.run.progress[0].draft!.set = [1];
    const [wider] = stressOptions(narrow.run, 0);
    assert.ok(wider.generator > 0 && wider.reference > 0);
    assert.equal(wider.script, 0);
  }
});

test('a faulty checker can be repaired without awarding points or changing a valid candidate', () => {
  const s = generated('checker');
  const st = s.run.progress[0];
  st.draft!.verdict = { kind: 'ac' };
  st.kit = { script: true, badChecker: true };
  assert.equal(play(s, 'test', undefined, 'thorough')!.mismatch, true);
  assert.doesNotMatch(JSON.stringify(draft(s)), /badChecker|sample|verdict/);
  s.rng = createRng(2);
  assert.equal(play(s, 'repair')!.repaired, 'checker');
  assert.equal(st.draft!.version, 1);
  assert.equal(st.score, 0);
  assert.equal(play(s, 'test', undefined, 'thorough')!.mismatch, false);
  assert.equal(play(s, 'attempt')!.kind, 'ac');
});

test('a hard WA is slower to trace alone, with no bonus for an inconclusive spot check', () => {
  const s = generated('tree');
  play(s, 'attempt');
  const easy = structuredClone(s);
  easy.run.problems[0].subtasks[1].complexity = 'simple';
  const before = problemView(s, 0)!.debug;
  assert.ok(before!.p < problemView(easy, 0)!.debug!.p);
  assert.ok(before!.minutes > problemView(easy, 0)!.debug!.minutes);
  assert.equal(play(s, 'test', undefined, 'quick')!.mismatch, false);
  assert.deepEqual(problemView(s, 0)!.debug, before);
  const at = s.run.lastSubmit;
  const [, full] = stressChoices(s.run, 0);
  s.run.duration = s.run.t + full.minutes + full.repairMinutes;
  assert.equal(play(s, 'test', undefined, 'thorough')!.mismatch, true);
  assert.equal(s.run.lastSubmit, at);
  assert.equal(problemView(s, 0)!.debug!.p, before!.withExample);
  s.rng = createRng(2);
  assert.equal(play(s, 'attempt')!.kind, 'ac');
  assert.equal(s.run.t, s.run.duration);
});

test('a pre-submit repair at the bell still allows the free submission', () => {
  const s = generated('tree');
  play(s, 'test', undefined, 'thorough');
  s.run.duration = s.run.t + draft(s)!.repair!;
  s.rng = createRng(2);
  assert.equal(play(s, 'repair')!.repaired, 'candidate');
  assert.equal(s.run.over, false);
  assert.equal(play(s, 'attempt')!.kind, 'ac');
  assert.equal(s.run.t, s.run.duration);
  assert.equal(s.run.over, true);
});

test('both efforts respect the selected special case, including non-unique answers', () => {
  const cases: [TestKind, Shape][] = [
    ['sequence', 'sorted'], ['tree', 'star'], ['tree', 'chain'], ['pairs', 'distinct'],
    ...(['even', 'odd', 'triple', 'power', 'prime'] as const).map((rule): [TestKind, Shape] => ['checker', rule]),
  ];
  for (const [kind, shape] of cases) {
    for (const scope of ['quick', 'thorough'] as const) {
      const s = generated(kind, 'scale', shape);
      const st = s.run.progress[0];
      st.draft!.set = [0];
      assert.equal(stressChoices(s.run, 0).find((p) => p.scope === scope)!.shape, shape);
      play(s, 'test', undefined, scope);
      const input = st.draft!.report!.sample!.input;
      if (kind === 'tree') {
        input.split('  ').forEach((edge, j) => assert.equal(edge, `${shape === 'star' ? 1 : j + 1}–${j + 2}`));
      } else if (kind === 'checker') {
        const n = Number(input.slice(4));
        const valid = { even: [4, 6, 8], odd: [3, 5, 7, 9], triple: [3, 6, 9], power: [4, 8], prime: [3, 5, 7] };
        assert.ok(valid[shape as keyof typeof valid].includes(n));
      } else {
        const a = input.split('  ·  ').at(-1)!.split(' ').map(Number);
        if (shape === 'distinct') assert.equal(new Set(a).size, a.length);
        else assert.deepEqual(a, a.toSorted((a, b) => a - b));
      }
    }
  }
});

test('a mid-test interruption costs extra time and cannot grant unfinished tools', () => {
  const s = generated('tree');
  const [, full] = stressChoices(s.run, 0);
  const start = s.run.t;
  s.run.dayEvent = { id: 'lost', at: start + 1, minutesLost: 2, fired: false } as never;
  const late = structuredClone(s);
  late.run.duration = start + full.minutes;
  assert.equal(play(late, 'test', undefined, 'thorough')!.kind, 'timeout');
  assert.equal(late.run.progress[0].kit, undefined);
  assert.equal(play(s, 'test', undefined, 'thorough')!.minutes, full.minutes);
  assert.equal(s.run.t - start, full.minutes + 2);
  assert.equal(s.run.events.at(-2)!.kind, 'event');
});

// A tiny authored problem, independent of the local preview bank.
function batch(id: string, sources: number[] = [], wrong = false): CheckBatch {
  const rows = Array.from({ length: 4 }, (_, k) => ({
    input: id + k, expected: '1', ...(wrong ? { logic: '0' } : {}),
  }));
  return { id, sources, rows, generator: 3, execute: 2 };
}

function authored(groups: CheckBatch[][], set = [0, 1]) {
  const { run, rng } = example('pairs', 2);
  const pr = run.problems[0];
  pr.testCosts = { reference: 5, script: 2 };
  pr.subtasks = groups.map((checks, j) => ({ points: 10, req: 10 + j, brute: false, covers: [], checks }));
  const s = { run: newRun(run.me, [pr], 180), rng } as Example;
  play(s, 'read');
  const st = s.run.progress[0];
  st.draft = { set, version: 1, verdict: { kind: 'wa', reason: { failure: 'logic' } as never } };
  return s;
}

const fullPlan = (s: Example) => stressOptions(s.run, 0).at(-1);

test('combined drafts find a failure unique to either side, before submission or after WA', () => {
  for (const bad of [-1, 0, 1]) for (const submitted of [false, true]) {
    const s = authored([[batch('left', [], bad === 0)], [batch('right', [], bad === 1)]]);
    if (submitted) assert.equal(play(s, 'attempt')!.kind, 'wa');
    const loaded = JSON.parse(JSON.stringify(s));
    const { run } = loaded;
    const before = run.t;
    const submittedAt = run.lastSubmit;
    const [quick, full] = stressChoices(run, 0);
    assert.deepEqual(full.coverage, { checked: 2, total: 2 });
    assert.equal(full.setup, 5 + 2 + 3 + 3);
    assert.equal(full.execute, 4);
    for (const choice of [quick, full]) {
      const trial = structuredClone(loaded);
      trial.rng = createRng(2);
      const action: Action = { type: 'test', scope: choice.scope, problem: 0 };
      trial.run.duration = before + choice.minutes - 1;
      assert.equal(actRun(trial.run, action, trial.rng), false);
      assert.equal(trial.run.t, before);
      trial.run.duration = 180;
      const event = play(trial, 'test', undefined, choice.scope);
      assert.equal(event!.mismatch, bad >= 0);
      assert.equal(event!.count, bad < 0 ? (choice === quick ? 3 : 8) : bad === 0 ? 1 : choice === quick ? 2 : 5);
      assert.equal(trial.run.t - before, choice.minutes);
      assert.equal(trial.run.lastSubmit, submittedAt);
      const { draft: d } = trial.run.progress[0];
      assert.equal(d.version, 1);
      assert.equal(d.verdict.kind, 'wa');
      if (bad >= 0) assert.deepEqual(d.evidence.batch.targets, [bad]);
      assert.doesNotMatch(JSON.stringify(draft(trial)), /targets|input|verdict|failure|batch/);
    }
  }
});

test('a combined check is order independent and redundant picks cost nothing', () => {
  const s = authored([[batch('left')], [batch('right')], [batch('both')]]);
  s.run.problems[0].subtasks[2].covers = [0, 1];
  const st = s.run.progress[0];
  const before = structuredClone(s);
  const plan = fullPlan(s);
  assert.deepEqual(s, before);
  st.draft!.set = [1, 0];
  assert.deepEqual(fullPlan(s), plan);
  st.draft!.set = [2];
  const own = stressChoices(s.run, 0);
  st.draft!.set = [0, 2];
  assert.deepEqual(stressChoices(s.run, 0), own);
  assert.deepEqual(fullPlan(s)!.checks!.map(b => b.id), ['both']);
  assert.deepEqual(st.draft!.set, [0, 2]);
});

test('only identical batches share an execution and a stable generator key', () => {
  for (const change of ['same', 'rows', 'sources', 'shape', 'generator', 'execute'] as const) {
    const a = batch('basic');
    const b = { ...structuredClone(a), rows: a.rows.map(r => ({ expected: r.expected, input: r.input })) };
    if (change === 'rows') b.rows[1].input = 'different';
    if (change === 'sources') b.sources = [2];
    if (change === 'shape') b.shape = 'chain';
    if (change === 'generator' || change === 'execute') b[change]++;
    const s = authored([[a], [b], [batch('other')]]);
    const n = change === 'same' ? 1 : 2;
    const plan = fullPlan(s);
    assert.equal(plan!.checks!.length, n);
    assert.equal(plan!.generator, n === 1 ? 3 : a.generator + b.generator);
    assert.equal(new Set(plan!.checks!.map(b => b.key)).size, n);
    const st = s.run.progress[0];
    st.kit = { generators: { basic: true } };
    assert.equal(fullPlan(s)!.generator, n === 1 ? 0 : plan!.generator);
    st.draft!.set = [1];
    play(s, 'test', undefined, 'thorough');
    st.draft!.set = [0, 1];
    assert.equal(fullPlan(s)!.generator, n === 1 ? 0 : a.generator);
    assert.equal(fullPlan(s)!.reference + fullPlan(s)!.script, 0);
    assert.equal(play(s, 'test', undefined, 'thorough')!.count, 4 * n);
    assert.equal(fullPlan(s)!.minutes, plan!.execute);
  }
});

test('each batch uses its own implemented reference and only a faulty tool is repaired', () => {
  const s = authored([[batch('basic', [2])], [batch('basic', [3])], [batch('b')], [batch('c')]]);
  const st = s.run.progress[0];
  st.solved[2] = st.solved[3] = true;
  assert.equal(fullPlan(s)!.reference, 5);
  st.implemented = [false, false, true, true];
  assert.equal(fullPlan(s)!.reference, 0);
  assert.deepEqual(fullPlan(s)!.checks!.map(b => b.source), [2, 3]);
  st.kit = { references: { all: { faulty: true } } };
  assert.equal(play(s, 'test', undefined, 'thorough')!.mismatch, false);
  st.implemented[3] = false;
  play(s, 'test', undefined, 'thorough');
  assert.deepEqual(st.draft!.evidence!.batch!.targets, [1]);
  assert.equal(st.draft!.evidence!.faultyRef, 'all');
  s.rng = createRng(2);
  assert.equal(play(s, 'repair')!.repaired, 'reference');
  assert.equal(st.draft!.verdict.kind, 'wa');
  assert.equal(st.draft!.version, 1);
  assert.equal(st.kit.references!.all!.faulty, false);
});

test('quick checks are capped at three and incomplete banks cannot report success', () => {
  const s = authored(['a','b','c','d'].map(id => [batch(id)]), [0,1,2,3]);
  assert.deepEqual(stressChoices(s.run, 0).map(c => c.coverage), [{ checked: 3, total: 4 }, { checked: 4, total: 4 }]);
  assert.equal(play(s, 'test', undefined, 'quick')!.count, 3);
  assert.equal(s.run.progress[0].kit, undefined);
  assert.equal(play(s, 'test', undefined, 'thorough')!.count, 16);
  delete s.run.problems[0].subtasks[0].checks;
  assert.deepEqual(stressChoices(s.run, 0), []);
  assert.equal(canAct(s.run, { type: 'test', problem: 0, scope: 'thorough', submitIfClean: true }), false);
});
