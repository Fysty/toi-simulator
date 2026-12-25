import { TOPIC_IDS } from '../data/topics.ts';
import { BACKGROUND_BY_ID } from '../data/backgrounds.ts';
import { normal } from './rng.ts';
import { clamp, SKILL_MAX } from './util.ts';
import { initialFavour } from './parents.ts';
import type { BackgroundId, Look, ParentType, Player, Rng, Skills, TopicId } from './types.ts';
export { clamp, SKILL_MAX }; // re-exported: many modules import clamp from player.ts

// Hidden talent: a learning-speed multiplier. Log-normal, so most students sit
// near the median and true prodigies are rare. With these values roughly
// 1 in 14 students is above 1.3 and 1 in 70 above 1.5.
export const TALENT_MEDIAN = 0.97;
export const TALENT_SIGMA = 0.22; // sd of ln(talent)
export const TALENT_MIN = 0.6;
export const TALENT_MAX = 1.6;

export function rollTalent(rng: Rng) {
  return clamp(Math.exp(normal(rng, Math.log(TALENT_MEDIAN), TALENT_SIGMA)), TALENT_MIN, TALENT_MAX);
}

// parents: newGame rolls them after the region (see week.ts); 好感 starts from
// the parents and the starting grades (parents.ts).
export function createPlayer({ name = '小明', backgroundId = 'ordinary', look, rng, parents = 'strict' }: {
  name?: string;
  backgroundId?: BackgroundId;
  look?: Look;
  rng: Rng;
  parents?: ParentType;
}) {
  const bg = BACKGROUND_BY_ID[backgroundId] ?? BACKGROUND_BY_ID.ordinary;
  const skills = Object.fromEntries(TOPIC_IDS.map((id) => [id, 0])) as Skills;
  skills.math = 8;
  const p: Player = {
    name,
    backgroundId: bg.id,
    parents, // hidden (parents.ts)
    favour: { teacher: 0, parents: 0 }, // 好感, set below from the starting grades
    ...(look && { look: { ...look } }),
    grade: 10,
    skills,
    speed: 10, // contest-time coding speed
    debug: 10, // fewer wrong answers, faster fixes
    impl: 8, // 實作: writing correct code on any problem (contest/model.ts)
    energy: 100,
    stress: 10,
    motivation: 65,
    grades: 70, // school grades, 0–100
    talent: rollTalent(rng), // hidden learning multiplier (see rollTalent)
    rating: null, // online-judge style rating from virtual contests
    ratingHistory: [], // { week, rating } after each virtual contest, for the rating graph
    apcs: null, // best { conceptLevel, implLevel, implScore }
    gsat: null, // 學測 score out of 60
    qualifications: [], // 'toi1@0' = qualified for TOI stage 1 in year 0
    awards: [],
    burnouts: 0,
    flags: {},
  };
  const m = bg.mods;
  for (const [k, v] of Object.entries(m.skills ?? {})) p.skills[k as TopicId] += v;
  for (const k of ['speed', 'impl', 'grades', 'stress', 'energy', 'motivation', 'talent'] as const) {
    p[k] += m[k] ?? 0;
  }
  p.talent = clamp(p.talent, TALENT_MIN, TALENT_MAX);
  Object.assign(p.flags, m.flags ?? {});
  clampPlayer(p);
  p.favour = initialFavour(p);
  return p;
}

/** Clamp the topics, speed, debug and impl of a player, an NPC or a snapshot to 0–SKILL_MAX (in place). */
export function clampSkills<T extends Pick<Player, 'skills' | 'speed' | 'debug' | 'impl'>>(e: T) {
  e.speed = clamp(e.speed, 0, SKILL_MAX);
  e.debug = clamp(e.debug, 0, SKILL_MAX);
  e.impl = clamp(e.impl, 0, SKILL_MAX);
  for (const id of TOPIC_IDS) if (typeof e.skills[id] === 'number') e.skills[id] = clamp(e.skills[id], 0, SKILL_MAX);
  return e;
}

export function clampPlayer(p: Player) {
  p.energy = clamp(p.energy, 0, 100);
  p.stress = clamp(p.stress, 0, 100);
  p.motivation = clamp(p.motivation, 0, 100);
  p.grades = clamp(p.grades, 0, 100);
  clampSkills(p);
  if (p.favour) {
    p.favour.teacher = clamp(p.favour.teacher, 0, 100);
    p.favour.parents = clamp(p.favour.parents, 0, 100);
  }
  return p;
}

export const hasQual = (p: Player, id: string, year: number) => p.qualifications.includes(`${id}@${year}`);
export function addQual(p: Player, id: string, year: number) {
  if (!hasQual(p, id, year)) p.qualifications.push(`${id}@${year}`);
}
