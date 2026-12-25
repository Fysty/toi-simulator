import { CONTESTS } from '../../src/data/contests.ts';
import { HOOKS } from '../../src/data/hooks.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';

/**
 * Run fn with a test contest installed: its def, and a schedule entry in each
 * of the given weeks. fn gets a list that collects the contest's afterContest
 * hook calls.
 */
export function withContest(def, weeks, fn) {
  const entries = weeks.map((week) => ({ week, type: 'contest', id: def.id }));
  const calls = [];
  const hook = (state, r, d) => d.id === def.id && calls.push({ week: state.week, score: r.score, r });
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
