// Implementation difficulty is separate from the skill needed to get the idea.
// The same modifiers apply to a hand-written draft and an immediate submission.
import type { Problem, Subtask, Text, TopicId } from '../types.ts';
import type { Complexity, Shape, TestKind } from './stressTypes.ts';

export const IMPLEMENTATION = {
  // Relative bug rate, unaided debug time and changes to the two debug chances.
  simple:    { risk: 0.45, time: 0.55, debug: 0.14, traced: 0 },
  normal:    { risk: 0.95, time: 0.90, debug: 0.00, traced: 0 },
  tricky:    { risk: 1.04, time: 1.00, debug: -0.03, traced: -0.02 },
  intricate: { risk: 1.20, time: 1.14, debug: -0.18, traced: -0.06 },
} satisfies Record<Complexity, object>;

// A topic can have more than one kind of input. Only the constraints are public.
const families: Record<TopicId, TestKind[]> = {
  math: ['pairs', 'checker'], greedy: ['sequence', 'pairs', 'checker'],
  adhoc: ['pairs', 'sequence', 'checker'], dp: ['sequence', 'tree'],
  ds: ['sequence', 'pairs', 'tree'], graph: ['tree'], string: ['sequence'],
  geometry: ['pairs', 'checker'],
};
// A paper has at most five independent special cases. Give them different
// constraints so two solutions with unrelated coverage are actually distinct.
const arrays: Shape[] = ['distinct', 'sorted', 'even', 'odd', 'triple'];
const restricted: Record<TestKind, Shape[]> = {
  sequence: arrays, pairs: arrays,
  tree: ['chain', 'star', 'even', 'odd', 'triple'],
  checker: ['even', 'odd', 'triple', 'power', 'prime'],
};
export const shapeRules: Record<Exclude<Shape, 'all'>, Text> = {
  distinct: { zh: '所有數值互異', en: 'All values distinct' },
  chain: { zh: '樹為一條鏈，1 號在端點', en: 'A path with vertex 1 at an end' },
  sorted: { zh: '數值已由小到大排序', en: 'Sorted values' },
  star: { zh: '以 1 號為中心的星狀樹', en: 'A star with center 1' },
  even: { zh: 'N 為偶數', en: 'Even N' },
  odd: { zh: 'N 為奇數', en: 'Odd N' },
  triple: { zh: 'N 為 3 的倍數', en: 'N divisible by 3' },
  power: { zh: 'N 為 2 的冪次', en: 'N is a power of 2' },
  prime: { zh: 'N 為質數', en: 'Prime N' },
};
const limits: Record<TestKind, Text> = {
  sequence: { zh: '1 ≤ aᵢ ≤ 10⁹', en: '1 ≤ aᵢ ≤ 10⁹' },
  pairs: { zh: '1 ≤ aᵢ, K ≤ 10⁹', en: '1 ≤ aᵢ, K ≤ 10⁹' },
  tree: { zh: 'N − 1 條邊，連通', en: 'N − 1 edges, connected' },
  checker: { zh: '輸出任一合法排列', en: 'Any valid permutation' },
};

function complexity(kind: TestKind, sub: Subtask, mixed: boolean): Complexity {
  if (sub.brute || sub.req < 28) return 'simple';
  if (sub.shape !== 'all' || sub.req < 43) return 'normal';
  // General trees, non-unique answers and mixed techniques are harder to
  // debug by inspection than a single pass over a sequence.
  if (sub.req >= 51 && (kind === 'tree' || kind === 'checker' || mixed)) return 'intricate';
  return 'tricky';
}

// Use the already rolled topics and coverage. No extra rolls in the contest RNG.
export function describeImplementation(pr: Problem) {
  const variant = Math.abs(Math.floor(pr.difficulty * 1000));
  const choices = families[pr.primary!];
  const kind = choices[variant % choices.length];
  pr.testKind = kind;
  const steps = pr.subtasks;
  const last = steps.length - 1;
  const full = Math.floor(variant / choices.length) % 2 ? 500_000 : 200_000;
  const bounds = [12, 100, 500, 2_000, 10_000, 50_000, full];
  const bound = (j: number) => bounds[Math.round((bounds.length - 1) * j / last)];
  const n = `${kind === 'checker' ? 3 : 2} ≤ N ≤ ${full.toLocaleString('en-US')}`;
  pr.limits = { zh: n + ' · ' + limits[kind].zh, en: n + ' · ' + limits[kind].en };
  // A special case can have much larger inputs than the brute force.
  // Keep it inside the first main-chain group that actually covers it.
  const hasSpecial = steps.some((s, j) => j > 0 && !s.covers.includes(0));
  const shapes = restricted[kind];
  let next = 0;
  for (const [j, sub] of steps.entries()) {
    const narrow = j === 0 ? !hasSpecial && kind === 'tree' : !sub.covers.includes(0);
    const shape = narrow ? shapes[next++ % shapes.length] : 'all';
    sub.shape = shape;
    sub.complexity = complexity(kind, sub, (pr.topics?.length ?? 1) >= 3);
    if (j === last) {
      sub.rule = { zh: '無額外限制', en: 'No additional constraints' };
      continue;
    }
    const parent = j > 0 && narrow ? steps.findIndex((s) => s.covers.includes(j)) : j;
    const cap = bound(parent);
    const size = cap === full ? '' : `N ≤ ${cap.toLocaleString('en-US')}`;
    const rule = (lang: 'zh' | 'en') => [size, shape !== 'all' && shapeRules[shape][lang]].filter(Boolean).join(' · ');
    sub.rule = { zh: rule('zh'), en: rule('en') };
  }
}
