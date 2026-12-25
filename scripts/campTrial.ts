import { newGame } from '../src/core/game.ts';
import { autoFinish, startContest } from '../src/core/contestSession.ts';
import { createRng, shuffle } from '../src/core/rng.ts';
import {
  cohortField, commitPrelim, commitStage2, computePrelim, computeStage2, createCohort, grown,
} from '../src/core/selection.ts';
import { playerEntity } from '../src/core/contest/model.ts';
import type { ContestDef } from '../src/core/types.ts';
import { TOPIC_IDS } from '../src/data/topics.ts';

export const profiles = { developing: 58, balanced: 64, specialist: 64, strong: 70, advanced: 76 };

export function playCamps(seed: number, profile: string, level: number, first: ContestDef, second: ContestDef) {
  const game = newGame({ seed });
  const { player, rng } = game;
  const strong = shuffle(createRng(100_000 + seed), [...TOPIC_IDS]).slice(0, 2);
  Object.assign(player, { speed: level, impl: level, debug: level, stress: 20, motivation: 60, energy: 100 });
  for (const topic of TOPIC_IDS) {
    player.skills[topic] = level + (profile === 'specialist' ? strong.includes(topic) ? 24 : -8 : 0);
  }
  // With no practice weeks recorded the normal daily score uses a 50% share.
  createCohort(game, first, 0);
  const one = autoFinish(startContest(first, player, rng, cohortField(game, first, 0)!), rng);
  const result = computePrelim(game, one, player, first)!;
  const entry = { game, one, rank: result.me.rank, cutoff: result.summary.cutoff };
  if (!result.inside) return { ...entry, two: null };

  commitPrelim(game, result);
  const growth = second.cohortGrowth ?? 0;
  const { skills, speed, impl, debug } = grown(playerEntity(player), growth);
  Object.assign(player, { skills, speed, impl, debug });
  const next = createRng(200_000 + seed);
  const two = autoFinish(startContest(second, player, next, cohortField(game, second, 0)!), next);
  commitStage2(game, computeStage2(game, two, player)!);
  return { ...entry, two };
}
