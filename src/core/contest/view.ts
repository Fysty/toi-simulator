// What the player may know: estimated difficulty, the gut feeling about an
// attempt (believed topics, never the true ones) and the per-problem view.
import { TOPIC_IDS } from '../../data/topics.ts';
import { clamp, round2 } from '../util.ts';
import { draftView } from './stress.ts';
import { NOISE_READ, INSIGHT_CAP, debugInfo, hardestOf } from './rules.ts';
import { actionInfo } from './sets.ts';
import type { PerceivedProblem, ProblemView, SeenSession, Session } from '../types.ts';

/**
 * The player's (noisy) estimate of problem i's difficulty on the current day,
 * or null before the problem is read. It sharpens with work on the problem.
 */
export function estimatedDifficulty(s: SeenSession, i: number): number | null {
  const run = s.run;
  const st = run?.progress[i];
  if (!run || !st?.read) return null;
  const sd = NOISE_READ / Math.sqrt(1 + (st.obs ?? 0)) + Math.max(0, run.me.stress - 50) / 5;
  return run.problems[i].difficulty + (s.noise?.[s.day]?.[i] ?? 0) * sd;
}

/**
 * Problem i as the player believes it (a view for sets.ts): believed topic mix,
 * estimated difficulty. The player's own state (skills, stress, the day's form)
 * counts as known: you can feel whether today is a good day. Unread problem:
 * no estimate yet, so no shift (the policy reads everything first anyway).
 */
export function perceivedView(s: SeenSession, i: number): PerceivedProblem {
  const pr = s.run!.problems[i];
  const belief = s.run!.progress[i].belief ?? [];
  const tot = belief.reduce((a, b) => a + b.conf, 0);
  const topics = tot > 0
    ? belief.map((b) => ({ id: b.id, w: b.conf / tot }))
    : TOPIC_IDS.map((id) => ({ id, w: 1 / TOPIC_IDS.length }));
  const est = estimatedDifficulty(s, i);
  return { topics, shift: est === null ? 0 : est - pr.difficulty };
}

/**
 * The player's gut feeling about attempting set `subtasks` on problem i (or,
 * with a broken submission, about fixing it): { kind, minutes, p, gain, set }.
 * Uses the estimated difficulty and the believed topics, never the true ones.
 * subtasks omitted: the subtask that looks quickest. null if not possible.
 */
export function perceivedAttempt(s: Session, i: number, subtasks?: number[] | null) {
  const run = s?.run;
  if (!run || run.over || !run.progress[i]?.read) return null;
  const info = actionInfo(run, i, subtasks, perceivedView(s, i));
  if (!info) return null;
  return {
    kind: info.kind,
    minutes: info.minutes,
    p: info.p,
    gain: info.gain,
    set: info.set,
    retry: !!info.retry,
    bonus: Math.round(info.bonus ?? 0),
  };
}

/** perceivedAttempt for the default choice, plus the hardest subtask (old shape). */
export function perceivedInfo(s: Session, i: number, subtasks?: number[] | null) {
  const info = perceivedAttempt(s, i, subtasks);
  if (!info) return null;
  const pr = s.run!.problems[i];
  return { ...info, sub: info.set?.length ? pr.subtasks[hardestOf(pr, info.set)] : undefined };
}

/**
 * Everything the player may know about problem i right now. Before reading:
 * only the label and the title.
 */
export function problemView(s: Session, i: number): ProblemView | null {
  const run = s?.run;
  if (!run || !run.problems[i]) return null;
  const pr = run.problems[i];
  const st = run.progress[i];
  const base = {
    label: pr.label,
    name: pr.name,
    belief: st.read ? (st.belief ?? []).map((b) => ({ id: b.id, conf: b.conf })) : [],
    status: st.status,
    pending: st.pending ? [...st.pending] : null,
    score: st.score,
    tested: !!st.tested,
    draft: st.read ? draftView(run, i) : null,
    ...(st.status === 'wa' || st.draft?.evidence ? { debug: debugInfo(run.me, st, pr) } : {}),
    hacked: !!st.hacked,
    hack: st.hack ?? 0,
    stuck: !!st.stuck,
  };
  if (!st.read) return { ...base, read: false, subtasks: null, difficultyEst: null };
  return {
    ...base,
    read: true,
    ...(pr.limits ? { limits: pr.limits } : {}),
    subtasks: pr.subtasks.map((x, j) => ({
      points: x.points,
      ...(x.rule ? { rule: x.rule } : {}),
      covers: [...(x.covers ?? [])],
      solved: !!st.solved[j],
      implemented: !!st.implemented?.[j],
      sources: (x.dependencies ?? []).map((link) => link.from),
      failed: !!st.failed[j],
      insight: round2(clamp((Number(st.insight?.[j]) || 0) / INSIGHT_CAP, 0, 1)),
    })),
    difficultyEst: Math.round(estimatedDifficulty(s, i)!),
  };
}
