// Authored problems provide batches of small cases. Which solutions can
// check them, and which inputs they include, can differ even for the same id.
import { shuffle } from '../rng.ts';
import type { Problem, Progress, Rng } from '../types.ts';
import type { CheckBatch, Failure, PlannedCheck, TestStep } from './stressTypes.ts';

export const hasChecks = (pr: Problem) => !!pr.testCosts || pr.subtasks.some((s) => s.checks != null);

export function missingChecks(pr: Problem, targets: number[]) {
  return targets.filter((j) => {
    const checks = pr.subtasks[j].checks;
    return !pr.testCosts || !checks?.length || checks.some((b) => !b.rows?.length);
  });
}

// Sort object fields, but preserve array order (source preference and row order matter).
function signature(batch: CheckBatch) {
  return JSON.stringify(batch, (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v);
}

// Assign keys over the whole problem, so they stay the same when another
// solution is added to the draft. Old id-only keys are safe only if unambiguous.
function planBatches(pr: Problem, st: Progress, targets: number[]) {
  const byId = new Map<string, Map<string, string>>();
  const entries = pr.subtasks.flatMap((s, j) => (s.checks ?? []).map((b, index) => {
    const variants = byId.get(b.id) ?? new Map<string, string>();
    byId.set(b.id, variants);
    const spec = signature(b);
    if (!variants.has(spec)) variants.set(spec, JSON.stringify([b.id, j, index]));
    return { j, b, variants, spec };
  }));
  const planned = new Map<string, PlannedCheck>();
  for (const { j, b, variants, spec } of entries) {
    if (!targets.includes(j)) continue;
    const key = variants.size === 1 ? b.id : variants.get(spec)!;
    const prior = planned.get(key);
    if (!prior) {
      const source = b.sources.find((k) => st.implemented?.[k]) ?? null;
      planned.set(key, { ...b, key, targets: [j], source });
    } else if (!prior.targets.includes(j)) prior.targets.push(j);
  }
  return [...planned.values()];
}

export function checkOptions(
  pr: Problem, st: Progress, set: number[], targets: number[], write: boolean, time: (minutes: number) => number,
): TestStep[] {
  if (missingChecks(pr, targets).length) return [];
  const costs = pr.testCosts!;
  const kit = st.kit;
  const batches = planBatches(pr, st, targets);
  const build = (checks: PlannedCheck[]): TestStep => {
    // Only advertise a single reusable solution if it covers the entire plan.
    const source = checks[0].sources.find((j) => st.implemented?.[j] && checks.every((b) => b.sources.includes(j))) ?? null;
    const standalone = checks.some((b) => b.source === null);
    const reference = costs.reference && standalone && !kit?.references?.all ? time(costs.reference) : 0;
    const script = kit?.script ? 0 : time(costs.script);
    const generator = checks.reduce((m, b) => m + (kit?.generators?.[b.key] ? 0 : time(b.generator)), 0);
    const execute = Math.max(2, checks.reduce((m, b) => m + time(b.execute), 0));
    const limit = checks.reduce((n, b) => n + b.rows.length, 0);
    const checked = new Set(checks.flatMap((b) => b.targets)).size;
    return {
      kind: pr.testKind ?? 'sequence', set, write, checks, source, shape: 'all', scope: 'all', limit,
      coverage: { checked, total: targets.length },
      reference, generator, script, execute, minutes: reference + generator + script + execute,
    };
  };
  const full = build(batches);
  // Pick one small batch per solution, preferring an implemented reference.
  // A shared batch counts for all its owners and needs only one slot.
  const small: PlannedCheck[] = [];
  for (const j of targets) {
    if (small.length === 3) break;
    if (small.some((b) => b.targets.includes(j))) continue;
    const options = batches.filter((b) => b.targets.includes(j));
    small.push(options.find((b) => b.source !== null) ?? options[0]);
  }
  return small.length === batches.length ? [full] : [build(small), full];
}

// Sample the first case of each selected batch before filling any spare
// slots. Thorough checks stay in batch order and stop at the first mismatch.
function* cases(plan: TestStep, rng: Rng) {
  const extra = [];
  for (const batch of plan.checks!) {
    const rows = shuffle(rng, [...batch.rows]);
    for (const [i, row] of rows.entries()) {
      if (plan.scope === 'quick' && i > 0) extra.push({ batch, row });
      else yield { batch, row };
    }
  }
  yield* extra;
}

export function runChecks(plan: TestStep, bug: Failure | undefined, badRef: boolean, badChecker: boolean, rng: Rng) {
  let count = 0;
  for (const { batch, row } of cases(plan, rng)) {
    count++;
    const wrong = bug === 'logic' || bug === 'boundary' ? row[bug] : undefined;
    const actual = wrong ?? row.valid ?? row.expected;
    // A faulty reference emits an extra value on a boundary case. A
    // faulty checker rejects an alternative valid construction.
    const refError = badRef && batch.source === null && row === batch.rows.at(-1);
    const expected = refError ? row.expected + ' 0' : row.expected;
    const checkError = badChecker && wrong == null && actual !== expected;
    if (refError || checkError || (wrong != null && actual !== expected)) {
      const tool = refError ? 'reference' : checkError ? 'checker' : undefined;
      const { key, targets, source } = batch;
      return { count, mismatch: true, sample: { input: row.input, actual, expected }, tool, batch: { key, targets, source } };
    }
    if (count >= plan.limit) break;
  }
  return { count, mismatch: false, tool: undefined };
}
