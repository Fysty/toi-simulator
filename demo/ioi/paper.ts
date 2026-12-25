import { drawIoi, drawIoiCards } from '../../src/core/contest/ioi.ts';
import { startContest } from '../../src/core/contestSession.ts';
import { newGame } from '../../src/core/game.ts';
import { createRng } from '../../src/core/rng.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';

const titles = (seed: number) => drawIoiCards(createRng(seed)).days.flat().map(c => c.name.zh);

export function nextSeed(seed: number, random = Math.random) {
  const seen = new Set(titles(seed));
  const start = Math.floor(random() * 1_000_000);
  for (let i = 0; i < 256; i++) {
    const candidate = (start + i) % 1_000_000;
    if (titles(candidate).every(title => !seen.has(title))) return candidate;
  }
  return null;
}

export function startIoi(seed: number, level: number) {
  const game = newGame({ seed });
  Object.assign(game.player, { speed: level, impl: level, debug: level, stress: 20, energy: 100, motivation: 60 });
  for (const id of TOPIC_IDS) game.player.skills[id] = level;
  game.week = SCHEDULE.find(e => e.type === 'contest' && e.id === 'ioi')!.week;
  const { days, edition } = drawIoi(createRng(seed));
  game.pendingContest = startContest(CONTESTS.ioi, game.player, game.rng, {
    week: game.week, year: 0, entered: true, pauseDays: true, ioi: edition, papers: days,
  });
  return game;
}
