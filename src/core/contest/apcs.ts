// APCS 實作 as a headless contest.
import { TOPIC_IDS } from '../../data/topics.ts';
import { normal } from '../rng.ts';
import { playerEntity } from './model.ts';
import { generateProblems } from './problems.ts';
import { newRun, actRun, runSummary } from './run.ts';
import { playerAutoAction } from './policy.ts';
import type { Apcs, Player, ProblemSetDef, Rng, SeenSession } from '../types.ts';

// APCS: 4 implementation problems (0–400 → level 1–5) plus a concept test.
// The 實作 exam leans on the impl stat: on it every topic counts as
// APCS_IMPL_W × impl + (1 − APCS_IMPL_W) × the topic skill (basic algorithms,
// mostly about writing the code). The concept test reads topic skills only.
export const APCS_IMPL_W = 0.5;
export const APCS_IMPL: ProblemSetDef & { duration: number } = { problemsPerDay: 4, difficulty: [6, 60], subtasks: [2, 3], duration: 150 };

export const implementationLevel = (score: number) =>
  score >= 350 ? 5 : score >= 250 ? 4 : score >= 130 ? 3 : score >= 50 ? 2 : 1;

export const conceptLevel = (score: number) =>
  score >= 55 ? 5 : score >= 40 ? 4 : score >= 14 ? 3 : score >= 8 ? 2 : 1;

/**
 * The player's APCS 實作 exam as a session-like object (plain JSON): one day,
 * a belief-tracking run and pre-rolled estimate noise, so the player's auto
 * play judges it on noisy first impressions. This unattended exam keeps
 * its original policy because it has no manual thinking controls.
 */
export function startApcs(player: Player, rng: Rng) {
  const me = playerEntity(player);
  for (const id of TOPIC_IDS) me.skills[id] = APCS_IMPL_W * player.impl + (1 - APCS_IMPL_W) * player.skills[id];
  me.form = normal(rng, 0, 4);
  const problems = generateProblems(APCS_IMPL, rng);
  // The opening exercises reuse elementary operations across topics. A
  // student who has practised all three basics recognises these sooner.
  const { math, ds, greedy } = player.skills;
  const basics = Math.min(10, math, ds, greedy);
  for (const problem of problems.slice(0, 2)) {
    const familiarity = Math.min(basics, Math.max(0, problem.difficulty - 1));
    problem.difficulty -= familiarity;
    for (const sub of problem.subtasks) sub.req -= familiarity;
  }
  const noise = [problems.map(() => normal(rng, 0, 1))];
  return { apcs: true, day: 0, noise, run: newRun(me, problems, APCS_IMPL.duration, 0, { track: true }) } satisfies SeenSession;
}

export function runApcs(player: Player, rng: Rng): Apcs {
  const sess = startApcs(player, rng);
  while (!sess.run.over) actRun(sess.run, playerAutoAction(sess), rng);
  const s = runSummary(sess.run).score;
  const k = player.skills;
  const c = (k.math + k.ds + k.greedy) / 3 + normal(rng, 0, 5);
  return { implScore: s, implLevel: implementationLevel(s), conceptLevel: conceptLevel(c) };
}
