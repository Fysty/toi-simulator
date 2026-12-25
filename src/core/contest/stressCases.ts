// Tiny, bounded programs for the simulator. Each generator produces legal inputs.
// The suspect version always has the same defect, even on a different test batch.
import { pick, randInt, shuffle } from '../rng.ts';
import type { Rng } from '../types.ts';
import type { Failure, Sample, Shape, SizeRule, TestKind, TestStep } from './stressTypes.ts';

// The plan and the random stream determine the inputs, independently of the
// program. Small hand checks have fewer elements and rarely include collisions.
interface Input {
  rng: Rng;
  plan: TestStep;
  edge: boolean;
}

// All the built-in programs handle these small sizes. Keep the same legal
// sizes whether comparing a correct candidate or a suspect one.
const sizes: Partial<Record<Shape, number[]>> = {
  even: [4, 6, 8], odd: [3, 5, 7, 9], triple: [3, 6], power: [4, 8], prime: [3, 5, 7],
} satisfies Record<SizeRule, number[]>;

function size({ rng, plan, edge }: Input, min: number, max: number, boundary: number) {
  const legal = sizes[plan.shape];
  if (legal) return edge ? legal[0] : pick(rng, plan.manual ? legal.slice(0, 2) : legal);
  return edge ? boundary : randInt(rng, min, plan.manual ? 4 : max);
}

function values(input: Input, lo: number, max: number) {
  const { rng, plan, edge } = input;
  const n = size(input, lo, 9, 3);
  if (plan.shape === 'distinct') return edge ? [1, 2, 3] : shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, n);
  const a = edge ? [1, 1, 3, 3].slice(0, n) : Array.from({ length: n }, () => randInt(rng, 1, max));
  return plan.shape === 'sorted' ? a.sort((a, b) => a - b) : a;
}

function sequence(input: Input, bug: Failure | undefined, badRef: boolean) {
  const a = values(input, 2, 8);
  // Strict LIS, quadratic DP against binary search on the smallest tail.
  const dp = a.map(() => 1);
  const tails: number[] = [];
  a.forEach((v, i) => {
    for (let j = 0; j < i; j++) {
      if (a[j] < v || (badRef && a[j] === v)) dp[i] = Math.max(dp[i], dp[j] + 1);
    }
    if (bug === 'logic' && i === a.length - 1) return;
    let lo = 0, hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < v || (bug === 'boundary' && tails[mid] === v)) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = v;
  });
  return { input: a.join(' '), expected: Math.max(...dp), actual: tails.length };
}

function pairs(input: Input, bug: Failure | undefined, badRef: boolean) {
  const a = values(input, 3, 7);
  const k = input.edge ? 4 : randInt(input.rng, 3, 12);
  // Count index pairs, including multiplicities. Only distinct indices are legal.
  let expected = 0, actual = 0;
  const seen = new Map<number, number>();
  a.forEach((v, i) => {
    for (let j = 0; j < i + Number(badRef); j++) if (a[j] + v === k) expected++;
    actual += seen.get(k - v) ?? 0;
    if (bug === 'logic' && i === 0) return;
    seen.set(v, bug === 'boundary' ? 1 : (seen.get(v) ?? 0) + 1);
  });
  return { input: `K = ${k}  ·  ${a.join(' ')}`, expected, actual };
}

function tree(input: Input, bug: Failure | undefined) {
  const { rng, plan, edge } = input;
  const chain = plan.shape === 'chain';
  const star = plan.shape === 'star' || edge;
  const n = size(input, 3, 9, 5);
  const graph: number[][] = Array.from({ length: n }, () => []);
  const edges = [];
  for (let i = 1; i < n; i++) {
    const parent = chain ? i - 1 : star ? 0 : randInt(rng, 0, i - 1);
    graph[parent].push(i);
    graph[i].push(parent);
    edges.push(`${parent + 1}–${i + 1}`);
  }
  // A chain starting at 1 only needs a single walk. On general trees
  // compare all starting points with a two-sweep diameter algorithm.
  function farthest(start: number) {
    let best = { node: start, distance: 0 };
    function walk(v: number, prev: number, distance: number) {
      if (distance > best.distance) best = { node: v, distance };
      for (const u of graph[v]) if (u !== prev) walk(u, v, distance + 1);
    }
    walk(start, -1, 0);
    return best;
  }
  const first = farthest(0);
  const expected = chain ? n - 1 : Math.max(...graph.map((_, j) => farthest(j).distance));
  const actual = bug === 'boundary' ? first.distance : farthest(first.node).distance + Number(bug === 'logic');
  return { input: edges.join('  '), expected, actual };
}

function construct(input: Input, bug: Failure | undefined) {
  const n = size(input, 3, 8, 5);
  const indices = Array.from({ length: n }, (_, j) => j);
  const sample = indices.map((j) => (j + n - 1) % n + 1);
  const output = indices.map((j) => bug === 'boundary' ? n - j : (j + 1) % n + 1);
  if (bug === 'logic') output[0] = output[1];
  // Any derangement is valid. Comparing the two permutations as text is wrong.
  const ok = new Set(output).size === n && output.every((v, j) => v >= 1 && v <= n && v !== j + 1);
  const fixed = output.findIndex((v, j) => v === j + 1);
  return { input: `N = ${n}`, expected: sample.join(' '), actual: output.join(' '), ok,
    ...(fixed >= 0 ? { fixedSeat: fixed + 1 } : {}) };
}

export const batchSize = (kind: TestKind, scope: string) => scope === 'all' && kind === 'tree' ? 80 : 100;

function evaluate(input: Input, bug: Failure | undefined, badRef: boolean): Sample {
  switch (input.plan.kind) {
    case 'tree': return tree(input, bug);
    case 'checker': return construct(input, bug);
    case 'pairs': return pairs(input, bug, badRef);
    case 'sequence': return sequence(input, bug, badRef);
  }
}

export function runCases(plan: TestStep, bug: Failure | undefined, badRef: boolean, badChecker: boolean, rng: Rng) {
  let sample;
  for (let j = 1; j <= plan.limit; j++) {
    const state = rng.state;
    const input = { rng, plan, edge: j === 1 && plan.scope === 'thorough' };
    const row = evaluate(input, bug, badRef);
    sample ??= row;
    // A faulty checker insists on the example output even for other valid answers.
    const ok = badChecker ? row.expected === row.actual : (row.ok ?? row.expected === row.actual);
    if (ok) continue;
    // Attribute this mismatch only. A faulty reference can still be right on
    // this particular input. Replay privately without advancing the game RNG.
    const refWrong = badRef && evaluate({ ...input, rng: { state } }, undefined, false).expected !== row.expected;
    const tool = refWrong ? 'reference' : badChecker && row.ok ? 'checker' : undefined;
    return { count: j, mismatch: true, sample: row, tool };
  }
  return { count: plan.limit, mismatch: false, sample, tool: undefined };
}
