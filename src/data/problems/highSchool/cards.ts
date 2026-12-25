// A title selects a family of legal inputs and a scoring plan. The plan
// determines which restrictions help with a larger solution and which stand
// alone. Difficulty and base writing time belong to the individual problem.
import { FAMILIES } from './cases.ts';
import type { Text, TopicId } from '../../../core/types.ts';

export type Group = 'small' | 'special' | 'middle' | 'full';
export const PLANS = {
  short:  [['small', 40], ['full', 60]],
  narrow: [['special', 35], ['full', 65]],
  rich:   [['small', 50], ['middle', 25], ['full', 25]],
  ladder: [['small', 25], ['middle', 30], ['full', 45]],
  split:  [['small', 20], ['special', 30], ['full', 50]],
  fork:   [['small', 15], ['special', 20], ['middle', 30], ['full', 35]],
  steep:  [['small', 10], ['special', 15], ['middle', 20], ['full', 55]],
} as const satisfies Record<string, readonly [Group, number][]>;

export interface Card {
  name: Text;
  family: keyof typeof FAMILIES;
  plan: keyof typeof PLANS;
  primary: TopicId;
  secondary?: TopicId;
  difficulty: number;
  minutes: number;
}

export function card(
  zh: string, en: string, family: Card['family'], plan: Card['plan'],
  difficulty: number, minutes: number, secondary?: TopicId,
): Card {
  return { name: { zh, en }, primary: FAMILIES[family].primary, family, plan, difficulty, minutes, secondary };
}
