// The player's own screen in the contest hall, as time goes by.
import { PixelCanvas, type Picture } from './canvas.ts';

export type ScreenShow = 'write' | 'judge' | 'test' | 'tle';
/** The glass of a monitor, and since when it shows something. */
export interface Screen {
  x: number;
  y: number;
  w: number;
  h: number;
  show: ScreenShow;
  since: number;
}

const GLASS = '#1f4f3e';
const CODE = ['#f0be4a', '#a9d4e8', '#fdfbf2'];

/** The screen `ms` after it began to show this. */
export function screenPicture({ w, h, show }: Pick<Screen, 'w' | 'h' | 'show'>, ms: number): Picture {
  const c = new PixelCanvas(w, h).rect(0, 0, w, h, GLASS);
  const lines = Math.floor(h / 2);
  const line = (row: number, i: number, length = w) => c.rect(1 + ((i * 2) % 5), row * 2 + 1, Math.min(length, 6 + ((i * 7) % (w - 12))), 1, CODE[i % CODE.length]);
  if (show === 'write') {
    // the code grows letter by letter and scrolls up at the bottom
    const typed = Math.floor(ms / 40);
    const n = Math.floor(typed / 8);
    const top = Math.max(0, n - lines + 1);
    for (let i = top; i <= n; i++) line(i - top, i, i === n ? (typed % 8) * 2 : w);
  } else if (show === 'test') {
    const top = Math.floor(ms / 120);
    for (let r = 0; r < lines; r++) line(r, top + r);
  } else if (show === 'judge') {
    // always the same row of lights: it says nothing about the result
    const at = Math.floor(ms / 200) % 6;
    for (let i = 0; i < 5; i++) c.rect(2 + i * 4, Math.floor(h / 2) - 1, 3, 3, i < at ? '#f0be4a' : '#3f7a63');
  } else {
    // it just goes round and round
    const ring = [[0, -4], [3, -3], [4, 0], [3, 3], [0, 4], [-3, 3], [-4, 0], [-3, -3]];
    const at = Math.floor(ms / 200) % 8;
    ring.forEach(([dx, dy], i) => c.rect(Math.floor(w / 2) + dx, Math.floor(h / 2) + dy, 2, 2, (at - i + 8) % 8 < 3 ? '#ff9b8f' : '#3f7a63'));
  }
  return c.picture();
}
