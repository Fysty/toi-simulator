// Count each problem once. Secondary topics describe mixed techniques only.
import { isTopicId, TOPIC_IDS } from '../../data/topics.ts';
import type { TopicId, TopicRule } from '../types.ts';

export function primaryOf(p: { primary?: TopicId; label?: string; id?: string }) {
  if (!isTopicId(p.primary)) throw new Error(`Missing or invalid primary topic for ${p.id ?? p.label ?? 'problem'}`);
  return p.primary;
}

export function topicGap(ids: TopicId[], rule: TopicRule, remaining = 0) {
  const counts = new Map<TopicId, number>();
  let excess = 0;
  for (const id of ids) {
    const n = (counts.get(id) ?? 0) + 1;
    if (n > rule.maxPerTopic) excess++;
    counts.set(id, n);
  }
  // Each unfilled slot can still introduce one new primary topic.
  const missing = Math.max(0, rule.minDistinct - counts.size - remaining);
  return { excess, missing };
}

export interface TopicPlan {
  rule: TopicRule;
  chosen: TopicId[];
  remaining: number;
  pool?: TopicId[];
}

// Every generated slot can draw from the same pool. Reserve just enough
// slots for unseen topics and prefer staying below the cap. Even an
// impossible rule takes a single pass, with excess minimized before missing.
export function primaryChoices({ rule, chosen, remaining, pool = TOPIC_IDS }: TopicPlan) {
  let best = Infinity;
  const choices: TopicId[] = [];
  for (const id of pool) {
    const { excess, missing } = topicGap([...chosen, id], rule, remaining - 1);
    const penalty = excess * (rule.minDistinct + 1) + missing;
    if (penalty < best) {
      choices.length = 0;
      best = penalty;
    }
    if (penalty === best) choices.push(id);
  }
  if (!choices.length) throw new Error('Empty primary topic pool');
  return choices;
}
