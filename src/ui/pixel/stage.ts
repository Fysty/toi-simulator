// A picture with the character in it: what is behind, the character, and what
// is in front, so that the character can move without drawing the rest again.
import type { Look } from '../../core/types.ts';
import type { Mood } from './actor.ts';
import { PixelCanvas, type Picture } from './canvas.ts';
import type { ClipId } from './clips.ts';
import type { Screen } from './screen.ts';
import type { Sky } from './sky.ts';

export interface ActorAt {
  x: number;
  y: number;
  look: Look;
  mood: Mood;
  /** What it does now and then (see clips.ts); nothing if left out. */
  habits?: ClipId[];
}
/** Something that has just come into the picture; it is simply there without animations. */
export interface Arrival {
  /** slap: onto the wall, behind the character. rise: up from the ground, in front, and the character jumps on it. */
  how: 'slap' | 'rise';
  x: number;
  y: number;
  picture: Picture;
}
/** What moves or goes away besides the character. */
export interface Scenery {
  /** A window with weather outside. */
  sky?: Sky;
  /** A monitor that shows something moving. */
  screen?: Screen;
  /** An icon on the desk; gone while the character has it in the hand. */
  item?: { id: string; x: number; y: number };
  arrival?: Arrival;
}
export interface Stage extends Scenery {
  w: number;
  h: number;
  back: Picture;
  actor: ActorAt;
  front: Picture;
  label: string;
}

/** paint draws what is behind on `back` and then what is in front on `front`; it returns the character and the scenery. */
export function stage(w: number, h: number, label: string, paint: (back: PixelCanvas, front: PixelCanvas) => Scenery & { actor: ActorAt }): Stage {
  const back = new PixelCanvas(w, h);
  const front = new PixelCanvas(w, h);
  const painted = paint(back, front);
  return { w, h, back: back.picture(), front: front.picture(), label, ...painted };
}
