import { TOPICS } from '../data/topics.js';
import { PROBLEM_NAMES } from '../data/problemNames.js';
import { BUG_REASONS } from '../data/bugs.js';
import { nextFloat, normal, randInt, weightedPick, chance, pick } from './rng.js';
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

// Topics that plausibly show up together in one problem (tree DP is dp + graph,
// a sweep line is geometry + ds…). Affinity multiplies a candidate topic's freq
// when picking a problem's 2nd/3rd topic; unlisted pairs get PAIR_BASE.
const PAIR_BASE = 0.25;
const TOPIC_PAIRS = {
  'dp|graph': 3, 'ds|graph': 3, 'adhoc|math': 3, 'ds|string': 3, 'geometry|math': 3.5,
  'ds|greedy': 3, 'dp|math': 2.5, 'dp|ds': 2.5, 'graph|greedy': 2, 'dp|string': 2,
  'adhoc|greedy': 2.5, 'ds|geometry': 2.5, 'impl|ds': 1.5, 'impl|adhoc': 1.5, 'impl|greedy': 1.5,
  'graph|math': 1.5, 'dp|greedy': 1.5, 'adhoc|graph': 1.2, 'impl|math': 1.2, 'impl|string': 1.2,
  'impl|geometry': 1.2, 'math|string': 1,
};
export const topicAffinity = (a, b) => (a === b ? 0 : TOPIC_PAIRS[a < b ? `${a}|${b}` : `${b}|${a}`] ?? PAIR_BASE);

// How many topics a problem mixes: about 25% / 50% / 25% for 1 / 2 / 3 at a
// mid difficulty (~50); easier problems lean single-topic, harder ones mixed.
export function topicCountOdds(difficulty) {
  const h = clamp((difficulty - 10) / 80, 0, 1);
  const p1 = 0.45 - 0.4 * h;
  const p3 = 0.05 + 0.4 * h;
  return [p1, 1 - p1 - p3, p3];
}

const round2 = (x) => Math.round(x * 100) / 100;

/** 1–3 distinct topics [{id, w}], weights sum to 1, sorted by weight (highest first). */
export function rollTopics(rng, difficulty) {
  const [p1, p2] = topicCountOdds(difficulty);
  const u = nextFloat(rng);
  const n = u < p1 ? 1 : u < p1 + p2 ? 2 : 3;
  const ids = [weightedPick(rng, TOPICS.map((t) => [t.id, t.freq]))];
  while (ids.length < n) {
    const cands = TOPICS.filter((t) => !ids.includes(t.id)).map((t) => [
      t.id,
      t.freq * ids.reduce((a, id) => a + topicAffinity(id, t.id), 0),
    ]);
    ids.push(weightedPick(rng, cands));
  }
  let ws;
  if (n === 1) ws = [1];
  else if (n === 2) {
    const a = round2(0.5 + 0.25 * nextFloat(rng));
    ws = [a, round2(1 - a)];
  } else {
    const a = round2(0.4 + 0.2 * nextFloat(rng));
    const b = round2((1 - a) * (0.5 + 0.2 * nextFloat(rng)));
    ws = [a, b, round2(1 - a - b)];
  }
  return ids.map((id, i) => ({ id, w: ws[i] })).sort((x, y) => y.w - x.w);
}

// Unique problem titles within one contest. used: a Set of zh titles already
// taken (shared across a contest's days/rounds); the pick is added to it.
// A title whose tags overlap the problem's topics is preferred; untagged titles
// fit anything. When the pool runs out, a used title gets a " II" / " III" suffix.
const SUFFIXES = [' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
export function pickProblemName(rng, topics, used, pool = PROBLEM_NAMES) {
  const free = pool.filter((n) => !used.has(n.zh));
  if (free.length) {
    const pairs = free.map((n) => {
      if (!n.tags?.length) return [n, 1];
      const fit = topics.reduce((a, t) => a + (n.tags.includes(t.id) ? t.w : 0), 0);
      return [n, fit > 0 ? 1 + 5 * fit : 0.4];
    });
    const n = weightedPick(rng, pairs);
    used.add(n.zh);
    return { zh: n.zh, en: n.en };
  }
  const base = pick(rng, pool) ?? { zh: '無名題', en: 'Untitled' };
  for (let k = 0; ; k++) {
    const sfx = SUFFIXES[k] ?? ` ${k + 2}`;
    const zh = base.zh + sfx;
    if (!used.has(zh)) {
      used.add(zh);
      return { zh, en: base.en + sfx };
    }
  }
}

// Subtask coverage, like the constraints in a real TOI statement: a solution
// for a subtask also passes the subtasks it `covers` (indices, transitively
// closed, never itself). Subtask 0 is the brute force. Every middle subtask is
// either the next step of a chain (N ≤ 100 ⊂ N ≤ 5000 ⊂ …: it covers every
// earlier chain step, and sometimes an earlier special case) or a special case
// ("the tree is a line") that covers nothing. The last subtask is the full
// solution and covers all others. Requirements rise with the index, so a
// subtask never covers one that is harder.
const CHAIN_ODDS = 0.6;
const SPECIAL_IN_CHAIN = 0.35;
export function subtaskCovers(rng, k) {
  const covers = Array.from({ length: k }, () => new Set());
  const chain = [0];
  const special = [];
  const absorb = (j, c) => {
    covers[j].add(c);
    for (const x of covers[c]) covers[j].add(x);
  };
  for (let j = 1; j < k - 1; j++) {
    if (chance(rng, CHAIN_ODDS)) {
      for (const c of chain) absorb(j, c);
      for (const c of special) if (chance(rng, SPECIAL_IN_CHAIN)) absorb(j, c);
      chain.push(j);
    } else {
      special.push(j);
    }
  }
  for (let j = 0; j < k - 1; j++) covers[k - 1].add(j);
  return covers.map((c) => [...c].sort((a, b) => a - b));
}

/**
 * Generate one day's problems.
 * opts.used: Set (or array) of zh titles already used in this contest; it is
 *   updated in place when a Set is passed. opts.names: title pool override.
 */
export function generateProblems(def, rng, day = 0, opts = {}) {
  const [lo, hi] = def.difficulty;
  const n = problemCount(def, rng);
  const used = opts.used instanceof Set ? opts.used : new Set(opts.used ?? []);
  const pool = opts.names ?? PROBLEM_NAMES;
  // Never a single 100-point subtask: at least 2 per problem.
  const smin = Math.max(2, def.subtasks?.[0] ?? 2);
  const smax = Math.max(smin, def.subtasks?.[1] ?? smin);
  const problems = [];
  for (let i = 0; i < n; i++) {
    const difficulty = lo + ((hi - lo) * (i + 0.5)) / n + normal(rng, 0, 3);
    const topics = rollTopics(rng, difficulty);
    const k = randInt(rng, smin, smax);
    const weights = Array.from({ length: k }, (_, j) => 1 + j * 0.6 + nextFloat(rng));
    const total = weights.reduce((a, b) => a + b, 0);
    const points = weights.map((w) => Math.floor((w / total) * 100));
    points[k - 1] += 100 - points.reduce((a, b) => a + b, 0);
    const covers = subtaskCovers(rng, k);
    problems.push({
      label: String.fromCharCode(65 + i),
      day,
      name: pickProblemName(rng, topics, used, pool),
      topics,
      primary: topics[0].id,
      secondary: (topics[1] ?? topics[0]).id, // legacy field
      difficulty,
      subtasks: points.map((pts, j) => ({
        points: pts,
        req: difficulty - (SUBTASK_SPREAD * (k - 1 - j)) / (k - 1),
        brute: j === 0, // first subtask is usually brute force → leans on implementation
        covers: covers[j],
      })),
    });
  }
  return problems;
}

/** A problem's topics as [{id, w}]; falls back to the legacy primary/secondary pair. */
export const problemTopics = (pr) =>
  pr.topics?.length
    ? pr.topics
    : pr.secondary && pr.secondary !== pr.primary
      ? [{ id: pr.primary, w: 0.7 }, { id: pr.secondary, w: 0.3 }]
      : [{ id: pr.primary, w: 1 }];

export function effectiveSkill(e, problem, subtask) {
  let s = problemTopics(problem).reduce((a, t) => a + t.w * (e.skills[t.id] ?? 0), 0);
  if (subtask.brute) s = Math.max(s, 0.5 * s + 0.5 * e.skills.impl);
  s += e.form;
  s -= Math.max(0, e.stress - 60) / 6; // nerves
  return s;
}

export const solveChance = (eff, req) => sigmoid((eff - req) / 5);

// Time scales with the subtask's share of the points: a 5-point subtask is a
// quick win and a 50-point one is most of the problem. Without this, problems
// with many subtasks (TOI: 4–7) turn contests into a pure race against the
// clock where skill barely matters.
export const pointsFactor = (points = 25) => clamp(Math.sqrt(points / 25), 0.5, 1.6);

export function solveMinutes(e, subtask, eff) {
  const base = (12 + subtask.req * 0.4) * pointsFactor(subtask.points);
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
  topics: problemTopics(pr).map((t) => ({ id: t.id, w: t.w })),
  difficulty: Math.round(pr.difficulty),
  subtasks: pr.subtasks.map((s) => s.points),
  covers: pr.subtasks.map((s) => s.covers ?? []),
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
