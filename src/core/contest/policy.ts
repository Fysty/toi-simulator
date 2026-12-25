// The greedy contest AI. NPCs play it on true values (the field model); the
// player's auto play (自動打完, headless play) plays it on what the player can
// see: believed topics and estimated difficulty (view.js perceivedView).
import { isDone } from './rules.ts';
import { setInfo, trueView, actionInfo } from './sets.ts';
import { newRun, actRun, runSummary } from './run.ts';
import { perceivedView } from './view.ts';
import type { Action, Entity, PerceivedProblem, Problem, Rng, Run, RunSummary, SeenSession, SubtaskCost } from '../types.ts';

// ---------- the greedy policy ----------
/**
 * The contest AI as a policy: read everything first, fix what just broke (one
 * try), else the unsolved subtask whose solution (with what it covers) has the
 * best P(solve) × points / minutes. Failed subtasks are candidates too (a
 * retry, with its insight and fresh-eyes bonus). The last subtask is the full
 * solution, so "go straight for 100" is one of them.
 * viewOf(i): the view problem i is judged under (default: the true one, for
 * NPCs).
 */
export function autoAction(run: Run, viewOf: (i: number) => PerceivedProblem = (i) => trueView(run.problems[i])): Action | null {
  if (run.over) return null;
  if (run.progress.some((p) => !p.read)) return { type: 'read' };
  let best = null as { i: number; set: number[]; value: number; p: number } | null;
  for (let i = 0; i < run.problems.length; i++) {
    const st = run.progress[i];
    if (isDone(st)) continue;
    if (st.status === 'wa' || st.status === 'tle') {
      const info = actionInfo(run, i, undefined, viewOf(i))!;
      if (run.t + info.minutes > run.duration) continue;
      // A broken submission gets exactly one fix attempt, right away.
      if (st.status === 'wa' && st.debugTries === 0) return { type: 'attempt', problem: i };
      if (st.status === 'tle' && st.optTries === 0) return { type: 'optimize', problem: i };
      continue;
    }
    const pr = run.problems[i];
    if (st.hacked) continue;
    const view = viewOf(i);
    const costs: SubtaskCost[] = [];
    for (let j = 0; j < pr.subtasks.length; j++) {
      if (st.solved[j]) continue;
      const info = setInfo(run, i, [j], view, costs);
      if (run.t + info.minutes > run.duration) continue;
      const value = (info.p * info.gain) / info.minutes;
      if (!best || value > best.value) best = { i, set: info.set, value, p: info.p };
    }
  }
  if (!best || best.p < 0.02) return { type: 'end' };
  return { type: 'attempt', problem: best.i, subtasks: best.set };
}

/**
 * The player's auto play (自動打完, headless contests): the same greedy policy
 * on session s, judged only by what the player can see (problemView's
 * believed topics and estimated difficulty, never the true ones).
 */
export function playerAutoAction(s: SeenSession) {
  return autoAction(s.run!, (i) => perceivedView(s, i));
}

export function finishRunAuto(run: Run, rng: Rng) {
  while (!run.over) actRun(run, autoAction(run), rng);
  return run;
}

/** One contestant's day, played by the greedy policy. */
export function simulateRun(e: Entity, problems: Problem[], duration: number, rng: Rng): RunSummary {
  return runSummary(finishRunAuto(newRun(e, problems, duration), rng));
}
