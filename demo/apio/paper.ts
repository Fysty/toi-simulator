import { drawApio } from '../../src/core/contest/apio.ts';
import { startContest } from '../../src/core/contestSession.ts';
import { newGame } from '../../src/core/game.ts';
import { createRng } from '../../src/core/rng.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';

export function nextSeed(seed: number, random = Math.random) {
  const seen = new Set(drawApio(createRng(seed)).problems.map(p => p.name.zh));
  const start = Math.floor(random() * 1_000_000);
  for (let i = 0; i < 256; i++) {
    const candidate = (start + i) % 1_000_000;
    if (drawApio(createRng(candidate)).problems.every(p => !seen.has(p.name.zh))) return candidate;
  }
  return null;
}

// Standalone international ranking. The TOI final only belongs to a game
// with both camp stages completed. Changing level preserves the field.
export function startApio(seed: number, level: number) {
  const game = newGame({ seed });
  Object.assign(game.player, { speed: level, impl: level, debug: level, stress: 20, energy: 100, motivation: 60 });
  for (const id of TOPIC_IDS) game.player.skills[id] = level;
  game.week = SCHEDULE.find(e => e.type === 'contest' && e.id === 'apio')!.week;
  const { problems, edition } = drawApio(createRng(seed));
  game.pendingContest = startContest(CONTESTS.apio, game.player, game.rng, {
    week: game.week, year: 0, entered: true, apio: edition, papers: [problems],
  });
  return game;
}
