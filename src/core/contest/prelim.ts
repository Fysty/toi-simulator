import { CONTESTS } from '../../data/contests.ts';
import { PRELIM_POOLS } from '../../data/problems/toiPrelim/index.ts';
import { pick } from '../rng.ts';
import type { Rng } from '../types.ts';
import { paperPool } from './paperPool.ts';

export const prelimPapers = paperPool(PRELIM_POOLS, CONTESTS.toiPrelim.topicRule!);

// The career already has a seeded field and event stream. It only needs
// the combination index, not the additional digits of a demo replay code.
export function drawPrelim(rng: Rng) {
  const choices = prelimPapers.candidates();
  if (!choices.length) throw new Error('No eligible TOI preliminary paper');
  return structuredClone(prelimPapers.draw(pick(rng, choices)));
}
