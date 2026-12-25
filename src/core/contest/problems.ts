// Problem generation: counts, topics, titles, subtasks and their coverage.
import { TOPICS } from '../../data/topics.ts';
import { PROBLEM_NAME_THEMES } from '../../data/problemNames.ts';
import { nextFloat, normal, randInt, weightedPick, chance, pick } from '../rng.ts';
import { clamp, round2 } from '../util.ts';
import { problemTopics } from './model.ts';
import { primaryChoices, primaryOf, topicGap, type TopicPlan } from './paperTopics.ts';
import type { CompactProblem, ContestDef, Problem, ProblemSetDef, Rng, Text, TopicId, TopicWeight } from '../types.ts';

// How far below the full problem's difficulty the easiest subtask sits.
const SUBTASK_SPREAD = 24;

// problemsPerDay is a number or an inclusive [min, max] range rolled per day.
// A plain number consumes no randomness (keeps old seeds replaying the same).
export function problemCount(def: Pick<ProblemSetDef, 'problemsPerDay'>, rng: Rng) {
  const p = def.problemsPerDay;
  return Array.isArray(p) ? randInt(rng, p[0], p[1]) : p;
}

// Topics that plausibly show up together in one problem (tree DP is dp + graph,
// a sweep line is geometry + ds…). Affinity multiplies a candidate topic's freq
// when picking a problem's 2nd/3rd topic; unlisted pairs get PAIR_BASE.
const PAIR_BASE = 0.25;
const TOPIC_PAIRS: Record<string, number> = {
  'dp|graph': 3, 'ds|graph': 3, 'adhoc|math': 3, 'ds|string': 3, 'geometry|math': 3.5,
  'ds|greedy': 3, 'dp|math': 2.5, 'dp|ds': 2.5, 'graph|greedy': 2, 'dp|string': 2,
  'adhoc|greedy': 2.5, 'ds|geometry': 2.5,
  'graph|math': 1.5, 'dp|greedy': 1.5, 'adhoc|graph': 1.2, 'math|string': 1,
};
export const topicAffinity = (a: TopicId, b: TopicId) => (a === b ? 0 : TOPIC_PAIRS[a < b ? `${a}|${b}` : `${b}|${a}`] ?? PAIR_BASE);

// How many topics a problem mixes: about 25% / 50% / 25% for 1 / 2 / 3 at a
// mid difficulty (~50); easier problems lean single-topic, harder ones mixed.
export function topicCountOdds(difficulty: number): [one: number, two: number, three: number] {
  const h = clamp((difficulty - 10) / 80, 0, 1);
  const p1 = 0.45 - 0.4 * h;
  const p3 = 0.05 + 0.4 * h;
  return [p1, 1 - p1 - p3, p3];
}


/** 1–3 distinct topics [{id, w}], weights sum to 1, sorted by weight (highest first). */
export function rollTopics(rng: Rng, difficulty: number, allowed?: TopicId[]): TopicWeight[] {
  const [p1, p2] = topicCountOdds(difficulty);
  const u = nextFloat(rng);
  const n = u < p1 ? 1 : u < p1 + p2 ? 2 : 3;
  const pool = allowed ? TOPICS.filter((t) => allowed.includes(t.id)) : TOPICS;
  const ids = [weightedPick(rng, pool.map((t): [TopicId, number] => [t.id, t.freq]))];
  while (ids.length < n) {
    const cands = TOPICS.filter((t) => !ids.includes(t.id)).map((t): [TopicId, number] => [
      t.id,
      t.freq * ids.reduce((a, id) => a + topicAffinity(id, t.id), 0),
    ]);
    ids.push(weightedPick(rng, cands));
  }
  let ws: number[];
  if (n === 1) ws = [1];
  else if (n === 2) {
    const a = round2(0.5 + 0.25 * nextFloat(rng));
    ws = [a, round2(1 - a)];
  } else {
    const a = round2(0.4 + 0.2 * nextFloat(rng));
    const b = round2((1 - a) * (0.5 + 0.2 * nextFloat(rng)));
    ws = [a, b, round2(1 - a - b)];
  }
  // With three topics the second weight can narrowly exceed the first.
  // Give the primary the largest weight when its pool is restricted.
  if (pool.length < TOPICS.length) ws.sort((a, b) => b - a);
  return ids.map((id, i) => ({ id, w: ws[i] })).sort((x, y) => y.w - x.w);
}

// Unique problem titles within one contest. used: a Set of zh titles already
// taken (shared across a contest's days/rounds); the pick is added to it.
// Titles are pure flavour: the pick never looks at the problem's topics (the
// argument is kept for callers). pool: themed groups [{ names }] (default
// PROBLEM_NAME_THEMES) or a flat list of titles (one theme). The pick spreads
// a contest over the themes: among themes with a free title it takes one that
// has the fewest titles in `used` so far, then a free title in it. When the
// pool runs out, a used title gets a " II" / " III" suffix.
const SUFFIXES = [' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
type TitlePool = { names: Text[] }[] | Text[];
const isFlat = (pool: TitlePool): pool is Text[] => pool.length > 0 && !('names' in pool[0]);
const asThemes = (pool: TitlePool) => (isFlat(pool) ? [{ names: pool }] : pool);
export function pickProblemName(rng: Rng, _topics: TopicWeight[], used: Set<string>, pool: TitlePool = PROBLEM_NAME_THEMES): Text {
  const themes = asThemes(pool)
    .map((t) => ({ taken: t.names.filter((n) => used.has(n.zh)).length, free: t.names.filter((n) => !used.has(n.zh)) }))
    .filter((t) => t.free.length);
  if (themes.length) {
    const least = Math.min(...themes.map((t) => t.taken));
    const n = pick(rng, pick(rng, themes.filter((t) => t.taken === least)).free);
    used.add(n.zh);
    return { zh: n.zh, en: n.en };
  }
  const base = pick(rng, asThemes(pool).flatMap((t) => t.names)) ?? { zh: '無名題', en: 'Untitled' };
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
export function subtaskCovers(rng: Rng, k: number) {
  const covers = Array.from({ length: k }, () => new Set<number>());
  const chain = [0];
  const special: number[] = [];
  const absorb = (j: number, c: number) => {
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
 *   updated in place when a Set is passed. opts.names: title pool override
 *   (themed groups or a flat list, see pickProblemName).
 */
export function generateProblems(
  def: ProblemSetDef & { days?: number },
  rng: Rng,
  day = 0,
  opts: { used?: Set<string> | string[]; names?: TitlePool; plan?: TopicPlan } = {},
) {
  const [lo, hi] = def.difficulty;
  const n = problemCount(def, rng);
  const plan: TopicPlan | undefined = opts.plan ?? (def.topicRule && {
    rule: def.topicRule, chosen: [], remaining: n * (def.days ?? 1),
  });
  const used = opts.used instanceof Set ? opts.used : new Set(opts.used ?? []);
  const pool = opts.names ?? PROBLEM_NAME_THEMES;
  // Never a single 100-point subtask: at least 2 per problem.
  const smin = Math.max(2, def.subtasks?.[0] ?? 2);
  const smax = Math.max(smin, def.subtasks?.[1] ?? smin);
  const problems: Problem[] = [];
  for (let i = 0; i < n; i++) {
    const difficulty = lo + ((hi - lo) * (i + 0.5)) / n + normal(rng, 0, 3);
    const topics = rollTopics(rng, difficulty, plan && primaryChoices(plan));
    if (plan) {
      plan.chosen.push(topics[0].id);
      plan.remaining--;
    }
    const k = randInt(rng, smin, smax);
    const weights = Array.from({ length: k }, (_, j) => 1 + j * 0.6 + nextFloat(rng));
    const total = weights.reduce((a, b) => a + b, 0);
    const points = weights.map((w) => Math.floor((w / total) * 100));
    points[k - 1] += 100 - points.reduce((a, b) => a + b, 0);
    const covers = subtaskCovers(rng, k);
    // Only successive non-brute main-chain solutions share an idea.
    // A special case may be covered for points without helping the next step.
    let previous: number | null = null;
    const dependencies = covers.map((covered, j) => {
      if (!covered.includes(0)) return [];
      const links = previous === null ? [] : [{ from: previous, insight: j === k - 1 ? 4 : 6 }];
      previous = j;
      return links;
    });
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
        dependencies: dependencies[j],
      })),
    });
  }
  return problems;
}

/** Lock the whole stage before simulating anyone. Supplied rounds are fixed,
 * including explicitly requested historical papers outside the new limits. */
export function planPapers(
  def: ContestDef, rng: Rng, used: Set<string>, supplied: Problem[][] = [], pool?: TopicId[],
) {
  if (!def.topicRule) return;
  const counts = Array.from({ length: def.days ?? 1 }, (_, d) => supplied[d] ? 0 : problemCount(def, rng));
  const fixed = supplied.slice(0, counts.length).flat();
  for (const p of fixed) used.add(p.name.zh);
  const plan: TopicPlan = {
    rule: def.topicRule, chosen: fixed.map(primaryOf), remaining: counts.reduce((sum, n) => sum + n, 0), pool,
  };
  const days = counts.map((n, d) => supplied[d] ?? generateProblems({ ...def, problemsPerDay: n }, rng, d, { used, plan }));
  const gap = topicGap(plan.chosen, plan.rule);
  const fallback = counts.some(Boolean) && (gap.excess || gap.missing) ? gap : undefined;
  return { days, fallback };
}

export const compactProblem = (pr: Problem): CompactProblem => ({
  label: pr.label,
  name: pr.name,
  primary: pr.primary,
  topics: problemTopics(pr).map((t) => ({ id: t.id, w: t.w })),
  difficulty: Math.round(pr.difficulty),
  subtasks: pr.subtasks.map((s) => s.points),
  covers: pr.subtasks.map((s) => s.covers ?? []),
});
