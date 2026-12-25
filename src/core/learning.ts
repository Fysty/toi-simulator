import { TOPIC_BY_ID, TOPIC_IDS } from '../data/topics.ts';
import type { Player, TopicId } from './types.ts';

// Global balance knobs (tune with `npm run simulate`).
// A softer cap keeps skill closer to linear in talent × practice, so the wide
// talent spread (player.ts) and the amount of practice both show in results.
// Target (DESIGN.md §3.3): a median grinder ends 高三 around 50, short of the
// ~60+ needed for 二階; balanced players a few points lower. (0.43 with 9
// topics; 0.39 since 實作 left the topics and 8 share the practice.)
export const LEARN_RATE = 0.39;
export const SKILL_SOFTCAP = 40; // larger = slower diminishing returns

// How much a study session on `topicId` raises the skill.
// - diminishing returns: each point is harder than the last
// - prerequisites: learning far beyond your foundations is slow
// - motivation and fatigue scale everything (mildly: practice time dominates)
export function learnGain(p: Player, topicId: TopicId, base: number) {
  const cur = p.skills[topicId];
  const prereq = TOPIC_BY_ID[topicId].prereq;
  const foundation = prereq.length ? Math.min(...prereq.map((id) => p.skills[id])) : Infinity;
  const prereqFactor = cur > foundation + 10 ? 0.4 : 1;
  const diminishing = 1 / (1 + cur / SKILL_SOFTCAP);
  const mood = 0.6 + p.motivation / 250;
  const fatigue = fatigueFactor(p.energy);
  return base * LEARN_RATE * p.talent * diminishing * mood * fatigue * prereqFactor;
}

// Tired study is less efficient: full speed above 30 energy, 70% when empty.
export const fatigueFactor = (energy: number) => 0.7 + 0.3 * Math.max(0, Math.min(1, energy / 30));

export function learn(p: Player, topicId: TopicId, base: number) {
  const gain = learnGain(p, topicId, base);
  p.skills[topicId] += gain;
  return gain;
}

// Same diminishing curve for the general skills (speed, debug, impl).
export const GENERAL_STATS = ['speed', 'debug', 'impl'] as const;
export type GeneralStat = (typeof GENERAL_STATS)[number];
export function grow(p: Player, stat: GeneralStat, base: number) {
  p[stat] += (base * p.talent) / (1 + p[stat] / 40);
}

// Weakest topic whose prerequisites are in reasonable shape.
export function weakestTopic(p: Player): TopicId {
  let best: TopicId | null = null;
  for (const id of TOPIC_IDS) {
    const prereq = TOPIC_BY_ID[id].prereq;
    const ready = prereq.every((r) => p.skills[r] >= p.skills[id] + 5);
    if (!ready && prereq.length) continue;
    if (best === null || p.skills[id] < p.skills[best]) best = id;
  }
  return best ?? TOPIC_IDS[0];
}

export const averageSkill = (p: Player) =>
  TOPIC_IDS.reduce((s, id) => s + p.skills[id], 0) / TOPIC_IDS.length;
