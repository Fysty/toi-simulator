// The greedy contest AI (NPCs, 自動打完, headless play), on true values.
import { isDone } from './rules.js';
import { setInfo, trueView, attemptInfo } from './sets.js';
import { normalizeRun } from './migrate.js';
import { newRun, actRun, runSummary } from './run.js';

// ---------- the greedy policy ----------
/**
 * The contest AI as a policy (true values): read everything first, fix what
 * just broke (one try), else the unsolved subtask whose solution (with what
 * it covers) has the best P(solve) × points / minutes. Failed subtasks are
 * candidates too (a retry, with its insight and fresh-eyes bonus). The last
 * subtask is the full solution, so "go straight for 100" is one of them.
 */
export function autoAction(run) {
  if (run.over) return null;
  normalizeRun(run);
  if (run.progress.some((p) => !p.read)) return { type: 'read' };
  let best = null;
  for (let i = 0; i < run.problems.length; i++) {
    const st = run.progress[i];
    if (isDone(st)) continue;
    if (st.status === 'wa' || st.status === 'tle') {
      const info = attemptInfo(run, i);
      if (run.t + info.minutes > run.duration) continue;
      // A broken submission gets exactly one fix attempt, right away.
      if (st.status === 'wa' && st.debugTries === 0) return { type: 'attempt', problem: i };
      if (st.status === 'tle' && st.optTries === 0) return { type: 'optimize', problem: i };
      continue;
    }
    const pr = run.problems[i];
    const view = trueView(pr);
    if (st.hacked) continue;
    const costs = [];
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

export function finishRunAuto(run, rng) {
  while (!run.over) actRun(run, autoAction(run), rng);
  return run;
}

/** One contestant's day, played by the greedy policy. */
export function simulateRun(e, problems, duration, rng) {
  return runSummary(finishRunAuto(newRun(e, problems, duration), rng));
}
