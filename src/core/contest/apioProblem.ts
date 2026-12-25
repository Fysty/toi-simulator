import { PLANS, type ApioCard, type Group } from '../../data/problems/apio/cards.ts';
import { internationalProblem } from './internationalProblem.ts';

// Cost of a single implementation, including every group that it covers.
// An accessible special case can be independent of the main solution.
const cost: Record<Group, [discount: number, share: number]> = {
  small: [46, 0.12], early: [43, 0.13], base: [37, 0.21], joint: [34, 0.24],
  special: [27, 0.30], middle: [25, 0.34], large: [14, 0.49], full: [0, 1],
  unitPath: [43, 0.13], path: [34, 0.24], unit: [32, 0.28], light: [21, 0.39],
  valid: [38, 0.20], loose: [33, 0.28], tight: [21, 0.39],
};

export function apioProblem(c: ApioCard, index: number) {
  const { difficulty, minutes } = c;
  const intricate = c.style === 'implementation' || c.style === 'interactive' || c.style === 'construction';
  return internationalProblem(c, PLANS[c.plan], 0, index, intricate, (g, _j, budget) => {
    const [discount, fraction] = budget && g === 'special' ? [40, 0.18] : cost[g];
    // Even the hardest problems offer partial credit. On more approachable
    // problems a direct full solution can fit alongside two other attempts.
    const req = (g === 'full' ? difficulty : Math.min(94, difficulty)) - discount;
    const share = g === 'full' && difficulty <= 82 ? 0.8 : fraction;
    return {
      req,
      writeMinutes: Math.round(minutes * share),
      complexity: g === 'small' && !budget ? 'simple' : fraction < 0.30 ? 'normal'
        : intricate || (g === 'full' && difficulty >= 85) ? 'intricate' : 'tricky',
    };
  });
}
