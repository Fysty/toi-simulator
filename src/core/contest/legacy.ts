import { BUG_REASONS } from '../../data/bugs.ts';
import { chance, pick } from '../rng.ts';
import { clamp } from '../util.ts';
import { effectiveSkill, solveChance, solveMinutes, bugChance } from './model.ts';
import type { Entity, Problem, Rng, RunEvent, RunSummary, Subtask } from '../types.ts';

// The original one-shot contest AI, kept as a balance reference for tests.
// The live engine is simulateRun() in policy.ts. Greedy strategy:
// always attack the next subtask with the best expected points per minute.
// A failed idea locks the problem.
export function simulateRunLegacy(e: Entity, problems: Problem[], duration: number, rng: Rng, record = false): RunSummary {
  const progress = problems.map(() => ({ next: 0, stuck: false, score: 0 }));
  const events: RunEvent[] = [];
  let t = 0;
  for (;;) {
    let best = null as { i: number; sub: Subtask; minutes: number; p: number; value: number } | null;
    problems.forEach((pr, i) => {
      const st = progress[i];
      if (st.stuck || st.next >= pr.subtasks.length) return;
      const sub = pr.subtasks[st.next];
      const eff = effectiveSkill(e, pr, sub);
      const minutes = solveMinutes(e, sub, eff);
      if (t + minutes > duration) return;
      const p = solveChance(eff, sub.req);
      const value = (p * sub.points) / minutes;
      if (!best || value > best.value) best = { i, sub, minutes, p, value };
    });
    if (!best || best.p < 0.02) break;

    const { i, sub, minutes, p } = best;
    const st = progress[i];
    const si = st.next;
    if (!chance(rng, p)) {
      t = Math.min(duration, t + minutes * 1.3);
      st.stuck = true;
      if (record) events.push({ t, kind: 'stuck', problem: i, subtask: si });
      continue;
    }
    t += minutes;
    if (chance(rng, bugChance(e))) {
      const fix = 8 + 30 * (1 - clamp(e.debug, 0, 100) / 100);
      if (record) events.push({ t, kind: 'wa', problem: i, subtask: si, reason: pick(rng, BUG_REASONS) });
      const fixed = t + fix <= duration && chance(rng, 0.45 + e.debug / 200);
      t = Math.min(duration, t + fix);
      if (!fixed) {
        st.stuck = true;
        if (record) events.push({ t, kind: 'gaveup', problem: i, subtask: si });
        continue;
      }
    }
    st.score += sub.points;
    st.next++;
    if (record) events.push({ t, kind: 'ac', problem: i, subtask: si, points: sub.points });
  }
  const score = progress.reduce((s, x) => s + x.score, 0);
  return { score, perProblem: progress.map((x) => x.score), events };
}
