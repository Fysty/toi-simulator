import { advanceWeek, newGame } from '../../src/core/game.ts';
import { weekInfo } from '../../src/core/calendar.ts';
import { startContest } from '../../src/core/contestSession.ts';
import { contestDef, rollField } from '../../src/core/region.ts';
import type { ActivityId, RegionId } from '../../src/core/types.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';

export type Event = RegionId | 'nhspc';
export const defaultLevel = (event: Event) => event === 'nhspc' ? 60 : 47;
export const code = (seed: number) => String(seed).padStart(6, '0');

export const clubPlan: ActivityId[] = ['club', 'judge', 'study', 'rest'];

export function startTerm(region: RegionId, seed: number) {
  const game = newGame({ region, seed });
  while (weekInfo(game.week).vacation) {
    advanceWeek(game, { plan: ['judge', 'book', 'study', 'rest', 'sports', 'rest'], focus: 'math' });
  }
  return game;
}

export function startPaper(event: Event, seed: number, level = defaultLevel(event)) {
  const game = newGame({ seed, region: event === 'nhspc' ? undefined : event });
  const id = event === 'nhspc' ? event : 'regional';
  const def = rollField(contestDef(game, id), game.rng);
  Object.assign(game.player, { impl: level, speed: level, debug: level, stress: 20, energy: 100, motivation: 60 });
  for (const topic of TOPIC_IDS) game.player.skills[topic] = level;
  game.week = SCHEDULE.find(e => e.type === 'contest' && e.id === id)!.week;
  game.pendingContest = startContest(def, game.player, game.rng, { entered: true, week: game.week, year: 1 });
  return game;
}

export function nextSeed(event: Event, previous: string[], random = Math.random) {
  const start = Math.floor(random() * 1_000_000);
  // A code must replay by itself. Try ordinary seeds until all titles change.
  for (let i = 0; i < 128; i++) {
    const seed = (start + i) % 1_000_000;
    const next = startPaper(event, seed).pendingContest!.problemsByDay[0];
    if (next.every(p => !previous.includes(p.name.zh))) return seed;
  }
  return null;
}
