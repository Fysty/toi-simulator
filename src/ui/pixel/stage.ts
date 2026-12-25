// A picture with the character in it: what is behind, the character, and what
// is in front, so that the character can move without drawing the rest again.
import type { Look } from '../../core/types.ts';
import type { Mood } from './actor.ts';
import { PixelCanvas, type Picture } from './canvas.ts';

export interface ActorAt {
  x: number;
  y: number;
  look: Look;
  mood: Mood;
}
export interface Stage {
  w: number;
  h: number;
  back: Picture;
  actor: ActorAt;
  front: Picture;
  label: string;
}

/** paint draws what is behind on `back` and then what is in front on `front`; it returns the character. */
export function stage(w: number, h: number, label: string, paint: (back: PixelCanvas, front: PixelCanvas) => ActorAt): Stage {
  const back = new PixelCanvas(w, h);
  const front = new PixelCanvas(w, h);
  const actor = paint(back, front);
  return { w, h, back: back.picture(), actor, front: front.picture(), label };
}
