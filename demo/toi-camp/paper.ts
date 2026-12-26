import { newGame } from '../../src/core/game.ts';
import { weekInfo } from '../../src/core/calendar.ts';
import { learnFromContest } from '../../src/core/game/contestLearning.ts';
import { statsSnapshot } from '../../src/core/history.ts';
import { addQual } from '../../src/core/player.ts';
import { autoFinish, startContest, startNextRound } from '../../src/core/contestSession.ts';
import { drawCamp, type Camp } from '../../src/core/contest/camp.ts';
import { createRng } from '../../src/core/rng.ts';
import { cohortField, commitPrelim, computePrelim, createCohort } from '../../src/core/selection.ts';
import type { GameState } from '../../src/core/types.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';

// The code always identifies both mocks, even when jumping straight to
// round two or changing player strength.
export const papers = (stage: Camp, seed: number) => drawCamp(stage, CONTESTS[stage].topicRule!, createRng(seed));

export function nextSeed(stage: Camp, seed: number, random = Math.random) {
  const previous = new Set(papers(stage, seed).flat().map(p => p.name.zh));
  const start = Math.floor(random() * 1_000_000);
  for (let i = 0; i < 256; i++) {
    const candidate = (start + i) % 1_000_000;
    if (papers(stage, candidate).flat().every(p => !previous.has(p.name.zh))) return candidate;
  }
  return null;
}

function prepareField(game: GameState, stage: Camp) {
  // Direct stage-two entry previews a real qualifying cohort and keeps
  // its mock scores for the weighted estimate. Never change career ranks.
  const def = CONTESTS.toi1;
  for (let i = 0; i < 128; i++) {
    createCohort(game, def, 0);
    if (stage === 'toi1') return;
    const one = startContest(def, game.player, game.rng, cohortField(game, def, 0)!);
    const result = computePrelim(game, autoFinish(one, game.rng), game.player, def)!;
    if (result.inside) {
      commitPrelim(game, result);
      return;
    }
  }
  throw new Error('Could not sample a qualifying stage-one result');
}

export function nextMock(game: GameState) {
  const session = game.pendingContest!;
  learnFromContest(game.player, session, () => {});
  game.week += session.dayGap!;
  startNextRound(session, game.player, game.rng, { week: game.week });
}

/** Start at the same boundary as a weekly game with a pending first mock.
 * The optional skip still plays a real paper and stops before settlement. */
export function campWeekPreview(stage: Camp, seed: number, level: number, review: boolean) {
  const game = startCamp(stage, seed, level);
  const info = weekInfo(game.week);
  addQual(game.player, stage, info.year);
  game.startStats = statsSnapshot(game.player);
  game.log.push({ week: game.week, label: info.label, messages: [], plan: [], focus: null, stats: game.startStats });
  game.week++;
  if (review) autoFinish(game.pendingContest!, game.rng);
  return game;
}

export function startCamp(stage: Camp, seed: number, level: number, second = false) {
  const game = newGame({ seed });
  const def = CONTESTS[stage];
  Object.assign(game.player, { speed: level, impl: level, debug: level, stress: 20, energy: 100, motivation: 60 });
  for (const id of TOPIC_IDS) game.player.skills[id] = level;
  prepareField(game, stage);
  game.week = SCHEDULE.find(e => e.type === 'contest' && e.id === stage)!.week;
  const session = startContest(def, game.player, game.rng, {
    ...cohortField(game, def, 0), papers: papers(stage, seed),
    week: game.week, startWeek: game.week, year: 0, entered: true, staged: true,
  });
  game.pendingContest = session;
  if (second) {
    autoFinish(session, game.rng);
    nextMock(game);
  }
  return game;
}
