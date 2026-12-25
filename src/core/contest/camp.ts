import { isScored, type CampCard } from '../../data/problems/toiCamp/cards.ts';
import { FIRST } from '../../data/problems/toiCamp/first.ts';
import { SECOND } from '../../data/problems/toiCamp/second.ts';
import { chance, normal, shuffle } from '../rng.ts';
import type { Rng, TopicRule } from '../types.ts';
import { campProblem } from './campProblem.ts';
import { topicGap } from './paperTopics.ts';

export type Camp = 'toi1' | 'toi2';

// At stage one, the setters' estimates are noisy. Reserve the easiest
// band for the first A, then sort once by those estimates. Stage two
// carries no information in the letters.
function order(cards: CampCard[], first: boolean, day: number, rng: Rng) {
  if (!first) return shuffle(rng, cards);
  const fixed = day === 0 ? 1 : 0;
  const rest = cards.slice(fixed).map(c => ({ c, estimate: normal(rng, c.difficulty, 10) }));
  return [...cards.slice(0, fixed), ...rest.sort((a, b) => a.estimate - b.estimate).map(x => x.c)];
}

export function drawCamp(stage: Camp, rule: TopicRule, rng: Rng, previous: string[] = []) {
  const first = stage === 'toi1';
  const bands = first ? FIRST : SECOND;
  const target = (first ? 2 : 3) + Number(chance(rng, 0.5));
  const seen = new Set(previous);
  const slots = [...bands, ...bands].map(pool => shuffle(rng, [...pool])
    .sort((a, b) => Number(seen.has(a.name.zh)) - Number(seen.has(b.name.zh))));
  const chosen: CampCard[] = [];
  // Search in the shuffled order. Try a wholly fresh pair first, then the
  // other allowed count of graded tasks before reusing a past title.
  function fill(left: number, fresh: boolean): boolean {
    const k = chosen.length;
    if (left < 0 || left > slots.length - k) return false;
    if (k === slots.length) return true;
    for (const c of slots[k]) {
      if (fresh && seen.has(c.name.zh)) break;
      if (chosen.some(other => other.family === c.family)) continue;
      const gap = topicGap([...chosen.map(other => other.primary), c.primary], rule, slots.length - k - 1);
      if (gap.excess || gap.missing) continue;
      chosen.push(c);
      if (fill(left - Number(isScored(c)), fresh)) return true;
      chosen.pop();
    }
    return false;
  }
  const other = (first ? 5 : 7) - target;
  if (!fill(target, true) && !fill(other, true) && !fill(target, false)) throw new Error('No valid camp pair');
  return [0, 1].map(day => {
    const cards = chosen.slice(day * 4, day * 4 + 4);
    return order(cards, first, day, rng).map((card, i) => campProblem(card, day, i));
  });
}
