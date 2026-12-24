// APCS 實作 as a headless contest.
import { normal } from '../rng.js';
import { playerEntity } from './model.js';
import { generateProblems } from './problems.js';
import { simulateRun } from './policy.js';

// APCS: 4 implementation problems (0–400 → level 1–5) plus a concept test.
export const APCS_IMPL = { problemsPerDay: 4, difficulty: [6, 60], subtasks: [2, 3], duration: 150 };

export function runApcs(player, rng) {
  const me = playerEntity(player);
  me.form = normal(rng, 0, 4);
  const run = simulateRun(me, generateProblems(APCS_IMPL, rng), APCS_IMPL.duration, rng);
  const s = run.score;
  const implLevel = s >= 350 ? 5 : s >= 250 ? 4 : s >= 150 ? 3 : s >= 50 ? 2 : 1;
  const k = player.skills;
  const c = (k.impl + k.math + k.ds + k.greedy) / 4 + normal(rng, 0, 5);
  const conceptLevel = c >= 55 ? 5 : c >= 40 ? 4 : c >= 26 ? 3 : c >= 14 ? 2 : 1;
  return { implScore: s, implLevel, conceptLevel };
}
