// Per-problem tools survive submissions. Findings belong to a single program.
import { chance, nextFloat, pick } from '../rng.ts';
import { clamp } from '../util.ts';
import { debugInfo, hardestOf, isDone } from './rules.ts';
import { solutionTargets, validSet } from './sets.ts';
import { checkOptions, hasChecks, missingChecks, runChecks } from './checks.ts';
import { batchSize, runCases } from './stressCases.ts';
import { BUG_REASONS } from '../../data/bugs.ts';
import type { Action, Problem, Progress, Rng, Run } from '../types.ts';
import type { Draft, DraftView, Failure, Shape, TestStep, Verdict } from './stressTypes.ts';

// Minutes at speed 50. A checker validates a property in place of a reference.
const cost = {
  sequence: { manual: 3, reference: 5, generator: 2, script: 2, execute: 3 },
  pairs:    { manual: 2, reference: 4, generator: 2, script: 2, execute: 3 },
  tree:     { manual: 5, reference: 9, generator: 6, script: 3, execute: 4 },
  checker:  { manual: 4, reference: 0, generator: 4, script: 10, execute: 3 },
};

function referenceShape(pr: Problem, j: number): Shape | undefined {
  const sub = pr.subtasks[j];
  if (sub.shape) return sub.shape;
  // Saves without explicit constraints may only have a single known reference.
  if (j !== (pr.referenceSubtask ?? 0)) return;
  if (pr.testKind === 'tree') return 'chain';
  if (pr.testKind === 'sequence' || sub.brute) return 'all';
}

const time = (run: Run, base: number) => Math.max(1, Math.round(base * (1.5 - clamp(run.me.speed, 0, 100) / 100)));

/** An incomplete bank entry cannot be treated as a clean test. */
export function untestableTargets(run: Run, i: number) {
  const st = run.progress[i];
  const pr = run.problems[i];
  const set = st.draft?.set ?? (st.status === 'wa' ? st.pending : null);
  return set && hasChecks(pr) ? missingChecks(pr, solutionTargets(pr, set)) : [];
}

export function stressOptions(run: Run, i: number, subtasks?: number[]): TestStep[] {
  const st = run.progress[i];
  if (!st?.read || st.hacked || isDone(st) || run.over || st.status === 'tle') return [];
  const pr = run.problems[i];
  const existing = st.draft?.set ?? (st.status === 'wa' ? st.pending : null);
  const set = validSet(pr, st, existing ?? subtasks);
  if (!set || (existing && subtasks != null && validSet(pr, st, subtasks)?.join() !== set.join())) return [];
  if (hasChecks(pr)) {
    return checkOptions(pr, st, set, solutionTargets(pr, set), !existing, (m) => time(run, m));
  }
  const kind = pr.testKind ?? 'sequence';
  const target = pr.subtasks[hardestOf(pr, set)].shape ?? 'all';
  const kit = st.kit ?? {};
  // Only code actually written can serve as an oracle. A covered score is not code.
  const sources = pr.subtasks.flatMap((_, j) => {
    if (kind === 'checker' || !st.implemented?.[j]) return [];
    const shape = referenceShape(pr, j);
    return shape ? [{ j, shape }] : [];
  });
  const general = sources.find((s) => s.shape === 'all');
  const option = (shape: Shape): TestStep => {
    const source = (general ?? sources.find((s) => s.shape === shape))?.j ?? null;
    const price = cost[kind];
    const needsRef = price.reference && source === null && !kit.references?.all && !kit.references?.[shape];
    const reference = needsRef ? time(run, shape === 'chain' ? 3 : price.reference) : 0;
    const generator = kit.generators?.[shape] || kit.generators?.all ? 0 : time(run, shape === 'chain' ? 2 : price.generator);
    const script = kit.script ? 0 : time(run, price.script);
    const execute = time(run, price.execute);
    return {
      kind, shape, scope: shape, set, source, write: !existing, limit: batchSize(kind, shape),
      reference, generator, script, execute, minutes: reference + generator + script + execute,
    };
  };
  const narrow = sources[0];
  if (target === 'all' && !general && narrow) return [option(narrow.shape), option(target)];
  return [option(target)];
}

// Both the UI and the action use these plans. Never inspect the latent verdict.
function stressPlans(run: Run, i: number) {
  const st = run.progress[i];
  if (!st || (!st.draft && st.status !== 'wa') || st.draft?.evidence) return [];
  const options = stressOptions(run, i);
  if (!options.length) return [];
  const full = options[options.length - 1];
  const first = full.minutes === full.execute && !full.checks ? full : options[0];
  // A few tiny inputs can be checked by hand, without building reusable tools.
  const ready = first.minutes === first.execute;
  const canReuse = first.checks ? first.checks.every((b) => b.source !== null) : first.source !== null;
  const price = canReuse ? 2 : cost[first.kind].manual;
  const minutes = Math.max(1, Math.min(ready ? 1 : time(run, price), full.minutes - 1));
  // Without a reference, a path can be verified at a glance by counting edges.
  const byHand = !first.checks && first.kind === 'tree' && first.shape === 'all' && first.source === null && !ready;
  const shape = first.checks?.every((b) => b.shape === first.checks![0].shape)
    ? first.checks[0].shape ?? 'all' : byHand ? 'chain' : first.shape;
  const quick = {
    ...first, shape, scope: 'quick', limit: 3, manual: !ready,
    reference: 0, generator: 0, script: 0, execute: minutes, minutes,
  } as const;
  return [quick, { ...full, scope: 'thorough' as const }];
}

export function stressChoices(run: Run, i: number) {
  return stressPlans(run, i).map(({ scope, minutes, source, execute, shape, limit, manual, coverage }) => ({
    scope, minutes, source, setup: minutes - execute, execute, shape, limit,
    coverage,
    reused: source !== null || (!manual && !!run.progress[i].kit?.script),
    repairMinutes: debugInfo(run.me, run.progress[i], run.problems[i]).repairMinutes,
  }));
}

export function selectedPlan(run: Run, action: Action): TestStep | undefined {
  if (action.problem == null) return;
  if (action.scope === 'quick' || action.scope === 'thorough') {
    if (action.subtasks != null) return;
    return stressPlans(run, action.problem).find((p) => p.scope === action.scope && p.minutes <= run.duration - run.t);
  }
  const plans = stressOptions(run, action.problem, action.subtasks);
  const full = plans.at(-1);
  if (full?.checks && (!action.scope || action.scope === 'all')) return full.minutes <= run.duration - run.t ? full : undefined;
  return action.scope == null ? plans[0] : plans.find((p) => p.scope === action.scope);
}

// Old saves can have a numeric or localized reason. Preserve those results.
function failureOf(verdict: Verdict): Failure | undefined {
  if (verdict.kind !== 'wa') return;
  const r = verdict.reason;
  if (typeof r === 'object' && r.failure) return r.failure;
  const reason = typeof r === 'number' ? BUG_REASONS[r] : r;
  return [0, 2, 6, 7, 8, 10].some((i) => BUG_REASONS[i]?.zh === reason?.zh) ? 'scale' : 'boundary';
}

// One draw per WA, even on an immediate submission. Some bugs are invisible
// on small inputs. A restricted subtask cannot fail on an illegal input.
export function submissionReason(pr: Problem, hardest: number, rng: Rng) {
  const sub = pr.subtasks[hardest];
  if (!sub.complexity) return pick(rng, BUG_REASONS);
  const detectable = { simple: 0.45, normal: 0.67, tricky: 0.85, intricate: 0.92 }[sub.complexity];
  const boundary = { sequence: 0.6, pairs: 0.68, tree: 0.8, checker: 0.7 }[pr.testKind!];
  const roll = nextFloat(rng);
  const failure: Failure = roll >= detectable ? 'scale'
    : sub.shape === 'all' && roll < detectable * boundary ? 'boundary' : 'logic';
  return { zh: '有一筆測資的結果不正確', en: 'Wrong result on a hidden case', failure };
}

export function submittedDraft(run: Run, i: number): Draft {
  const event = run.events.findLast((e) => e.problem === i && e.kind === 'wa');
  return { set: [...run.progress[i].pending!], version: 1, verdict: { kind: 'wa', reason: event?.reason } };
}

export function compareDraft(st: Progress, plan: TestStep, rng: Rng) {
  const draft = st.draft!;
  const { kind, scope, shape, manual } = plan;
  if (!manual) {
    const kit = st.kit ??= {};
    if (plan.reference) {
      const faulty = (kind === 'pairs' || kind === 'sequence') && chance(rng, 0.08);
      (kit.references ??= {})[shape] = { faulty };
    }
    if (scope === 'thorough' && plan.script && kind === 'checker') kit.badChecker = chance(rng, 0.05);
    const generators = kit.generators ??= {};
    if (plan.checks) for (const batch of plan.checks) generators[batch.key] = true;
    else generators[shape] = true;
    kit.script = true;
  }
  const ref = st.kit?.references?.[shape] ? shape : 'all';
  const badRef = !manual && plan.source === null && !!st.kit?.references?.[ref]?.faulty;
  const badChecker = !manual && !!st.kit?.badChecker;
  const bug = failureOf(draft.verdict);
  const { tool, ...result } = plan.checks ? runChecks(plan, bug, badRef, badChecker, rng)
    : runCases(plan, bug, badRef, badChecker, rng);
  draft.report = { kind, scope, ...result };
  if (result.mismatch) draft.evidence = { ...draft.report, faultyRef: tool === 'reference' ? ref : undefined, badChecker: tool === 'checker' };
  return draft.report;
}

// Never expose a latent verdict or which side caused a discrepancy.
export function draftView(run: Run, i: number): DraftView | null {
  const st = run.progress[i];
  const d = st.draft;
  if (!d) return null;
  const { set, version, report, repaired, evidence } = d;
  const repair = evidence ? debugInfo(run.me, st, run.problems[i]).repairMinutes : null;
  const base = { set: [...set], version, repaired, repair };
  if (run.problems[i].limits || hasChecks(run.problems[i]) || report?.scope === 'quick' || report?.scope === 'thorough') return {
    ...base,
    report: report ? { mismatch: report.mismatch } : null,
    counterexample: evidence ? true : null,
  };
  return {
    ...base,
    report: report ? structuredClone(report) : null,
    counterexample: evidence ? { scope: evidence.scope, sample: structuredClone(evidence.sample) } : null,
  };
}
