// Small shared math helpers (pure, no randomness).

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
/** Every skill (the topics, speed, debug, impl) of the player and the NPCs is 0–SKILL_MAX. */
export const SKILL_MAX = 100;
export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
// Rounding to 0.1 / 0.01. `+ 0` turns -0 into 0 (JSON writes both as 0, but
// keeping state free of -0 makes saved and fresh state compare equal).
export const round1 = (x: number) => Math.round(x * 10) / 10 + 0;
export const round2 = (x: number) => Math.round(x * 100) / 100 + 0;

/** What went wrong, from anything that can be thrown. */
export const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));
