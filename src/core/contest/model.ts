// The skill model: effective skill on a subtask, solve chance, time, bugs,
// and contestant entities (NPCs, the player).
import { TOPICS } from '../../data/topics.ts';
import { normal } from '../rng.ts';
import { clamp, sigmoid, SKILL_MAX } from '../util.ts';
import type { Entity, Player, Rng, Skills, Subtask, TopicMix, TopicWeight } from '../types.ts';

/** A problem's topics as [{id, w}]; falls back to the legacy primary/secondary pair. */
export const problemTopics = (pr: TopicMix): TopicWeight[] =>
  pr.topics?.length
    ? pr.topics
    : pr.secondary && pr.secondary !== pr.primary
      ? [{ id: pr.primary!, w: 0.7 }, { id: pr.secondary, w: 0.3 }]
      : [{ id: pr.primary!, w: 1 }];

// ---------- 實作 (the impl stat) ----------
// 實作 is a general skill like speed and debug: it applies to every problem.
// The knobs, all centred on IMPL_MID so a typical contestant is unchanged and
// topic skill still decides what you can solve at all:
//   time:  × (1 + IMPL_TIME × (IMPL_MID − impl) / 100): impl 0 → ×1.25, 100 → ×0.75
//   WA:    × (1 + IMPL_BUG  × (IMPL_MID − impl) / 100): impl 0 → ×1.3,  100 → ×0.7
//   brute-force subtasks: effective skill max(s, (1 − IMPL_BRUTE) s + IMPL_BRUTE × impl)
export const IMPL_MID = 50;
export const IMPL_TIME = 0.5;
export const IMPL_BUG = 0.6;
export const IMPL_BRUTE = 0.5;
const implOf = (e: Entity) => clamp(e.impl ?? 0, 0, SKILL_MAX);
export const implTimeFactor = (e: Entity) => clamp(1 + (IMPL_TIME * (IMPL_MID - implOf(e))) / 100, 1 - IMPL_TIME / 2, 1 + IMPL_TIME / 2);
export const implBugFactor = (e: Entity) => clamp(1 + (IMPL_BUG * (IMPL_MID - implOf(e))) / 100, 1 - IMPL_BUG / 2, 1 + IMPL_BUG / 2);

// A topic's skill; 'impl' from a session saved before 實作 left the topics
// (save.ts keeps such problems as they were) reads the impl stat.
export const topicSkill = (e: Entity, id: string) => (id === 'impl' ? implOf(e) : (e.skills[id as keyof Skills] ?? 0));

export function effectiveSkill(e: Entity, problem: TopicMix, subtask: Pick<Subtask, 'brute'>) {
  let s = problemTopics(problem).reduce((a, t) => a + t.w * topicSkill(e, t.id), 0);
  if (subtask.brute) s = Math.max(s, (1 - IMPL_BRUTE) * s + IMPL_BRUTE * implOf(e));
  s += e.form;
  s -= nerves(e.stress);
  return s;
}

// Contest nerves: effective skill lost to stress above NERVES_FROM (stress 70 → −5, 100 → −11).
export const NERVES_FROM = 45;
export const nerves = (stress: number) => Math.max(0, stress - NERVES_FROM) / 5;

export const solveChance = (eff: number, req: number) => sigmoid((eff - req) / 5);

// Time scales with the subtask's share of the points: a 5-point subtask is a
// quick win and a 50-point one is most of the problem. Without this, problems
// with many subtasks (TOI: 4–7) turn contests into a pure race against the
// clock where skill barely matters.
export const pointsFactor = (points = 25) => clamp(Math.sqrt(points / 25), 0.5, 1.6);

export function solveMinutes(e: Entity, subtask: Pick<Subtask, 'req' | 'points' | 'writeMinutes'>, eff: number) {
  const base = subtask.writeMinutes ?? (12 + subtask.req * 0.4) * pointsFactor(subtask.points);
  // Speed 0 → ×1.6, SKILL_MAX (100) → ×0.6.
  const speedFactor = 1.6 - clamp(e.speed, 0, SKILL_MAX) / SKILL_MAX;
  return base * speedFactor * implTimeFactor(e) * (1 + Math.max(0, subtask.req - eff) / 25);
}

// Debug 0 → the full 0.25, SKILL_MAX (100) → 0.25 × (1 − DEBUG_CUT) = 0.05 (about
// what debug 100 gave when skills ran to 120: 1 − 100/130).
export const DEBUG_CUT = 0.8;
export const debugFactor = (e: Entity) => 1 - (DEBUG_CUT * clamp(e.debug, 0, SKILL_MAX)) / SKILL_MAX;
export const bugChance = (e: Entity) => clamp(0.25 * debugFactor(e) * implBugFactor(e) + e.stress / 400, 0.02, 0.6);

// An NPC's speed, debug and impl are `general` × its level (default
// NPC_GENERAL): a bit below its topics in most fields, level with them where
// everyone has trained contest craft for years (the TOI camps, APIO, IOI).
export const NPC_GENERAL = 0.9;
export function makeNpc(rng: Rng, { mean, sd, general = NPC_GENERAL }: { mean: number; sd: number; general?: number }): Entity {
  const base = normal(rng, mean, sd);
  const skills = {} as Skills;
  for (const t of TOPICS) skills[t.id] = clamp(base + normal(rng, 0, 7), 0, SKILL_MAX);
  return {
    skills,
    speed: clamp(base * general + normal(rng, 0, 8), 0, SKILL_MAX),
    debug: clamp(base * general + normal(rng, 0, 8), 0, SKILL_MAX),
    impl: clamp(base * general + normal(rng, 0, 8), 0, SKILL_MAX),
    stress: clamp(normal(rng, 40, 15), 0, 100),
    form: 0,
  };
}

export const playerEntity = (p: Player): Entity => ({
  skills: { ...p.skills },
  speed: p.speed,
  debug: p.debug,
  impl: p.impl,
  stress: p.stress,
  form: 0,
});
