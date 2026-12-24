// Small shared math helpers (pure, no randomness).

export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const sigmoid = (x) => 1 / (1 + Math.exp(-x));
export const sum = (xs) => xs.reduce((a, b) => a + b, 0);
// Rounding to 0.1 / 0.01. `+ 0` turns -0 into 0 (JSON writes both as 0, but
// keeping state free of -0 makes saved and fresh state compare equal).
export const round1 = (x) => Math.round(x * 10) / 10 + 0;
export const round2 = (x) => Math.round(x * 100) / 100 + 0;
