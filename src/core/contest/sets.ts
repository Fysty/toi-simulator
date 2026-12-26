// Subtask sets: coverage closure, what writing one solution for a set costs
// (chance, minutes, gain), and what an attempt on a problem means right now.
import { canCode, codingFactor, codingMinutes, planStage } from './ideas.ts';
import { problemTopics, effectiveSkill, solveChance, solveMinutes } from './model.ts';
import { practiceBonus } from './experience.ts';
import {
  SET_DISCOUNT,
  EXTRA_IDEA,
  debugInfo,
  hardestOf,
  optimizeMinutes,
  optimizeChance,
  isDone,
  isOpen,
  retryBonus,
} from './rules.ts';
import type { AttemptInfo, PerceivedProblem, Problem, Progress, Run, SubtaskCost } from '../types.ts';

/** S ∪ everything the subtasks in S cover, as a sorted index array (full or view subtasks). */
export function coverClosure(problem: { subtasks: { covers?: number[] }[] | null } | null | undefined, subtasks: number[] | null | undefined) {
  const out = new Set<number>();
  for (const j of subtasks ?? []) {
    const sub = problem?.subtasks?.[j];
    if (!sub) continue;
    out.add(j);
    for (const c of sub.covers ?? []) out.add(c);
  }
  return [...out].sort((a, b) => a - b);
}

// A valid set: non-empty, every index an unsolved subtask (failed ones are a retry).
export function validSet(pr: Problem, st: Progress, subtasks: number[] | null | undefined) {
  if (!Array.isArray(subtasks) || !subtasks.length) return null;
  const S = [...new Set(subtasks.map(Number))].sort((a, b) => a - b);
  if (!S.every((j) => Number.isInteger(j) && j >= 0 && j < pr.subtasks.length && !st.solved[j])) return null;
  return S;
}

/** Solutions actually required by a valid set, excluding groups covered for points. */
export const solutionTargets = (pr: Problem, set: number[]) =>
  set.filter((j) => !set.some((k) => pr.subtasks[k].covers?.includes(j)));

export const isRetry = (st: Progress, S: number[] | null | undefined) => (S ?? []).some((j) => st.failed[j]);

// The true problem as a "view" (what the engine judges with).
export const trueView = (pr: Problem): PerceivedProblem => ({ topics: problemTopics(pr), shift: 0 });

// Chance and time of writing subtask j alone, under a view (true or perceived).
// Insight and fresh eyes from earlier failed tries add to effective skill.
export function subCost(run: Run, pr: Problem, st: Progress, view: PerceivedProblem, j: number): SubtaskCost {
  const sub = pr.subtasks[j];
  // Apply only the strongest prior solution. Unlike retry insight this is
  // a reduction in difficulty, also reflected in the estimated writing time.
  let insight = 0;
  for (const link of sub.dependencies ?? []) {
    if (st.implemented?.[link.from]) insight = Math.max(insight, link.insight);
  }
  const req = sub.req + view.shift - insight;
  const bonus = retryBonus(st, j, run.t);
  const eff = effectiveSkill(run.me, { topics: view.topics }, sub) + bonus + practiceBonus(run.me, st, sub, j, view.topics);
  return { p: solveChance(eff, req), minutes: solveMinutes(run.me, { ...sub, req }, eff), bonus };
}

// Writing one solution for set S: chance from the hardest subtask (small
// penalty for each extra subtask it doesn't cover), time = the slowest
// unsolved subtask in closure(S) plus a discounted share of the rest.
export function setInfo(run: Run, i: number, S: number[], view: PerceivedProblem, costs: SubtaskCost[] = []) {
  const pr = run.problems[i];
  const st = run.progress[i];
  const cost = (j: number) => (costs[j] ??= subCost(run, pr, st, view, j));
  const closure = coverClosure(pr, S).filter((j) => !st.solved[j]);
  const gain = closure.reduce((a, j) => a + pr.subtasks[j].points, 0);
  const h = hardestOf(pr, S);
  const hc = new Set(pr.subtasks[h].covers ?? []);
  let p = cost(h).p;
  for (const j of S) if (j !== h && !hc.has(j)) p *= (1 - EXTRA_IDEA) * (0.7 + 0.3 * cost(j).p);
  // An authored time already includes the groups this solution covers.
  const targets = solutionTargets(pr, S);
  const work = pr.subtasks[h].writeMinutes == null ? closure : targets;
  const ms = work.map((j) => {
    const minutes = cost(j).minutes;
    if (!st.thinking) return minutes;
    // A covered group uses the solution that earns its points.
    const source = targets.find(k => k === j || pr.subtasks[k].covers?.includes(j)) ?? j;
    return minutes * (codingFactor(st.thinking.ideas[source]) ?? 1);
  }).sort((a, b) => b - a);
  const idea = planStage(st, targets);
  const bundled = ms[0] + SET_DISCOUNT * ms.slice(1).reduce((a, b) => a + b, 0);
  const minutes = canCode(idea) ? codingMinutes(bundled) : bundled;
  return { kind: 'attempt', minutes, p: canCode(idea) ? 1 : p, ...(idea && { idea }), gain, hardest: h, set: S, closure, costs, retry: isRetry(st, S), bonus: cost(h).bonus } satisfies AttemptInfo;
}

// The cheapest single open subtask (by minutes, under a view); when every
// unsolved subtask has failed, the cheapest one to retry.
export function defaultSet(run: Run, i: number, view: PerceivedProblem) {
  const pr = run.problems[i];
  const st = run.progress[i];
  const anyOpen = st.solved.some((x, j) => isOpen(st, j));
  let best: { j: number; m: number } | null = null;
  for (let j = 0; j < pr.subtasks.length; j++) {
    if (st.solved[j] || (anyOpen && !isOpen(st, j))) continue;
    const m = setInfo(run, i, [j], view).minutes;
    if (!best || m < best.m) best = { j, m };
  }
  return best ? [best.j] : null;
}

export const pendingGain = (pr: Problem, st: Progress, P: number[]) => coverClosure(pr, P).filter((j) => !st.solved[j]).reduce((a, j) => a + pr.subtasks[j].points, 0);

// What attempting (or fixing) on problem i means right now, under a view.
export function actionInfo(run: Run, i: number, subtasks: number[] | null | undefined, view: PerceivedProblem): AttemptInfo | null {
  const pr = run.problems[i];
  const st = run.progress[i];
  if (!pr || !st || !st.read || isDone(st)) return null;
  if (st.status === 'wa' || st.status === 'tle') {
    const P = st.pending ?? defaultSet(run, i, view) ?? [];
    const set = { set: P, hardest: P.length ? hardestOf(pr, P) : undefined, gain: pendingGain(pr, st, P) };
    return st.status === 'wa'
      ? { kind: 'debug', ...debugInfo(run.me, st, pr), ...set }
      : { kind: 'optimize', minutes: optimizeMinutes(run.me), p: optimizeChance(run.me), ...set };
  }
  const S = subtasks === undefined || subtasks === null ? defaultSet(run, i, view) : validSet(pr, st, subtasks);
  return S ? setInfo(run, i, S, view) : null;
}

/** Attempt info for set S on problem i with the TRUE values (the engine; NPC policy). */
export const attemptInfo = (run: Run, i: number, subtasks?: number[] | null) => actionInfo(run, i, subtasks, trueView(run.problems[i]));
