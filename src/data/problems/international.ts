import type { FamilyId } from './toiCamp/cards.ts';

// One group is one score increment. Some plans deliberately have no
// general brute force. A score tier is a discrete approximation to a budget.
export const PLANS = {
  split: ['small', 'joint', 'base', 'special', 'middle', 'full'],
  ladder: ['small', 'base', 'joint', 'special', 'middle', 'large', 'full'],
  parallel: ['early', 'base', 'joint', 'special', 'middle', 'large', 'full'],
  cross: ['small', 'early', 'base', 'joint', 'special', 'middle', 'large', 'full'],
  branch: ['early', 'base', 'joint', 'special', 'middle', 'full'],
  network: ['small', 'path', 'base', 'joint', 'special', 'middle', 'large', 'full'],
  bridges: ['small', 'early', 'path', 'base', 'joint', 'special', 'middle', 'large', 'full'],
  forest: ['small', 'unitPath', 'path', 'unit', 'middle', 'light', 'full'],
  timber: ['unitPath', 'base', 'path', 'unit', 'middle', 'light', 'large', 'full'],
  protocol: ['special', 'loose', 'tight', 'full'],
  budget: ['small', 'special', 'loose', 'tight', 'full'],
  compression: ['loose', 'tight', 'full'],
  improve: ['valid', 'special', 'middle', 'full'],
  optimum: ['small', 'valid', 'special', 'middle', 'full'],
  construct: ['valid', 'joint', 'special', 'middle', 'large', 'full'],
} as const;

export type Plan = keyof typeof PLANS;
export type Group = typeof PLANS[Plan][number];
type Protocol = 'radio' | 'probe' | 'gates';
type Checker = 'palette' | 'tour' | 'teams';
export type FamilyFor<P extends Plan> =
  P extends 'protocol' | 'budget' | 'compression' ? Protocol :
  P extends 'improve' | 'optimum' | 'construct' ? Checker :
  P extends 'forest' | 'timber' ? 'weighted' :
  P extends 'network' | 'bridges' ? 'roads' :
  Exclude<FamilyId, Protocol | Checker | 'roads' | 'rearrange'>;
