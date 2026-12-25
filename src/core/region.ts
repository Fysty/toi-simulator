// The home region (state.region): where the player takes the 區賽. The region
// sets the 區賽's size and how many of its contestants go on to NHSPC
// (data/regions.ts); contestDef() is the contest as this game plays it.
import { CONTESTS } from '../data/contests.ts';
import { REGIONS, REGION_BY_ID } from '../data/regions.ts';
import { STYLE_IDS, type RegionalMix } from '../data/problems/highSchool/regional.ts';
import { WEEKS_PER_YEAR } from './calendar.ts';
import { createRng, randInt, shuffle, weightedPick } from './rng.ts';
import type { ContestDef, ContestId, GameState, Region, RegionId, Rng, Session } from './types.ts';

/** Fallback for a state without a valid region. */
export const DEFAULT_REGION: RegionId = 'newTaipei';

/** A new game's home region, weighted by `weight` (draws one number from rng). */
export const rollRegion = (rng: Rng): RegionId => weightedPick(rng, REGIONS.map((r) => [r.id, r.weight]));

/**
 * A region picked from a seed alone, weighted like rollRegion (for saves from
 * before regions: the same old save always gets the same region, and state.rng
 * is not touched).
 */
export function regionFromSeed(seed: number): RegionId {
  const total = REGIONS.reduce((a, r) => a + r.weight, 0);
  // Knuth's multiplicative hash, so that nearby seeds spread over the regions.
  let x = Math.imul((Number(seed) >>> 0) ^ 0x9e3779b9, 2654435761) >>> 0;
  x %= total;
  for (const r of REGIONS) {
    if (x < r.weight) return r.id;
    x -= r.weight;
  }
  return DEFAULT_REGION;
}

export const regionOf = (state: Pick<GameState, 'region'>): Region => REGION_BY_ID[state.region] ?? REGION_BY_ID[DEFAULT_REGION];

// A fixed draw per career and region, independent of the activity and contest
// RNG. The main style lasts three years. Each year gets a different secondary style.
export function regionalMix(state: Pick<GameState, 'region' | 'seed' | 'week'>): RegionalMix {
  const region = REGIONS.indexOf(regionOf(state));
  const rng = createRng(state.seed ^ Math.imul(region + 1, 0x9e3779b9));
  const styles = shuffle(rng, [...STYLE_IDS]);
  return { main: styles[0], secondary: styles[1 + Math.floor(state.week / WEEKS_PER_YEAR)] };
}

/**
 * The contest as this game plays it. For the 區賽: the region's name, its
 * field ([min, max] entrants including the player) and its quota (top
 * `quota` → NHSPC). Other contests are the plain CONTESTS entry.
 */
export function contestDef(
  state: Pick<GameState, 'region'> & Partial<Pick<GameState, 'seed' | 'week'>>, id: ContestId,
): ContestDef {
  const def = CONTESTS[id];
  if (id !== 'regional') return def;
  const r = regionOf(state);
  const { seed, week } = state;
  return {
    ...def,
    // A caller asking only for the region's name or quota has no paper.
    problemBank: seed == null || week == null ? undefined : regionalMix({ region: r.id, seed, week }),
    // 「區域資訊學科能力競賽（區賽）・新北區」, as the UI writes the full name.
    zh: `${def.zh}・${r.zh}`,
    en: `${def.en} · ${r.en}`,
    field: { ...def.field, entrants: r.field },
    qualifies: { id: 'nhspc', topK: r.quota },
  };
}

/**
 * The def a session is finished under: contestDef, except that a session which
 * records its own quota (s.topK: a 區賽 started before regions, under the old
 * top-12 rule; see save.ts 2 → 3) keeps it.
 */
export function sessionDef(state: Pick<GameState, 'region'>, s: Pick<Session, 'contestId' | 'topK'>): ContestDef {
  const def = contestDef(state, s.contestId);
  if (!s.topK || def.qualifies?.topK == null) return def;
  return { ...def, qualifies: { ...def.qualifies, topK: s.topK } };
}

/**
 * The def with this year's field size rolled: `field.entrants` is the number
 * of contestants including the player, so field.size (NPCs) is one less.
 * Draws one number from rng only when the def has `entrants`.
 */
export function rollField(def: ContestDef, rng: Rng): ContestDef {
  const e = def.field.entrants;
  if (!e) return def;
  return { ...def, field: { ...def.field, size: randInt(rng, e[0], e[1]) - 1 } };
}
