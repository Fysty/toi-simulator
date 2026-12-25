// Each position has its own pool. The seed also identifies the NPC field and events.
import { prelimPapers } from '../../src/core/contest/prelim.ts';
import { createRng } from '../../src/core/rng.ts';
import { rollTalent } from '../../src/core/player.ts';
import { rollRegion } from '../../src/core/region.ts';
import { newGame } from '../../src/core/game.ts';
import { startContest } from '../../src/core/contestSession.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';
import { PRELIM_POOLS, type PrelimProblem } from '../../src/data/problems/toiPrelim/index.ts';

export const pools = PRELIM_POOLS;
export const { combinations, candidates, draw } = prelimPapers;
export const code = (seed: number) => String(seed).padStart(6, '0');
export const freshSeed = (previous?: PrelimProblem[], random = Math.random) => prelimPapers.freshSeed(previous, random);

export function startPaper(seed: number, debug = 56) {
  const game = newGame({ seed, name: '小明', backgroundId: 'ordinary' });
  Object.assign(game.player, { impl: 56, speed: 56, debug, stress: 20, energy: 100, motivation: 60 });
  for (const topic of TOPIC_IDS) game.player.skills[topic] = 56;
  // Legacy demo codes roll talent and region, before the career added parent rolls.
  game.rng = createRng(seed);
  rollTalent(game.rng);
  rollRegion(game.rng);
  game.week = 31;
  game.pendingContest = startContest(CONTESTS.toiPrelim, game.player, game.rng, {
    entered: true, week: 31, year: 1, papers: [structuredClone(draw(seed))],
  });
  return game;
}
