// APIO and IOI use the same input domains, stress checks and coverage rules.
// The two banks set their own skill requirements and implementation times.
import type { Group as SharedGroup } from '../../data/problems/international.ts';
import type { FamilyId } from '../../data/problems/toiCamp/cards.ts';
import { weighted } from '../../data/problems/apio/railway.ts';
import { CAMP_CASES, type CampFamily } from '../../data/problems/toiCamp/cases.ts';
import type { Problem, Subtask, Text, TopicId } from '../types.ts';
import { shapeRules } from './implementation.ts';
import type { CheckBatch } from './stressTypes.ts';

export type Group = SharedGroup | 'mini' | 'wide';

interface Card {
  name: Text;
  primary: TopicId;
  secondary: TopicId;
  family: FamilyId | 'weighted';
  difficulty: number;
  points: number[];
  readMinutes?: number;
  smallLimit?: number;
  outputOnly?: boolean;
}

type Work = Pick<Subtask, 'req' | 'writeMinutes' | 'complexity'>;

const budgets = {
  radio: { zh: '通訊量', en: 'Communication', caps: ['32N bits', '12N bits', '4N bits'] },
  probe: { zh: '詢問次數', en: 'Queries', caps: ['32N', '8N', '2N'] },
  gates: { zh: '邏輯閘數', en: 'Gates', caps: ['256N', '64N', '16N'] },
};
const previous: Partial<Record<Group, Group[]>> = {
  mini: ['small'], base: ['mini', 'small'], joint: ['early'], special: ['joint', 'path'], middle: ['base', 'small'],
  wide: ['middle'], large: ['middle', 'wide'], path: ['unitPath'], unit: ['unitPath'], light: ['unit'],
  tight: ['loose'], full: ['large', 'middle', 'light', 'valid', 'tight'],
};

type Family = CampFamily | typeof weighted;
type Domain = 'unitPath' | 'paths' | 'unit' | 'light' | 'restricted' | 'general';

function domains(family: Family, group: Group): Domain[] {
  if ('unitPath' in family) {
    if (group === 'unitPath') return ['unitPath'];
    if (group === 'path') return ['unitPath', 'paths'];
    if (group === 'unit') return ['unitPath', 'unit'];
    if (group === 'light') return ['unitPath', 'unit', 'light'];
    return ['unitPath', 'paths', 'unit', 'light', 'general'];
  }
  if (group === 'path') return ['paths'];
  const subset: Domain[] = family.paths ? ['paths', 'restricted'] : ['restricted'];
  return ['early', 'joint', 'special'].includes(group) ? subset : [...subset, 'general'];
}

function constraints(c: Card, family: Family) {
  const grid = c.family === 'grid';
  const cap = grid ? '1,500' : c.difficulty >= 80 && family.kind !== 'tree' && c.family !== 'roads' ? '500,000' : '200,000';
  const floor = family.kind === 'checker' || family.kind === 'tree' || c.family === 'roads' ? 3 : 2;
  const n = floor + ' ≤ N ≤ ' + cap + ' · ';
  const limits = {
    zh: (c.outputOnly ? '只需繳交輸出 · ' : '') + n + family.constraint.zh,
    en: (c.outputOnly ? 'Output only · ' : '') + n + family.constraint.en,
  };
  const budget = c.family === 'radio' || c.family === 'probe' || c.family === 'gates' ? budgets[c.family] : null;
  const bounds = grid ? [12, 35, 100, 500] : [c.family === 'weighted' ? 12 : 14, 200, 2_000, 50_000];
  const size = (group: Group) => {
    if (group === 'small') return c.smallLimit ?? bounds[0];
    if (group === 'mini') return grid ? 20 : 50;
    if (group === 'wide') return grid ? 250 : 10_000;
    if (group === 'early' || group === 'base') return bounds[1];
    if (group === 'joint' || group === 'middle') return bounds[2];
    if (group === 'large') return bounds[3];
    return Infinity;
  };
  function rule(g: Group): Text {
    if (budget && (g === 'loose' || g === 'tight' || g === 'full')) {
      const suffix = ' ≤ ' + budget.caps[g === 'loose' ? 0 : g === 'tight' ? 1 : 2];
      return { zh: budget.zh + suffix, en: budget.en + suffix };
    }
    if (g === 'valid') return { zh: '任一合法方案', en: 'Any feasible solution' };
    if (g === 'unitPath') return { zh: '樹為一條鏈，所有 W = 1', en: 'Path, all W = 1' };
    if (g === 'unit') return { zh: '所有 W = 1', en: 'All W = 1' };
    if (g === 'light') return { zh: 'W ≤ 10', en: 'W ≤ 10' };
    if (g === 'path') return { zh: '圖為一條鏈', en: 'Path graph' };
    const parts: Text[] = [];
    if (Number.isFinite(size(g))) {
      const bound = 'N ≤ ' + size(g).toLocaleString('en-US');
      parts.push({ zh: bound, en: bound });
    }
    if ((g === 'early' || g === 'joint' || g === 'special') && 'special' in family) {
      parts.push(family.paths ? { zh: '圖為一棵樹', en: 'Tree' } : shapeRules[family.special]);
    }
    if (family.kind === 'checker') parts.push({ zh: '最佳方案', en: 'Optimal solution' });
    return parts.length ? { zh: parts.map(t => t.zh).join('，'), en: parts.map(t => t.en).join(', ') }
      : { zh: '無額外限制', en: 'No additional constraints' };
  }
  return { limits, rule, size, budget };
}

export function internationalProblem<G extends Group>(
  c: Card, groups: readonly G[], day: number, index: number, intricate: boolean,
  work: (group: G, index: number, budget: boolean) => Work,
): Problem {
  const { primary, secondary, difficulty } = c;
  const family: Family = c.family === 'weighted' ? weighted : CAMP_CASES[c.family];
  const { limits, rule, size, budget } = constraints(c, family);
  const inputs = groups.map(g => domains(family, g));
  const batches: Partial<Record<Domain, CheckBatch['rows']>> = family;
  const checker = family.kind === 'checker';
  intricate ||= checker || !!budget;
  const subtasks = groups.map((g, j): Subtask => {
    // Coverage requires the whole input range and the right objective.
    // For checking tiny instances only the input domain matters.
    const covers = groups.flatMap((other, k) => {
      if (k >= j) return [];
      if (g === 'full') return [k];
      if (g === 'valid' || other === 'valid' || size(g) < size(other)) return [];
      return inputs[k].every(id => inputs[j].includes(id)) ? [k] : [];
    });
    const checks: CheckBatch[] = inputs[j].map(id => ({
      id, rows: structuredClone(batches[id]!),
      sources: checker ? [] : inputs.flatMap((batches, k) => k !== j && groups[k] !== 'full' && batches.includes(id) ? [k] : []),
      generator: budget ? 6 : intricate ? 4 : 3, execute: budget || checker ? 2 : 1,
    }));
    const brute = g === 'small' && !budget;
    const { req, writeMinutes, complexity } = work(g, j, !!budget);
    return {
      points: c.points[j], rule: rule(g), req, brute, covers,
      dependencies: covers.filter(k => previous[g]?.includes(groups[k])).map(from => ({ from, insight: 5 })),
      writeMinutes, complexity,
      checks, shape: g === 'path' || g === 'unitPath' ? 'chain'
        : 'special' in family && !family.paths && !inputs[j].includes('general') ? family.special : 'all',
    };
  });
  return {
    name: { ...c.name }, label: String.fromCharCode(65 + index), day, difficulty, limits, subtasks,
    primary, secondary, topics: [{ id: primary, w: 0.7 }, { id: secondary, w: 0.3 }],
    readMinutes: c.readMinutes ?? (budget ? 8 : intricate ? 7 : 5), testKind: family.kind,
    testCosts: { reference: checker ? 0 : budget ? 14 : intricate ? 10 : 7, script: checker ? 12 : budget ? 8 : 3 },
  };
}
