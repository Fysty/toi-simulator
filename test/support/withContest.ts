import { CONTESTS } from '../../src/data/contests.ts';
import { HOOKS } from '../../src/data/hooks.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import type { ContestDef, FinalizedResult, GameState } from '../../src/core/types.ts';

interface HookCall {
  week: number;
  score: number;
  r: FinalizedResult;
}

/**
 * Run fn with a test contest installed: its def, and a schedule entry in each
 * of the given weeks. fn gets a list that collects the contest's afterContest
 * hook calls.
 */
export function withContest<T>(def: ContestDef, weeks: number[], fn: (calls: HookCall[]) => T): T {
  const entries = weeks.map((week) => ({ week, type: 'contest' as const, id: def.id }));
  const calls: HookCall[] = [];
  const hook = (state: GameState, r: FinalizedResult, d: ContestDef) => void (d.id === def.id && calls.push({ week: state.week, score: r.score, r }));
  CONTESTS[def.id] = def;
  SCHEDULE.push(...entries);
  HOOKS.afterContest.push(hook);
  try {
    return fn(calls);
  } finally {
    delete CONTESTS[def.id];
    for (const e of entries) SCHEDULE.splice(SCHEDULE.indexOf(e), 1);
    HOOKS.afterContest.splice(HOOKS.afterContest.indexOf(hook), 1);
  }
}
