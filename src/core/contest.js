import { TOPICS } from '../data/topics.js';
import { PROBLEM_NAMES } from '../data/problemNames.js';
import { BUG_REASONS } from '../data/bugs.js';
import { nextFloat, normal, randInt, weightedPick, shuffle, chance, pick } from './rng.js';
import { clamp } from './player.js';
import { simulateRun } from './contestSession.js';

// The contest engine (actions, greedy policy, sessions) lives in
// contestSession.js; these re-exports keep the old entry points.
export { simulateRun, runContest } from './contestSession.js';

// How far below the full problem's difficulty the easiest subtask sits.
const SUBTASK_SPREAD = 24;
const sigmoid = (x) => 1 / (1 + Math.exp(-x));

// problemsPerDay is a number or an inclusive [min, max] range rolled per day.
// A plain number consumes no randomness (keeps old seeds replaying the same).
export function problemCount(def, rng) {
  const p = def.problemsPerDay;
  return Array.isArray(p) ? randInt(rng, p[0], p[1]) : p;
}

export function generateProblems(def, rng, day = 0) {
  const [lo, hi] = def.difficulty;
  const n = problemCount(def, rng);
  const names = shuffle(rng, PROBLEM_NAMES.slice());
  const topicWeights = TOPICS.map((t) => [t.id, t.freq]);
  const [smin, smax] = def.subtasks ?? [1, 1];
  const problems = [];
  for (let i = 0; i < n; i++) {
    const difficulty = lo + ((hi - lo) * (i + 0.5)) / n + normal(rng, 0, 3);
    const k = randInt(rng, smin, smax);
    const weights = Array.from({ length: k }, (_, j) => 1 + j * 0.6 + nextFloat(rng));
    const total = weights.reduce((a, b) => a + b, 0);
    const points = weights.map((w) => Math.floor((w / total) * 100));
    points[k - 1] += 100 - points.reduce((a, b) => a + b, 0);
    problems.push({
      label: String.fromCharCode(65 + i),
      day,
      name: names[i % names.length],
      primary: weightedPick(rng, topicWeights),
      secondary: weightedPick(rng, topicWeights),
      difficulty,
      subtasks: points.map((pts, j) => ({
        points: pts,
        req: k === 1 ? difficulty : difficulty - (SUBTASK_SPREAD * (k - 1 - j)) / (k - 1),
        brute: k > 1 && j === 0, // first subtask is usually brute force → leans on implementation
      })),
    });
  }
  return problems;
}

export function effectiveSkill(e, problem, subtask) {
  let s = 0.7 * e.skills[problem.primary] + 0.3 * e.skills[problem.secondary];
  if (subtask.brute) s = Math.max(s, 0.5 * s + 0.5 * e.skills.impl);
  s += e.form;
  s -= Math.max(0, e.stress - 60) / 6; // nerves
  return s;
}

export const solveChance = (eff, req) => sigmoid((eff - req) / 5);

export function solveMinutes(e, subtask, eff) {
  const base = 12 + subtask.req * 0.4;
  const speedFactor = clamp(1.6 - e.speed / 100, 0.6, 1.6);
  return base * speedFactor * (1 + Math.max(0, subtask.req - eff) / 25);
}

export const bugChance = (e) => clamp(0.25 * (1 - e.debug / 130) + e.stress / 400, 0.02, 0.6);

// The original one-shot contest AI, kept as a balance reference for tests.
// The live engine is simulateRun() in contestSession.js. Greedy strategy:
// always attack the next subtask with the best expected points per minute.
// A failed idea locks the problem.
export function simulateRunLegacy(e, problems, duration, rng, record = false) {
  const progress = problems.map(() => ({ next: 0, stuck: false, score: 0 }));
  const events = [];
  let t = 0;
  for (;;) {
    let best = null;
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

export function makeNpc(rng, { mean, sd }) {
  const base = normal(rng, mean, sd);
  const skills = {};
  for (const t of TOPICS) skills[t.id] = Math.max(0, base + normal(rng, 0, 7));
  return {
    skills,
    speed: clamp(base * 0.9 + normal(rng, 0, 8), 0, 100),
    debug: clamp(base * 0.9 + normal(rng, 0, 8), 0, 100),
    stress: clamp(normal(rng, 40, 15), 0, 100),
    form: 0,
  };
}

export const playerEntity = (p) => ({
  skills: { ...p.skills },
  speed: p.speed,
  debug: p.debug,
  stress: p.stress,
  form: 0,
});

export function findAward(awards = [], rank, n) {
  for (const a of awards) if (rank <= Math.max(1, Math.round(a.top * n))) return a;
  return null;
}

export const compactProblem = (pr) => ({
  label: pr.label,
  name: pr.name,
  primary: pr.primary,
  difficulty: Math.round(pr.difficulty),
  subtasks: pr.subtasks.map((s) => s.points),
});

// Rank a final score against the NPC field and resolve awards/qualification.
// maxScore: pass it when problem counts vary (problemsPerDay range).
export function rankContest(def, score, npcTotals, maxScore = 100 * def.problemsPerDay * (def.days ?? 1)) {
  const fieldSize = npcTotals.length + 1;
  const rank = 1 + npcTotals.filter((s) => s > score).length;
  const sorted = [...npcTotals, score].sort((a, b) => b - a);
  const q = def.qualifies;
  const award = score > 0 ? findAward(def.awards, rank, fieldSize) : null;
  // Number of places that advance: explicit top-K, or the size of the qualifying award tiers.
  let advancing = null;
  if (q?.topK) advancing = q.topK;
  else if (q?.awardTiers) {
    const last = def.awards.filter((a) => q.awardTiers.includes(a.tier)).at(-1);
    advancing = Math.max(1, Math.round(last.top * fieldSize));
  }
  const qualified =
    q && score > 0 && (q.topK ? rank <= q.topK : !!award && q.awardTiers.includes(award.tier)) ? q.id : null;
  return {
    contestId: def.id,
    score,
    maxScore,
    rank,
    fieldSize,
    topScore: sorted[0],
    median: sorted[Math.floor(fieldSize / 2)],
    cutoff: advancing ? sorted[Math.min(advancing, fieldSize) - 1] : null,
    award,
    qualified,
  };
}

// APCS: 4 implementation problems (0–400 → level 1–5) plus a concept test.
const APCS_IMPL = { problemsPerDay: 4, difficulty: [6, 60], subtasks: [1, 2], duration: 150 };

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
