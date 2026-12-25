import { CAMP_CASES, type CampFamily } from '../../data/problems/toiCamp/cases.ts';
import { PLANS, type CampCard, type Group } from '../../data/problems/toiCamp/cards.ts';
import type { Problem, Subtask, Text } from '../types.ts';
import { shapeRules } from './implementation.ts';
import type { CheckBatch } from './stressTypes.ts';

// Skill discounts and fractions of the full implementation time. Times
// include all the groups passed by the same code, even across branches.
const cost: Record<Group, [number, number]> = {
  small: [32, 0.16], path: [26, 0.24], joint: [25, 0.27],
  special: [19, 0.39], middle: [15, 0.47], large: [7, 0.68],
  valid: [23, 0.34], loose: [22, 0.36], tight: [11, 0.59], full: [0, 1],
};

const budgets = {
  radio: { zh: '通訊量', en: 'Communication', caps: ['32N bits', '12N bits', '4N bits'] },
  probe: { zh: '詢問次數', en: 'Queries', caps: ['32N', '8N', '2N'] },
  gates: { zh: '邏輯閘數', en: 'Gates', caps: ['256N', '64N', '16N'] },
};

function rules(c: CampCard, family: CampFamily) {
  const grid = c.family === 'grid';
  const cap = grid ? '1,500' : c.difficulty >= 80 && !family.paths ? '500,000' : '200,000';
  const floor = family.kind === 'checker' || family.kind === 'tree' || family.paths ? 3 : 2;
  const n = floor + ' ≤ N ≤ ' + cap + ' · ';
  const limits = { zh: n + family.constraint.zh, en: n + family.constraint.en };
  const budget = c.family === 'radio' || c.family === 'probe' || c.family === 'gates' ? budgets[c.family] : null;
  const optimum = c.plan === 'optimum' || c.plan === 'improve';
  const special = family.paths ? { zh: '圖為一棵樹', en: 'The graph is a tree' } : shapeRules[family.special];
  const mid = grid ? 'N ≤ 100' : 'N ≤ 2,000';
  const rule = (g: Group): Text => {
    if (budget && (g === 'loose' || g === 'tight' || g === 'full')) {
      const limit = ' ≤ ' + budget.caps[g === 'loose' ? 0 : g === 'tight' ? 1 : 2];
      return { zh: budget.zh + limit, en: budget.en + limit };
    }
    if (g === 'valid') return { zh: '任一合法方案', en: 'Any feasible solution' };
    if (g === 'path') return shapeRules.chain;
    if (g === 'joint') return { zh: mid + '，' + special.zh, en: mid + ', ' + special.en };
    if (g === 'full') return optimum ? { zh: '最佳方案', en: 'Optimal solution' }
      : { zh: '無額外限制', en: 'No additional constraints' };
    const size = g === 'small' ? 'N ≤ ' + (budget ? 10 : grid ? 12 : 16)
      : g === 'middle' ? mid : grid ? 'N ≤ 500' : 'N ≤ 50,000';
    const restriction = g === 'special' ? special : { zh: size, en: size };
    return optimum ? { zh: restriction.zh + '，最佳方案', en: restriction.en + ', optimal' } : restriction;
  };
  return { limits, rule, budget, optimum };
}

const restricted = (g: Group) => g === 'special' || g === 'joint' || g === 'path';

// A small optimum is not a general feasible solution, or vice versa.
// A path fits the tree promise, but need not fit any small N bound.
function covers(g: Group, other: Group) {
  if (g === 'full') return true;
  if (g === 'tight') return other === 'loose' || other === 'small' || other === 'special';
  if (g === 'loose') return other === 'small' || other === 'special';
  if (g === 'special') return other === 'joint' || other === 'path';
  if (g === 'middle' || g === 'large') return other === 'small' || other === 'joint' || (g === 'large' && other === 'middle');
  return false;
}

export function campProblem(c: CampCard, day: number, index: number): Problem {
  const { primary, secondary, difficulty, minutes } = c;
  const family: CampFamily = CAMP_CASES[c.family];
  const { limits, rule, budget, optimum } = rules(c, family);
  const checker = family.kind === 'checker';
  const complex = !!family.paths || family.kind === 'tree' || c.family === 'grid';
  const groups: readonly Group[] = PLANS[c.plan];
  // Only the inputs in a batch determine reference compatibility. Matching
  // the decoded value does not certify the final communication budget.
  const batches = family.paths ? ['paths', 'restricted', 'general'] as const : ['restricted', 'general'] as const;
  function checks(g: Group, j: number): CheckBatch[] {
    return batches.flatMap(id => {
      if (g === 'path' ? id !== 'paths' : restricted(g) && id === 'general') return [];
      const sources = checker ? [] : groups.flatMap((source, k) => {
        if (k === j || source === 'full') return [];
        if (source === 'path' && id !== 'paths') return [];
        return id === 'general' && restricted(source) ? [] : [k];
      });
      return [{
        id, sources, rows: structuredClone(family[id]!),
        generator: budget ? 7 : checker || complex ? 4 : 2, execute: budget || complex ? 2 : 1,
      }];
    });
  }
  const subtasks = groups.map((g, j): Subtask => {
    // The introductory protocol needs only a correct answer on restricted
    // inputs. Even the loosest budget must also handle all other inputs.
    const [discount, fraction] = budget && g === 'special' ? [28, 0.23] : cost[g];
    const covered = groups.flatMap((other, k) => k < j && covers(g, other) ? [k] : []);
    const previous = g === 'special' ? ['joint', 'path'] : g === 'middle' ? ['small']
      : g === 'large' ? ['middle'] : g === 'tight' ? ['loose']
      : g === 'full' ? ['large', 'middle', 'valid', 'tight'] : [];
    const brute = g === 'small' && !budget;
    return {
      points: c.points[j], rule: { ...rule(g) }, req: difficulty - discount, brute, covers: covered,
      dependencies: groups.flatMap((other, from) => previous.includes(other) ? [{ from, insight: 5 }] : []),
      writeMinutes: Math.round(minutes * fraction),
      complexity: brute ? 'simple' : fraction < 0.45 ? 'normal'
        : g === 'full' && (budget || optimum || complex || difficulty >= 75) ? 'intricate' : 'tricky',
      checks: checks(g, j),
      shape: g === 'path' ? 'chain' : !family.paths && restricted(g) ? family.special : 'all',
    };
  });
  return {
    name: { ...c.name }, label: String.fromCharCode(65 + index), day, difficulty, limits, subtasks,
    primary, secondary: secondary ?? primary,
    topics: secondary ? [{ id: primary, w: 0.7 }, { id: secondary, w: 0.3 }] : [{ id: primary, w: 1 }],
    readMinutes: budget ? 8 : complex || checker ? 6 : 5, testKind: family.kind,
    testCosts: { reference: checker ? 0 : budget ? 14 : complex ? 9 : 6, script: checker ? 12 : budget ? 8 : 3 },
  };
}
