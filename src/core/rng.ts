// Seeded, serializable RNG (mulberry32). The state lives in a plain object so a
// whole game can be JSON-saved and replayed deterministically.
import type { Rng } from './types.ts';

export function createRng(seed: number): Rng {
  return { state: seed >>> 0 };
}

export function nextFloat(rng: Rng) {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(nextFloat(rng) * (hi - lo + 1));
export const chance = (rng: Rng, p: number) => nextFloat(rng) < p;
export const pick = <T>(rng: Rng, arr: readonly T[]): T => arr[Math.floor(nextFloat(rng) * arr.length)];

export function normal(rng: Rng, mean = 0, sd = 1) {
  const u = 1 - nextFloat(rng);
  const v = nextFloat(rng);
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** pairs: [value, weight]. */
export function weightedPick<T>(rng: Rng, pairs: [value: T, weight: number][]): T {
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  let x = nextFloat(rng) * total;
  for (const [value, w] of pairs) {
    x -= w;
    if (x < 0) return value;
  }
  return pairs[pairs.length - 1][0];
}

export function shuffle<T>(rng: Rng, arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextFloat(rng) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
