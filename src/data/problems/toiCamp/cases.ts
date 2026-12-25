// Tiny instances for camp stress testing. The bank supplies actual rows,
// never the interactive judge or the full text of a problem.
import type { CheckBatch } from '../../../core/contest/stressTypes.ts';
import type { Text } from '../../../core/types.ts';
import { FAMILIES, type Family } from '../highSchool/cases.ts';

type Row = CheckBatch['rows'][number];
export interface CampFamily extends Family {
  // Some graph problems have three nested domains: paths, trees, graphs.
  paths?: Row[];
}

function road(parents: number[], extra: [number, number][] = []): Row {
  const edges = parents.map((p, i): [number, number] => [p, i + 2]).concat(extra);
  const n = parents.length + 1;
  const dist = Array<number>(n + 1).fill(Infinity);
  dist[1] = 0;
  for (let i = 1; i < n; i++) {
    for (const [u, v] of edges) {
      dist[u] = Math.min(dist[u], dist[v] + 1);
      dist[v] = Math.min(dist[v], dist[u] + 1);
    }
  }
  const expected = String(dist[n]);
  return {
    input: edges.map(([u, v]) => u + '–' + v).join(' '), expected,
    ...(dist[n] !== n - 1 && { logic: String(n - 1) }),
    ...(dist[n] === 1 && { boundary: '0' }),
  };
}

const roads: CampFamily = {
  primary: 'graph', kind: 'pairs', special: 'chain',
  constraint: { zh: '連通無向圖，M ≤ 400,000', en: 'Connected undirected graph, M ≤ 400,000' },
  // In the second path, vertex N is adjacent to 1 rather than at the far end.
  paths: [[1, 2], [4, 2, 1], [1, 2, 3, 4], [1, 2, 3, 4, 5]].map(p => road(p)),
  restricted: [[1, 1], [1, 1, 2], [1, 2, 2, 4], [1, 2, 3, 2, 1]].map(p => road(p)),
  general: [road([1, 2], [[1, 3]]), road([1, 2, 3], [[1, 3]]), road([1, 2, 3, 4], [[2, 5], [1, 4]])],
};

// Small binary transcripts. The reference verifies the decoded answer.
// Meeting a query, bit or gate budget is a separate scoring constraint.
function binary(constraint: Text, solve: (s: string) => number): Family {
  const test = (s: string): Row => {
    const expected = solve(s);
    const short = solve(s.slice(0, -1));
    return {
      input: s, expected: String(expected),
      ...(short !== expected && { logic: String(short) }),
      ...(!s.includes('1') && { boundary: String(expected + 1) }),
    };
  };
  return {
    primary: 'adhoc', kind: 'sequence', special: 'even', constraint,
    restricted: ['00', '11', '01', '0011', '1010', '110101'].map(test),
    general: ['000', '101', '010', '11011', '11101', '0000011'].map(test),
  };
}

const radio = binary({ zh: '雙向通訊，長度 N 的位元串', en: 'Two-way protocol, N bits' },
  s => s.lastIndexOf('1') + 1);
const probe = binary({ zh: '互動詢問，隱藏 N 個位元', en: 'Interactive queries on N hidden bits' },
  s => s.split('1').length - 1);
const gates = binary({ zh: '布林電路，N 個輸入位元', en: 'Boolean circuit with N inputs' },
  s => s.split('1').length % 2 === 0 ? 1 : 0);

// Non-unique constructions need a checker. Two different solutions reach
// the optimum on each sample. A repeated label or missing entry is invalid.
function witness(constraint: Text, construct: (n: number) => [number[], number[]]): Family {
  function test(n: number): Row {
    const [a, b] = construct(n);
    return {
      input: String(n), expected: a.join(' '), valid: b.join(' '),
      ...(n % 3 === 0 && { logic: a.map(() => a[0]).join(' ') }),
      ...(n <= 4 && { boundary: a.slice(1).join(' ') }),
    };
  }
  return {
    primary: 'adhoc', kind: 'checker', special: 'even', constraint,
    restricted: [4, 6, 8, 10].map(test), general: [3, 5, 7, 9].map(test),
  };
}

const palette = witness({ zh: '相鄰異色，最少顏色', en: 'Adjacent colors differ, minimize colors' }, n => {
  const a = Array.from({ length: n }, (_, i) => i % 2 + 1);
  return [a, a.map(c => 3 - c)];
});
const tour = witness({ zh: '每站恰訪一次，最短路線', en: 'Visit each stop once, minimize length' }, n => {
  const a = Array.from({ length: n }, (_, i) => i + 1);
  return [a, a.toReversed()];
});
const teams = witness({ zh: '分成兩隊，最小化人數差', en: 'Split into two teams, minimize size difference' }, n => {
  const a = Array.from({ length: n }, (_, i) => i < n / 2 ? 1 : 2);
  return [a, a.toReversed()];
});

export const CAMP_CASES = { ...FAMILIES, roads, radio, probe, gates, palette, tour, teams };
