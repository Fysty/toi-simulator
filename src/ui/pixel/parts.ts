// What several scenes share.
import type { Look } from '../../core/types.ts';
import { drawActor, MOOD_POSE, type Mood } from './actor.ts';
import type { PixelCanvas } from './canvas.ts';
import { ICONS, PALETTE } from './icons.ts';

export const K = '#26343b';
export const WHITE = '#fdfbf2';
export const WOOD = '#8a5a3c';

/** Someone who does not move. */
export const kid = (c: PixelCanvas, x: number, y: number, look: Look, mood: Mood) => drawActor(c, x, y, look, MOOD_POSE[mood]);
export const icon = (c: PixelCanvas, x: number, y: number, id: string) => c.grid(x, y, ICONS[id], PALETTE);

export function monitor(c: PixelCanvas, x: number, y: number, w = 24, h = 16, lines = ['#f0be4a', '#a9d4e8', '#fdfbf2']) {
  c.box(x, y, w, h, '#1f4f3e', K).rect(x + w / 2 - 3, y + h, 6, 3, '#6f7e80').rect(x + w / 2 - 6, y + h + 2, 12, 1, K);
  for (let j = 0; j < Math.floor((h - 4) / 2); j++) c.rect(x + 3 + ((j * 2) % 5), y + 2 + j * 2, 5 + ((j * 7) % Math.max(4, w - 14)), 1, lines[j % lines.length]);
}

/** The colours of the flags around an international hall. */
export function flags(c: PixelCanvas) {
  ['#cf4b42', '#f0be4a', '#3f8f68', '#fdfbf2', '#a779c4', '#df8a3c', '#a9d4e8'].forEach((f, i) => c.rect(4 + i * 17, 3, 10, 6, f).rect(4 + i * 17, 3, 1, 10, WHITE));
}
