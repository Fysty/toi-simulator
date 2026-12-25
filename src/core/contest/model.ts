// The skill model: effective skill on a subtask, solve chance, time, bugs,
// and contestant entities (NPCs, the player).
import { TOPICS } from '../../data/topics.ts';
import { normal } from '../rng.ts';
import { clamp, sigmoid } from '../util.ts';
import type { Entity, Player, Rng, Skills, Subtask, TopicMix, TopicWeight } from '../types.ts';

/** A problem's topics as [{id, w}]; falls back to the legacy primary/secondary pair. */
export const problemTopics = (pr: TopicMix): TopicWeight[] =>
  pr.topics?.length
    ? pr.topics
    : pr.secondary && pr.secondary !== pr.primary
      ? [{ id: pr.primary!, w: 0.7 }, { id: pr.secondary, w: 0.3 }]
      : [{ id: pr.primary!, w: 1 }];

export function effectiveSkill(e: Entity, problem: TopicMix, subtask: Pick<Subtask, 'brute'>) {
  let s = problemTopics(problem).reduce((a, t) => a + t.w * (e.skills[t.id] ?? 0), 0);
  if (subtask.brute) s = Math.max(s, 0.5 * s + 0.5 * e.skills.impl);
  s += e.form;
  s -= Math.max(0, e.stress - 60) / 6; // nerves
  return s;
}

export const solveChance = (eff: number, req: number) => sigmoid((eff - req) / 5);

// Time scales with the subtask's share of the points: a 5-point subtask is a
// quick win and a 50-point one is most of the problem. Without this, problems
// with many subtasks (TOI: 4–7) turn contests into a pure race against the
// clock where skill barely matters.
export const pointsFactor = (points = 25) => clamp(Math.sqrt(points / 25), 0.5, 1.6);

export function solveMinutes(e: Entity, subtask: Pick<Subtask, 'req' | 'points'>, eff: number) {
  const base = (12 + subtask.req * 0.4) * pointsFactor(subtask.points);
  const speedFactor = clamp(1.6 - e.speed / 100, 0.6, 1.6);
  return base * speedFactor * (1 + Math.max(0, subtask.req - eff) / 25);
}

export const bugChance = (e: Entity) => clamp(0.25 * (1 - e.debug / 130) + e.stress / 400, 0.02, 0.6);

export function makeNpc(rng: Rng, { mean, sd }: { mean: number; sd: number }): Entity {
  const base = normal(rng, mean, sd);
  const skills = {} as Skills;
  for (const t of TOPICS) skills[t.id] = Math.max(0, base + normal(rng, 0, 7));
  return {
    skills,
    speed: clamp(base * 0.9 + normal(rng, 0, 8), 0, 100),
    debug: clamp(base * 0.9 + normal(rng, 0, 8), 0, 100),
    stress: clamp(normal(rng, 40, 15), 0, 100),
    form: 0,
  };
}

export const playerEntity = (p: Player): Entity => ({
  skills: { ...p.skills },
  speed: p.speed,
  debug: p.debug,
  stress: p.stress,
  form: 0,
});
