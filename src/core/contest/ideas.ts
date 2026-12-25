// A time limit changes when control returns to the player. It never changes
// the speed of discovery, the quality of a solution or the number of rolls.
import { nextFloat } from '../rng.ts';
import type { Idea, IdeaStage, Progress, Rng, Run } from '../types.ts';

export const THINK_BUDGETS = [5, 15, 30, 'all'] as const;
export const BLIND_SPOT_MINUTES = 45;
export const consecutiveMinutes = (run: Run, i: number) =>
  run.thinkingStreak?.problem === i ? run.thinkingStreak.minutes : 0;

export const SIMPLIFY_MINUTES = 5;
export const SIMPLIFY_FACTOR = 0.8;
const CODING_SHARE = 0.72; // the old bundled time included finding the idea

export function ideaStage(idea: Idea | null | undefined): IdeaStage | undefined {
  if (!idea) return undefined;
  if (idea.remaining <= 0) return idea.simplified ? 'simplified' : 'ready';
  if (idea.remaining <= idea.total / 3) return 'close';
  return idea.remaining <= idea.total * 2 / 3 ? 'lead' : 'search';
}

export const canCode = (stage?: IdeaStage) => stage === 'ready' || stage === 'simplified';

// Extra ticks on groups covered by the same solution never create a new roll.
export function planStage(st: Progress, targets: number[]): IdeaStage | undefined {
  if (!st.thinking) return undefined;
  let complete: IdeaStage = 'simplified';
  for (const j of targets) {
    const stage = ideaStage(st.thinking.ideas[j]);
    if (!canCode(stage)) return stage;
    if (stage === 'ready') complete = 'ready';
  }
  return complete;
}

export const codingMinutes = (bundled: number, stage?: IdeaStage) =>
  bundled * CODING_SHARE * (stage === 'simplified' ? SIMPLIFY_FACTOR : 1);

// p is the same skill-versus-requirement curve used by bundled attempts.
// At p = .9 / .5 / .1 a typical discovery takes 5 / 11 / 32 minutes.
// A very hard problem can still take more than the entire contest.
export function advanceIdea(st: Progress, j: number, p: number, minutes: number, rng: Rng) {
  const ideas = st.thinking!.ideas;
  if (!ideas[j]) {
    const total = 0.55 + 0.9 * nextFloat(rng);
    ideas[j] = { remaining: total, total, minutes: 0 };
  }
  const idea = ideas[j];
  idea.minutes += minutes;
  const cost = 2 + 9 * ((1 - p) / p) ** 0.55;
  idea.remaining = Math.max(0, idea.remaining - minutes / cost);
  return idea.remaining === 0;
}
