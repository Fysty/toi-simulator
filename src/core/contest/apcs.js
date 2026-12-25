// APCS 實作 as a headless contest.
import { normal } from '../rng.js';
import { playerEntity } from './model.js';
import { generateProblems } from './problems.js';
import { newRun, actRun, runSummary } from './run.js';
import { playerAutoAction } from './policy.js';

// APCS: 4 implementation problems (0–400 → level 1–5) plus a concept test.
export const APCS_IMPL = { problemsPerDay: 4, difficulty: [6, 60], subtasks: [2, 3], duration: 150 };

/**
 * The player's APCS 實作 exam as a session-like object (plain JSON): one day,
 * a belief-tracking run and pre-rolled estimate noise, so the player's auto
 * play (playerAutoAction) judges it only by what the player can see, as in
 * every other player contest.
 */
export function startApcs(player, rng) {
  const me = playerEntity(player);
  me.form = normal(rng, 0, 4);
  const problems = generateProblems(APCS_IMPL, rng);
  const noise = [problems.map(() => normal(rng, 0, 1))];
  return { day: 0, noise, run: newRun(me, problems, APCS_IMPL.duration, 0, { track: true }) };
}

export function runApcs(player, rng) {
  const sess = startApcs(player, rng);
  while (!sess.run.over) actRun(sess.run, playerAutoAction(sess), rng);
  const s = runSummary(sess.run).score;
  const implLevel = s >= 350 ? 5 : s >= 250 ? 4 : s >= 150 ? 3 : s >= 50 ? 2 : 1;
  const k = player.skills;
  const c = (k.impl + k.math + k.ds + k.greedy) / 4 + normal(rng, 0, 5);
  const conceptLevel = c >= 55 ? 5 : c >= 40 ? 4 : c >= 26 ? 3 : c >= 14 ? 2 : 1;
  return { implScore: s, implLevel, conceptLevel };
}
