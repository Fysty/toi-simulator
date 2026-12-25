// Small legal examples for related problem families. Each family has a
// restricted batch and a general one. There is no contest RNG at import time.
import type { CheckBatch, Shape, TestKind } from '../../../core/contest/stressTypes.ts';
import type { Text, TopicId } from '../../../core/types.ts';

type Row = CheckBatch['rows'][number];
export interface Family {
  primary: TopicId;
  kind: TestKind;
  constraint: Text;
  special: Exclude<Shape, 'all'>;
  restricted: Row[];
  general: Row[];
}

const sorted = [[1, 2], [2, 2, 4], [1, 3, 4, 7], [1, 2, 3, 4, 5], [4, 4, 4, 4], [1, 1, 2, 8, 8]];
const distinct = [[2, 3], [3, 1, 2], [6, 3, 5, 1], [3, 2, 5, 1, 4], [8, 1, 2, 3], [7, 3, 1, 4, 2, 8]];
const mixed = [[2, 1], [3, 7, 1], [1, 7, 3, 4], [5, 3, 1, 3], [4, 4, 4], [3, 2, 2, 6, 8], [1, 8, 1, 8], [7, 2, 3, 3, 1, 7]];
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);

function sequence(
  primary: TopicId, special: 'sorted' | 'distinct', solve: (a: number[]) => number,
  constraint = { zh: '1 ≤ aᵢ ≤ 10⁹', en: '1 ≤ aᵢ ≤ 10⁹' }, kind: TestKind = 'sequence',
): Family {
  function evaluate(a: number[]): Row {
    const expected = String(solve(a));
    // A loop skips its last item, or a set silently collapses ties.
    const logic = String(solve(a.slice(0, -1)));
    const boundary = String(solve([...new Set(a)]));
    return {
      input: a.join(' '), expected,
      ...(logic !== expected && { logic }),
      ...(boundary !== expected && { boundary }),
    };
  }
  return { primary, kind, constraint, special, restricted: (special === 'sorted' ? sorted : distinct).map(evaluate), general: mixed.map(evaluate) };
}

// Counting inversions and the LIS use tiny direct enumerations.
const countPairs = (a: number[], accept: (x: number, y: number) => boolean) =>
  sum(a.map((x, i) => a.slice(i + 1).filter(y => accept(x, y)).length));

function increasing(a: number[]) {
  const dp: number[] = [];
  for (const x of a) dp.push(1 + Math.max(0, ...dp.filter((_, j) => a[j] < x)));
  return Math.max(...dp);
}

function independent(a: number[]) {
  let skip = 0, take = 0;
  for (const x of a) [skip, take] = [Math.max(skip, take), skip + x];
  return Math.max(skip, take);
}

function words(solve: (s: string) => number): Family {
  function evaluate(s: string): Row {
    const expected = String(solve(s));
    const logic = String(solve(s.slice(1)));
    const boundary = String(solve(s.replace(/(.)\1+/g, '$1')));
    return { input: s, expected, ...(logic !== expected && { logic }), ...(boundary !== expected && { boundary }) };
  }
  return {
    primary: 'string', kind: 'sequence', special: 'even',
    constraint: { zh: '長度 N，僅含小寫英文字母', en: 'N lowercase letters' },
    restricted: ['ab', 'aa', 'abca', 'abba', 'banana', 'aaabab'].map(evaluate),
    general: ['aba', 'abcab', 'caa', 'aaaaa', 'ababa', 'acbbaa', 'abbacba', 'cccccbb'].map(evaluate),
  };
}

function tree(special: 'chain' | 'star', solve: (depths: number[], degrees: number[]) => number): Family {
  function evaluate(parents: number[]): Row {
    const depths = [0], degrees = Array<number>(parents.length + 1).fill(0);
    for (const [i, p] of parents.entries()) {
      depths.push(depths[p - 1] + 1);
      degrees[p - 1]++;
      degrees[i + 1]++;
    }
    const expected = solve(depths, degrees);
    const last = parents.at(-1)!;
    degrees[last - 1]--;
    const logic = solve(depths.slice(0, -1), degrees.slice(0, -1));
    return {
      input: parents.map((p, i) => p + '–' + (i + 2)).join(' '), expected: String(expected),
      ...(logic !== expected && { logic: String(logic) }),
      ...(parents.length === 2 && { boundary: String(expected + 1) }),
    };
  }
  const paths = [2, 3, 4, 5, 6, 7].map(n => Array.from({ length: n }, (_, j) => special === 'chain' ? j + 1 : 1));
  return {
    primary: 'graph', kind: 'tree', special, constraint: { zh: 'N − 1 條邊，連通', en: 'N − 1 edges, connected' },
    restricted: paths.map(evaluate),
    general: [[1, 2], [1, 1], [1, 1, 2], [1, 2, 2, 4], [1, 1, 3, 2, 5], [1, 2, 2, 3, 3, 6], [1, 1, 3, 4, 2, 4, 2]].map(evaluate),
  };
}

// A permutation with no fixed point. Rotations in both directions are valid.
function permutation(n: number): Row {
  const a = Array.from({ length: n }, (_, i) => i + 1);
  return {
    input: String(n), expected: [...a.slice(1), 1].join(' '), valid: [n, ...a.slice(0, -1)].join(' '),
    ...(n % 3 === 0 && { logic: a.join(' ') }),
    ...(n <= 4 && { boundary: a.slice(1).join(' ') }),
  };
}

function points(values: number[][]): Row {
  const area = (p: number[][]) => {
    const span = (i: number) => Math.max(...p.map(a => a[i])) - Math.min(...p.map(a => a[i]));
    return span(0) * span(1);
  };
  const expected = area(values);
  const logic = area(values.slice(1));
  return {
    input: values.map(p => '(' + p.join(',') + ')').join(' '), expected: String(expected),
    ...(expected !== logic && { logic: String(logic) }),
    ...(expected === 0 && { boundary: '1' }),
  };
}

// Select the most non-overlapping half-open time intervals.
function intervals(x: number[][]): Row {
  function schedule(list: number[][], strict: boolean) {
    let end = -1, count = 0;
    for (const [a, b] of list.toSorted((a, b) => a[1] - b[1])) {
      if (a > end || (!strict && a === end)) {
        count++;
        end = b;
      }
    }
    return count;
  }
  const expected = schedule(x, false);
  const logic = schedule(x.slice(1), false);
  const boundary = schedule(x, true);
  return {
    input: x.map(([a, b]) => '[' + a + ',' + b + ')').join(' '), expected: String(expected),
    ...(logic !== expected && { logic: String(logic) }),
    ...(boundary !== expected && { boundary: String(boundary) }),
  };
}

// Number of connected components on an N × N board.
function grid(rows: string): Row {
  const a = rows.split('/');
  function components(diagonal: boolean, skipLast: boolean) {
    const board = a.map(r => Array.from(r));
    function visit(i: number, j: number) {
      if (board[i]?.[j] !== '#' || (skipLast && i === a.length - 1)) return 0;
      board[i][j] = '.';
      visit(i + 1, j);
      visit(i - 1, j);
      visit(i, j + 1);
      visit(i, j - 1);
      if (diagonal) {
        for (const u of [-1, 1]) for (const v of [-1, 1]) visit(i + u, j + v);
      }
      return 1;
    }
    return sum(board.map((row, i) => sum(row.map((_, j) => visit(i, j)))));
  }
  const expected = components(false, false);
  const logic = components(true, false);
  const boundary = components(false, true);
  return {
    input: rows, expected: String(expected),
    ...(logic !== expected && { logic: String(logic) }),
    ...(boundary !== expected && { boundary: String(boundary) }),
  };
}

export const FAMILIES = {
  slots: {
    primary: 'greedy', kind: 'pairs', special: 'even',
    constraint: { zh: '半開區間，0 ≤ L < R ≤ 10⁹', en: 'Half-open intervals, 0 ≤ L < R ≤ 10⁹' },
    restricted: [
      [[0, 2], [2, 4]], [[0, 1], [3, 5]], [[0, 4], [1, 2]],
      [[0, 1], [1, 2], [3, 5], [5, 6]], [[1, 4], [2, 3], [3, 5], [4, 9]],
    ].map(intervals),
    general: [
      [[1, 4], [0, 2], [2, 5]], [[0, 1], [3, 5], [1, 3]], [[7, 8], [3, 4], [0, 1]],
      [[4, 6], [1, 4], [1, 4]], [[1, 5], [1, 3], [2, 4], [3, 4], [4, 5]],
    ].map(intervals),
  },
  grid: {
    primary: 'graph', kind: 'sequence', special: 'even',
    constraint: { zh: 'N × N 方格，僅含 # 和 .', en: 'N × N board of # and .' },
    restricted: ['#./.#', '##/##', '../..', '.#../#.../..#./...#', '..../.##./..../##..'].map(grid),
    general: ['#../.#./..#', '###/..#/..#', '..#/.../#..', '.../.../...', '.#./#.#/.#.', '###/.../###'].map(grid),
  },
  runs: sequence('adhoc', 'sorted', a => 1 + a.slice(1).filter((v, i) => v !== a[i]).length),
  tally: sequence('adhoc', 'distinct', a => a.filter(x => x >= 4).length),
  digits: sequence('math', 'sorted', a => sum(a.map((x, i) => x * (i % 2 ? 3 : 1))) % 10,
    { zh: '每位數字介於 0 和 9', en: 'Digits from 0 to 9' }),
  squares: sequence('math', 'distinct', a => sum(a.map(x => x * x)) % 97, { zh: '1 ≤ aᵢ ≤ 10⁶', en: '1 ≤ aᵢ ≤ 10⁶' }),
  pairs: sequence('ds', 'sorted', a => countPairs(a, (x, y) => x + y === 8),
    { zh: '1 ≤ aᵢ ≤ 10⁶，目標和為 8', en: '1 ≤ aᵢ ≤ 10⁶, target sum 8' }, 'pairs'),
  crossings: sequence('ds', 'distinct', a => countPairs(a, (x, y) => x > y)),
  prefix: sequence('ds', 'sorted', a => sum(a.map((x, i) => x * (a.length - i)))),
  climb: sequence('dp', 'distinct', increasing),
  shifts: sequence('dp', 'sorted', independent),
  distance: sequence('greedy', 'sorted', a => Math.min(...a.map(x => sum(a.map(y => Math.abs(x - y)))))),
  budget: sequence('greedy', 'distinct', a => {
    const prices = a.toSorted((x, y) => x - y);
    return prices.filter((_, i) => sum(prices.slice(0, i + 1)) <= 10).length;
  }, { zh: '1 ≤ 費用 ≤ 10⁵，預算 10', en: 'Cost 1 to 10⁵, budget 10' }),
  echoes: words(s => Array.from(s).filter((c, i) => c === s[i - 1]).length),
  border: words(s => Math.max(0, ...Array.from(s).map((_, i) => s.endsWith(s.slice(0, i)) ? i : 0))),
  relay: tree('chain', depths => Math.max(...depths)),
  leaves: tree('star', (_, degrees) => degrees.filter(x => x === 1).length),
  bounds: {
    primary: 'geometry', kind: 'pairs', special: 'even',
    constraint: { zh: '整數座標，|x|, |y| ≤ 10⁶', en: 'Integer coordinates, |x|, |y| ≤ 10⁶' },
    restricted: [
      [[1, 1], [1, 4]], [[0, 0], [3, 2]], [[-1, 1], [2, -3]], [[1, 0], [1, 2], [2, 1], [2, 0]],
      [[-2, 2], [1, 1], [1, -1], [1, 0]], [[-3, 0], [0, 0], [1, 0], [2, 0]],
    ].map(points),
    general: [
      [[0, 0], [1, 1], [2, 0]], [[-3, 0], [1, 2], [1, 1]], [[1, 3], [1, 1], [1, 0]],
      [[0, -1], [2, 2], [1, -1]], [[2, 2], [2, 2], [2, 2]], [[2, 1], [1, 1], [2, 3], [3, 2], [0, 0]],
    ].map(points),
  },
  rearrange: {
    primary: 'adhoc', kind: 'checker', special: 'even',
    constraint: { zh: '可輸出任一合法排列', en: 'Any valid permutation' },
    restricted: [4, 6, 8, 10, 12].map(permutation),
    general: [3, 5, 7, 9, 11].map(permutation),
  },
} satisfies Record<string, Family>;
