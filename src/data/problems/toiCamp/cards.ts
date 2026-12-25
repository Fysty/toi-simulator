import type { Text, TopicId } from '../../../core/types.ts';
import { CAMP_CASES } from './cases.ts';

// Only genuine continuations are hints. A more general solution can earn
// points for a special case without sharing its idea.
export const PLANS = {
  split: ['small', 'special', 'middle', 'full'],
  range: ['small', 'middle', 'special', 'large', 'full'],
  cross: ['small', 'joint', 'special', 'middle', 'full'],
  layered: ['small', 'joint', 'special', 'middle', 'large', 'full'],
  branch: ['joint', 'special', 'middle', 'large', 'full'],
  network: ['small', 'path', 'special', 'middle', 'full'],
  nested: ['small', 'path', 'joint', 'special', 'middle', 'large', 'full'],
  // Feasibility and optimality, or successively tighter resource budgets.
  optimum: ['small', 'valid', 'special', 'full'],
  improve: ['valid', 'special', 'middle', 'full'],
  budget: ['small', 'loose', 'tight', 'full'],
  protocol: ['special', 'loose', 'tight', 'full'],
} as const;

export type Plan = keyof typeof PLANS;
export type Group = typeof PLANS[Plan][number];
export type FamilyId = keyof typeof CAMP_CASES;
type Budget = 'radio' | 'probe' | 'gates';
type Optimum = 'palette' | 'tour' | 'teams';
type FamilyFor<P extends Plan> =
  P extends 'budget' | 'protocol' ? Budget :
  P extends 'optimum' | 'improve' ? Optimum :
  P extends 'network' | 'nested' ? 'roads' :
  Exclude<FamilyId, Budget | Optimum | 'roads'>;

export interface CampCard {
  name: Text;
  family: FamilyId;
  plan: Plan;
  primary: TopicId;
  secondary?: TopicId;
  difficulty: number;
  minutes: number;
  points: number[];
}

export function card<P extends Plan>(
  zh: string, en: string, family: FamilyFor<P>, plan: P, difficulty: number, minutes: number,
  points: number[] & { length: typeof PLANS[P]['length'] }, secondary?: TopicId, primary?: TopicId,
): CampCard {
  return { name: { zh, en }, family, plan, primary: primary ?? CAMP_CASES[family].primary, secondary, difficulty, minutes, points };
}

export const isScored = (c: CampCard) => c.plan === 'budget' || c.plan === 'protocol' || c.plan === 'optimum' || c.plan === 'improve';
