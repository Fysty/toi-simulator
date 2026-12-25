// Old saves: bring runs and sessions saved by earlier versions up to the
// current shape. Called once when a save is loaded (src/core/save.ts); the
// engine itself assumes the current shape.
import { TOPIC_IDS } from '../../data/topics.ts';
import { trueWeights, beliefList } from './beliefs.ts';
import { refreshStuck } from './rules.ts';
import type { Problem, Progress, Run, Session } from '../types.ts';

// Progress as older versions wrote it: any field may be missing, and `next`
// (the length of the solved prefix) stood for solved / failed.
export type OldProgress = Progress & { next?: number };

// Progress from before retries (no insight / failedAt): fill them in.
function normalizeRetry(pr: Problem, st: Progress) {
  const k = pr.subtasks.length;
  if (!Array.isArray(st.insight) || st.insight.length !== k) st.insight = Array.from({ length: k }, (_, j) => Number(st.insight?.[j]) || 0);
  if (!Array.isArray(st.failedAt) || st.failedAt.length !== k) {
    st.failedAt = Array.from({ length: k }, (_, j) => (st.failedAt?.[j] ?? null));
  }
}

// Sessions saved before subtask sets / reading (progress had `next`): subtasks
// become a chain, the solved prefix stays solved, every problem counts as read.
export function normalizeProblem(pr: Problem) {
  pr.subtasks.forEach((x, j) => {
    if (!Array.isArray(x.covers)) x.covers = Array.from({ length: j }, (_, c) => c);
  });
}

export function normalizeRun(run: (Run & { readAll?: boolean }) | null) {
  if (!run) return run;
  if (run.v === 2) {
    run.progress.forEach((st, i) => normalizeRetry(run.problems[i], st));
    return run;
  }
  run.problems.forEach((pr, i) => {
    normalizeProblem(pr);
    const st: OldProgress = run.progress[i];
    if (Array.isArray(st.solved)) return;
    const k = pr.subtasks.length;
    const next = Number(st.next) || 0;
    st.solved = pr.subtasks.map((_, j) => j < next);
    st.failed = pr.subtasks.map((_, j) => j >= next && !!st.stuck);
    st.read = true;
    st.pending = st.status !== 'idle' && next < k ? [next] : null;
    st.obs = 0;
    const tw = trueWeights(pr);
    st.ev = Object.fromEntries(TOPIC_IDS.map((id) => [id, tw[id] ? 1.2 + 2.5 * tw[id] : -0.6]));
    st.belief = beliefList(st.ev);
    delete st.next;
    normalizeRetry(pr, st);
    refreshStuck(st);
  });
  run.track = run.track ?? true;
  run.dayEvent = run.dayEvent ?? null;
  delete run.readAll;
  run.v = 2;
  return run;
}

export function normalizeSession(s: Session) {
  if (!s || s.v === 2) return s;
  for (const ps of s.problemsByDay ?? []) ps.forEach(normalizeProblem);
  normalizeRun(s.run);
  s.v = 2;
  return s;
}
