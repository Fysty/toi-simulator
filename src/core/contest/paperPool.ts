// Fixed slot pools keep the code-to-paper mapping separate from random draws.
// The upper digits distinguish fields and events for the same set of problems.
import { primaryOf, topicGap } from './paperTopics.ts';
import type { TopicId, TopicRule } from '../types.ts';

const CODES = 1_000_000;

export function paperPool<T extends { id: string; primary?: TopicId }>(pools: T[][], rule: TopicRule) {
  const combinations = pools.reduce((n, pool) => n * pool.length, 1);
  if (!pools.length || !combinations || combinations > CODES) throw new Error('Invalid pool size for six-digit codes');
  for (const p of pools.flat()) primaryOf(p);

  function draw(seed: number) {
    let index = seed % combinations;
    return pools.map((pool) => {
      const card = pool[index % pool.length];
      index = Math.floor(index / pool.length);
      return card;
    });
  }

  const eligible: number[] = [];
  const ids: string[][] = [];
  for (let i = 0; i < combinations; i++) {
    const paper = draw(i);
    const { excess, missing } = topicGap(paper.map(primaryOf), rule);
    ids.push(paper.map((p) => p.id));
    if (!excess && !missing && new Set(ids[i]).size === pools.length) eligible.push(i);
  }

  function candidates(previous?: T[]) {
    if (!previous) return eligible;
    const exclude = new Set(previous.map((p) => p.id));
    return eligible.filter((i) => ids[i].every((id) => !exclude.has(id)));
  }

  function freshSeed(previous: T[] | undefined, random: () => number) {
    const choices = candidates(previous);
    if (!choices.length) return null;
    const index = choices[Math.floor(random() * choices.length)];
    const variants = Math.ceil((CODES - index) / combinations);
    return index + combinations * Math.floor(random() * variants);
  }
  return { combinations, draw, candidates, freshSeed };
}
