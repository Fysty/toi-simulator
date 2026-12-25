import type { CheckBatch } from '../../../core/contest/stressTypes.ts';

// Tiny weighted trees. The sample answer is the cost of the trip from
// station 1 to N. The faulty versions skip the last edge or count the
// starting station as an extra stop on the shortest inputs.
function trip(parents: number[], weights: number[]): CheckBatch['rows'][number] {
  const cost = [0];
  const edges = parents.map((p, i) => {
    cost.push(cost[p - 1] + weights[i]);
    return p + '–' + (i + 2) + '(' + weights[i] + ')';
  });
  const answer = cost.at(-1)!;
  return {
    input: edges.join(' '), expected: String(answer), logic: String(answer - weights.at(-1)!),
    ...(parents.length === 2 && { boundary: String(answer + 1) }),
  };
}

export const weighted = {
  kind: 'tree' as const,
  constraint: { zh: '帶權樹，1 ≤ W ≤ 10⁹', en: 'Weighted tree, 1 ≤ W ≤ 10⁹' },
  unitPath: [trip([1, 2], [1, 1]), trip([1, 2, 3], [1, 1, 1])],
  paths: [trip([1, 2], [2, 13]), trip([1, 2, 3], [21, 4, 1])],
  unit: [trip([1, 1], [1, 1]), trip([1, 1, 2], [1, 1, 1])],
  light: [trip([1, 1], [2, 3]), trip([1, 1, 2], [4, 10, 2])],
  general: [trip([1, 1], [30, 20]), trip([1, 1, 2, 2], [12, 3, 11, 50])],
};
