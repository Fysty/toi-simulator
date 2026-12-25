// A time limit changes when control returns to the player. It never changes
// the speed of discovery, the quality of a solution or the number of rolls.
import { nextFloat, pick } from '../rng.ts';
import { clamp, SKILL_MAX } from '../util.ts';
import type { Idea, IdeaStage, Progress, Rng, Run, ThinkingStage, Thought } from '../types.ts';

export const THINK_BUDGETS = [5, 15, 30, 'all'] as const;
export const BLIND_SPOT_MINUTES = 45;
export function consecutiveMinutes(run: Run, i: number, simplifying = false) {
  const streak = run.thinkingStreak;
  if (streak?.problem !== i) return 0;
  return simplifying ? streak.simplifying ?? 0 : streak.minutes;
}

export function spendThinkingTime(run: Run, i: number, simplifying: boolean, minutes: number) {
  const streak = run.thinkingStreak?.problem === i ? run.thinkingStreak : { problem: i, minutes: 0 };
  if (simplifying) {
    streak.simplifying = (streak.simplifying ?? 0) + minutes;
    streak.minutes = Math.max(0, streak.minutes - minutes);
  } else {
    streak.minutes += minutes;
    if (streak.simplifying) streak.simplifying = Math.max(0, streak.simplifying - minutes);
  }
  run.thinkingStreak = streak;
}

const CODING_FACTORS = [1, 0.9, 0.8, 0.7, 0.6];
const CODING_SHARE = 0.72; // the old bundled time included finding the idea

export const codingFactor = (idea: Idea | null | undefined) =>
  idea?.codingFactor ?? (idea?.simplified ? 0.8 : undefined);

function newThought(rng: Rng): Thought {
  const total = 0.55 + 0.9 * nextFloat(rng);
  return { remaining: total, total, minutes: 0 };
}

function advance(work: Thought, cost: number, minutes: number) {
  work.minutes += minutes;
  work.remaining = Math.max(0, work.remaining - minutes / cost);
  return work.remaining === 0;
}

export function thinkingStage(work: Thought): ThinkingStage {
  if (work.remaining <= work.total / 3) return 'close';
  return work.remaining <= work.total * 2 / 3 ? 'lead' : 'search';
}

// The implementation skill helps plan the code. Typing speed only matters
// once the player actually starts writing.
export function advanceSimplification(idea: Idea, impl: number, p: number, minutes: number, rng: Rng) {
  const work = idea.simplification ??= newThought(rng);
  const gap = 1 - clamp(impl, 0, SKILL_MAX) / SKILL_MAX;
  if (!advance(work, 2 + (16 + 40 * (1 - p)) * gap ** 2, minutes)) return false;
  idea.codingFactor = pick(rng, CODING_FACTORS);
  return true;
}

export function ideaStage(idea: Idea | null | undefined): IdeaStage | undefined {
  if (!idea) return undefined;
  if (idea.remaining <= 0) {
    const factor = codingFactor(idea);
    return factor === undefined ? 'ready' : factor === 1 ? 'unchanged' : 'simplified';
  }
  return thinkingStage(idea);
}

export const canCode = (stage?: IdeaStage) => stage === 'ready' || stage === 'simplified' || stage === 'unchanged';

// Extra ticks on groups covered by the same solution never create a new roll.
export function planStage(st: Progress, targets: number[]): IdeaStage | undefined {
  if (!st.thinking) return undefined;
  let complete: IdeaStage = 'unchanged';
  for (const j of targets) {
    const stage = ideaStage(st.thinking.ideas[j]);
    if (!canCode(stage)) return stage;
    if (stage === 'ready') complete = 'ready';
    else if (stage === 'simplified' && complete !== 'ready') complete = 'simplified';
  }
  return complete;
}

export const codingMinutes = (bundled: number) => bundled * CODING_SHARE;

// p is the same skill-versus-requirement curve used by bundled attempts.
// At p = .9 / .5 / .1 a typical discovery takes 5 / 11 / 32 minutes.
// A very hard problem can still take more than the entire contest.
export function advanceIdea(st: Progress, j: number, p: number, minutes: number, rng: Rng) {
  const idea = st.thinking!.ideas[j] ??= newThought(rng);
  const cost = 2 + 9 * ((1 - p) / p) ** 0.55;
  return advance(idea, cost, minutes);
}
