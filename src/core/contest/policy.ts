// NPCs model the field with a greedy policy. The player's auto-play
// rotates between problems and pays for the same thinking as a human.
import { BLIND_SPOT_MINUTES, canCode, consecutiveMinutes, ideaStage } from './ideas.ts';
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

// Cycle through the paper, try one new target per visit (full first) and
// write what comes to mind, including partial solutions. Never compare
// hidden difficulties or optimize points per minute. Try each fix once.
export function playerAutoAction(s: SeenSession): Action | null {
  const run = s.run!;
  if (run.over) return null;
  // APCS has no manual mode. Keep its separate exam and qualification balance.
  if (s.apcs) return autoAction(run, i => perceivedView(s, i));
  const draft = run.progress.findIndex(st => st.status === 'idle' && st.draft);
  if (draft >= 0) return { type: 'attempt', problem: draft };
  if (run.progress.some(st => !st.read)) return { type: 'read' };
  const left = run.duration - run.t;
  let next: Action = { type: 'end' };
  let oldest = Infinity;
  for (const [i, st] of run.progress.entries()) {
    if (st.hacked || isDone(st)) continue;
    if (st.status !== 'idle') {
      const debug = st.status === 'wa';
      if ((debug ? st.debugTries : st.optTries) === 0 && actionInfo(run, i, undefined, perceivedView(s, i))!.minutes <= left) {
        return { type: debug ? 'attempt' : 'optimize', problem: i };
      }
      continue;
    }
    const j = st.thinking?.ideas.findLastIndex((idea, k) => !st.solved[k] && canCode(ideaStage(idea))) ?? -1;
    if (j >= 0 && setInfo(run, i, [j], perceivedView(s, i)).minutes <= left) {
      return { type: 'write', problem: i, subtasks: [j] };
    }
    if (consecutiveMinutes(run, i) >= BLIND_SPOT_MINUTES) continue;
    const last = run.events.findLast(e => e.kind === 'think' && e.problem === i)?.t ?? -1;
    const target = st.solved.findLastIndex((solved, k) => !solved && !st.thinking?.ideas[k]);
    if (last < oldest && target >= 0) {
      next = { type: 'think', problem: i, subtasks: [target], budget: 15 };
      oldest = last;
    }
  }
  return next;
}

export function finishRunAuto(run: Run, rng: Rng) {
  while (!run.over) actRun(run, autoAction(run), rng);
  return run;
}

/** One contestant's day, played by the greedy policy. */
export function simulateRun(e: Entity, problems: Problem[], duration: number, rng: Rng): RunSummary {
  return runSummary(finishRunAuto(newRun(e, problems, duration), rng));
}
