// The start screen: the school at dusk. Clouds pass, windows light up, and people go home.
import { PixelCanvas, type Picture } from './canvas.ts';
import { K, WHITE } from './parts.ts';

const [W, H] = [200, 56];
export const TITLE_FRAME_MS = 200;

const wrap = (n: number, size: number) => ((n % size) + size) % size;
/** A fixed "random" number from 0 to 1. */
const chance = (a: number, b: number) => {
  let x = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  return ((x ^ (x >>> 13)) >>> 0) / 2 ** 32;
};

/** What never changes: far = behind the clouds, near = in front of them. */
export function titleScene(): { w: number; h: number; far: Picture; near: Picture } {
  const c = new PixelCanvas(W, H);
  ['#f2b880', '#eda27c', '#d98a86', '#a7809a'].reverse().forEach((s, i) => c.rect(0, i * 11, 200, 12, s));
  c.rect(150, 22, 9, 9, '#fbe3a4').rect(149, 24, 11, 5, '#fbe3a4');
  const f = new PixelCanvas(W, H);
  f.rect(0, 34, 200, 12, '#8b6f8a');
  for (let i = 0; i < 14; i++) f.rect(i * 15, 28 + ((i * 7) % 8), 11, 14, '#6d5b7b').rect(i * 15 + 3, 31 + ((i * 7) % 8), 2, 2, '#fbe3a4');
  f.rect(0, 46, 200, 10, '#3d4a4f').rect(0, 45, 200, 1, K);
  f.box(34, 14, 96, 32, '#d8a184', K).box(74, 5, 16, 11, '#d8a184', K).box(78, 7, 8, 7, WHITE, K).rect(82, 9, 1, 2, K).rect(82, 11, 2, 1, K);
  f.box(74, 35, 16, 11, '#5e4a44', K).rect(81, 36, 1, 10, K);
  for (const x of [14, 140, 178]) f.rect(x + 1, 16, 2, 30, '#5f3c2a').rect(x - 6, 13, 16, 2, '#2a6249').rect(x - 4, 11, 12, 2, '#3f8f68').rect(x - 8, 15, 4, 3, '#2a6249').rect(x + 8, 15, 4, 3, '#2a6249');
  return { w: W, h: H, far: c.picture(), near: f.picture() };
}

export function titleClouds(frame: number): Picture {
  const c = new PixelCanvas(W, H);
  for (const [start, y, slow, size, colour] of [[20, 3, 5, 16, '#c9a0ad'], [105, 8, 7, 11, '#e0a79c'], [170, 2, 4, 20, '#c194a8']] as const) {
    const x = wrap(start + Math.floor(frame / slow), W + size + 4) - size - 2;
    c.rect(x, y + 2, size, 2, colour).rect(x + 3, y, Math.floor(size / 2), 2, colour).rect(x + Math.floor(size / 2), y + 1, Math.floor(size / 3), 1, colour);
  }
  return c.picture();
}

/** Whether a classroom has its light on. The computer room upstairs always has. */
const WINDOW_FRAMES = 40;
export function isLit(floor: number, i: number, frame: number): boolean {
  if (frame < WINDOW_FRAMES) return floor === 1 && i === 2;
  return chance(floor * 10 + i, Math.floor((frame + i * 13 + floor * 5) / WINDOW_FRAMES)) < 0.22;
}

/** On the way home, all at their own pace. */
const WALKERS = [
  { from: 107, slow: 2, top: WHITE, legs: '#27507f', bag: '#cf4b42', way: 1 },
  { from: 60, slow: 3, top: '#a779c4', legs: '#3a4148', bag: '#f0be4a', way: -1 },
  { from: 250, slow: 2, top: WHITE, legs: '#3f8f68', bag: '#3d78b8', way: 1 },
  { from: 262, slow: 2, top: '#cf4b42', legs: '#27507f', bag: '#3a4148', way: 1 },
];
export function titleLife(frame: number): Picture {
  const c = new PixelCanvas(W, H);
  for (let f = 0; f < 3; f++) for (let i = 0; i < 10; i++) {
    if (f === 2 && (i === 4 || i === 5)) continue; // the door
    const [x, y] = [38 + i * 9, 18 + f * 9];
    const computers = f === 0 && i >= 6 && i <= 8;
    c.box(x, y, 7, 6, computers ? '#9df0c0' : isLit(f, i, frame) ? '#fbe3a4' : '#5e6c84', K);
    // somebody up there is still typing
    if (computers && frame) c.rect(x + 1 + (Math.floor(frame / 3) + i * 2) % 4, y + 2 + (Math.floor(frame / 11) + i) % 2, 2, 1, '#e4fff0');
  }
  for (const { from, slow, top, legs, bag, way } of WALKERS) {
    const step = Math.floor(frame / slow);
    const x = wrap(from + way * step, 320) - 10;
    c.rect(x + 1, 40, 4, 4, K).rect(x, 44, 6, 6, top).rect(way > 0 ? x - 1 : x + 5, 44, 2, 5, bag);
    if (step % 2) c.rect(x, 50, 2, 4, legs).rect(x + 4, 50, 2, 4, legs).rect(x + 2, 50, 2, 1, legs);
    else c.rect(x + 1, 50, 4, 4, legs);
  }
  return c.picture();
}
