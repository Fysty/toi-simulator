// Regional and NHSPC papers are drawn once per session. Materialize only
// the selected cards so saves contain plain problems with their own cases.
import { PLANS, type Card, type Group } from '../../data/problems/highSchool/cards.ts';
import { FAMILIES } from '../../data/problems/highSchool/cases.ts';
import { COMMON, REGIONAL, type RegionalMix } from '../../data/problems/highSchool/regional.ts';
import { STYLES } from '../../data/problems/highSchool/styles.ts';
import { NATIONAL } from '../../data/problems/highSchool/national.ts';
import { shuffle } from '../rng.ts';
import type { ContestDef, Problem, Rng, Subtask, Text, TopicRule } from '../types.ts';
import { shapeRules } from './implementation.ts';
import { topicGap } from './paperTopics.ts';
import { problemCount } from './problems.ts';
import type { CheckBatch } from './stressTypes.ts';

// Some cards share the same family of test inputs. Deal each family at
// most once per paper. If a later slot has no legal option, revisit the
// previous slot in its original shuffled order without rerolling the paper.
function deal(pools: Card[][], rng: Rng, rule?: TopicRule, accept?: (cards: Card[]) => boolean) {
  const choices = pools.map(pool => shuffle(rng, [...pool]));
  const chosen: Card[] = [];
  function fill(): boolean {
    if (chosen.length === choices.length) return accept?.(chosen) ?? true;
    for (const card of choices[chosen.length]) {
      if (chosen.some(c => c.family === card.family)) continue;
      if (rule) {
        const topics = [...chosen.map(c => c.primary), card.primary];
        const gap = topicGap(topics, rule, choices.length - topics.length);
        if (gap.excess || gap.missing) continue;
      }
      chosen.push(card);
      if (fill()) return true;
      chosen.pop();
    }
    return false;
  }
  return fill() ? chosen : null;
}

// Three main problems, one from this year's secondary style and one from
// the common bank. Both styles must be recognizable in the actual paper.
function regional({ main, secondary }: RegionalMix, rng: Rng) {
  const base = REGIONAL[main];
  const extra = REGIONAL[secondary].map(pool => pool.filter(STYLES[secondary].matches));
  const guestSlots = shuffle(rng, [1, 2, 3, 4]);
  const commonSlots = shuffle(rng, [0, 1, 2, 3, 4]);
  for (const guest of guestSlots) {
    if (!extra[guest].length) continue;
    for (const common of commonSlots) {
      if (common === guest) continue;
      const pools = base.map((pool, i) => i === guest ? extra[i] : i === common ? COMMON[i] : pool);
      const chosen = deal(pools, rng, undefined, cards =>
        cards.some((c, i) => i !== guest && i !== common && STYLES[main].matches(c)));
      if (chosen) return chosen;
    }
  }
  throw new Error('No valid regional paper');
}

function national(count: number, rule: TopicRule, rng: Rng) {
  // Keep A and both hard slots. Shorter papers omit one or two middle
  // positions. The remaining cards must meet the existing NHSPC topic rule.
  const omit = shuffle(rng, [2, 3, 4, 5, 6, 7, 8]).slice(0, NATIONAL.length - count);
  const pools = NATIONAL.filter((_, i) => !omit.includes(i));
  const chosen = deal(pools, rng, rule);
  if (!chosen) throw new Error('No valid NHSPC paper');
  return [chosen[0], ...shuffle(rng, chosen.slice(1))];
}

const fullRule = { zh: '無額外限制', en: 'No additional constraints' };
const bound = (n: number) => n.toLocaleString('en-US');
const sizeRule = (n: number): Text => ({ zh: 'N ≤ ' + bound(n), en: 'N ≤ ' + bound(n) });

// The general reference is needed if even one batch lacks a compatible
// implementation. A special solution can only check that same restriction.
export function schoolProblem(c: Card, index: number): Problem {
  const { name, primary, secondary, difficulty, minutes } = c;
  const family = FAMILIES[c.family];
  const { constraint, special, kind } = family;
  const checker = kind === 'checker';
  const grid = c.family === 'grid';
  const maxN = grid ? 1500 : difficulty < 25 ? 10000 : difficulty < 55 ? 200000 : 500000;
  const minN = kind === 'tree' || checker ? 3 : 2;
  const n = minN + ' ≤ N ≤ ' + bound(maxN) + ' · ';
  const plan: readonly (readonly [Group, number])[] = PLANS[c.plan];
  const groups = plan.map(([group]) => group);
  const step = groups.indexOf('middle');
  const rules = {
    small: sizeRule(grid ? 12 : difficulty >= 55 ? 20 : 100),
    special: shapeRules[special], middle: sizeRule(grid ? 100 : 2000), full: fullRule,
  };
  const tree = kind === 'tree';
  function checks(group: Group, j: number): CheckBatch[] {
    const sets = group === 'special' ? ['restricted'] as const
      : group === 'full' ? ['restricted', 'general'] as const : ['general'] as const;
    return sets.map(id => ({
      id, shape: id === 'restricted' ? special : 'all',
      sources: checker ? [] : groups.flatMap((g, k) => {
        if (k === j || g === 'full' || (g === 'special' && id === 'general')) return [];
        return [k];
      }),
      generator: id === 'restricted' ? 2 : tree || grid ? 5 : 3,
      execute: tree || grid ? 2 : 1, rows: structuredClone(family[id]),
    }));
  }

  const subtasks = plan.map(([group, points], j): Subtask => {
    const full = group === 'full';
    const covers = full ? groups.slice(0, j).map((_, k) => k) : group === 'middle' ? [0] : [];
    const from = group === 'middle' ? 0 : full ? step : -1;
    const fraction = { small: 0.34, special: 0.49, middle: 0.68, full: 1 }[group];
    const discount = { small: 25, special: 17, middle: 10, full: 0 }[group];
    const req = Math.max(5, difficulty - Math.min(discount, Math.round(difficulty * (1 - fraction))));
    const hard = tree || grid || checker || primary === 'geometry' || !!secondary;
    return {
      points, req, brute: group === 'small', covers, rule: { ...rules[group] },
      dependencies: from >= 0 ? [{ from, insight: full ? 4 : 5 }] : [],
      shape: group === 'special' ? special : 'all',
      writeMinutes: Math.max(3, Math.round(minutes * fraction)),
      complexity: req < 25 || group === 'small' ? 'simple' : !full || req < 40 ? 'normal'
        : hard && req >= 48 ? 'intricate' : 'tricky',
      checks: checks(group, j),
    };
  });
  return {
    name: { ...name }, day: 0, label: String.fromCharCode(65 + index), primary, secondary: secondary ?? primary,
    topics: secondary ? [{ id: primary, w: 0.7 }, { id: secondary, w: 0.3 }] : [{ id: primary, w: 1 }],
    difficulty, readMinutes: Math.min(9, 2 + Math.floor(minutes / 9)), testKind: kind,
    limits: { zh: n + constraint.zh, en: n + constraint.en }, subtasks,
    testCosts: { reference: checker ? 0 : tree || grid ? 9 : 5, script: checker ? 9 : tree || grid ? 3 : 2 },
  };
}

export function drawSchool(def: ContestDef, rng: Rng) {
  const bank = def.problemBank;
  if (typeof bank === 'object') return regional(bank, rng).map(schoolProblem);
  if (bank === 'nhspc' && def.topicRule) return national(problemCount(def, rng), def.topicRule, rng).map(schoolProblem);
  throw new Error('Invalid school contest bank');
}
