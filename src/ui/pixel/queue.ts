// On the way into a contest: a school corridor seen from outside, and everybody
// queueing for the computer room. The parapet hides their legs.
import type { Look } from '../../core/types.ts';
import { actorPicture, MOOD_POSE, ORIGIN, type Mood, type Pose } from './actor.ts';
import { PixelCanvas, type Picture } from './canvas.ts';
import { HEAD_IDS, OUTFIT_IDS } from './look.ts';
import { flags, K, kid, WHITE, WOOD } from './parts.ts';

export interface Queue {
  w: number;
  h: number;
  back: Picture;
  /** From the front of the queue to its end, each where it stands at first. */
  people: { x: number; y: number; picture: Picture; you: boolean }[];
  /** The room and the parapet. */
  front: Picture;
}
/** How far the queue walks (see Queue.module.css): you are just inside then. */
export const WALK = 84;
const DOOR = 122;
const YOU = 3;
const LENGTH = 11;
const STEP = 21;
const FLOOR = 60; // where people are cut off

const SOME: [mood: Mood, pose: Partial<Pose>][] = [
  ['normal', {}], ['worried', {}], ['normal', { arms: 'both', prop: 'book_back', eyes: 'down' }], ['happy', {}],
  ['tired', {}], ['normal', { arms: 'hold', prop: 'tea' }], ['normal', { mouth: 'open', fx: 'talk' }],
];

export function queueScene(contestId: string, look: Look): Queue {
  const c = new PixelCanvas(180, 100);
  // the ceiling, the wall of the corridor with windows and a notice board
  c.rect(0, 0, 180, 100, '#e4e6d6').rect(0, 0, 180, 10, '#b9b3a4').rect(0, 10, 180, 1, K).rect(0, 46, 180, 14, '#b9cfc0').rect(0, 45, 180, 1, '#8fa598');
  for (const x of [6, 78]) {
    c.box(x, 15, 34, 24, '#a9d4e8', K).rect(x + 16, 16, 2, 22, K);
    for (let i = 0; i < 6; i++) c.rect(x + 4 + i, 32 - i * 2, 2, 2, '#cfe8f3').rect(x + 21 + i, 32 - i * 2, 2, 2, '#cfe8f3');
  }
  c.box(45, 14, 28, 22, '#d9b37c', WOOD).rect(48, 17, 8, 10, WHITE).rect(50, 19, 4, 1, '#aeb9b8').rect(50, 21, 4, 1, '#aeb9b8').rect(59, 18, 10, 6, '#a9d4e8').rect(60, 27, 8, 5, '#e8b7a0');
  if (contestId === 'ioi' || contestId === 'apio') flags(c);

  const f = new PixelCanvas(180, 100);
  // the computer room, its door open
  f.rect(DOOR + 5, 11, 60, 72, '#d9d3c4').rect(DOOR + 4, 11, 1, 72, K).box(DOOR, 22, 5, 38, WOOD, K).dot(DOOR + 2, 42, '#f0be4a');
  f.box(133, 13, 44, 9, '#2a6249', K);
  f.box(133, 26, 44, 26, '#8fb8a8', K);
  const inside = new PixelCanvas(42, 24);
  kid(inside, -4, 3, { head: 'glasses', outfit: 'hoodie' }, 'normal');
  kid(inside, 19, 3, { head: 'long', outfit: 'jacket' }, 'worried');
  for (const x of [14, 37]) inside.box(x, 14, 9, 7, '#6f7e80', K).rect(x + 3, 21, 3, 1, K);
  inside.rect(0, 22, 42, 2, '#d9a870');
  // the parapet, and the ground floor below
  f.rect(0, FLOOR - 3, DOOR + 4, 1, K).rect(0, FLOOR - 2, DOOR + 4, 4, '#f4f1e6').rect(0, FLOOR + 2, DOOR + 4, 1, '#8d9a9c').rect(0, FLOOR + 3, DOOR + 4, 20, '#c9c3b2');
  for (let x = 8; x < DOOR - 8; x += 16) f.rect(x, FLOOR + 6, 9, 13, '#b5ae9b').rect(x, FLOOR + 6, 9, 1, '#8d9a9c');
  f.rect(0, 83, 180, 1, K).rect(0, 84, 180, 5, '#8d9a9c').rect(0, 89, 180, 11, '#6f7e80');
  for (let x = 0; x < 180; x += 6) f.rect(x, 93 - (x % 4), 5, 7 + (x % 4), x % 4 ? '#3f8f68' : '#2a6249');

  const heads = HEAD_IDS.filter((id) => id !== look.head);
  const people = Array.from({ length: LENGTH }, (_, i) => {
    const you = i === YOU;
    const [mood, pose] = you ? (['normal', {}] as const) : SOME[i % SOME.length];
    const who: Look = you ? look : { head: heads[(i * 3) % heads.length], outfit: OUTFIT_IDS[(i * 5 + 1) % OUTFIT_IDS.length] };
    return {
      x: 104 - i * STEP - ORIGIN.x, y: FLOOR - 26 - ORIGIN.y, you,
      picture: actorPicture(who, { ...MOOD_POSE[mood], ...(mood === 'normal' ? { eyes: 'right' } : {}), ...pose }),
    };
  });
  return { w: 180, h: 100, back: c.picture(), people, front: withInside(f, inside).picture() };
}

/** Put the picture seen through the window onto it. */
function withInside(f: PixelCanvas, inside: PixelCanvas) {
  for (const [fill, d] of inside.picture().paths) for (const [, x, y, n] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) f.rect(134 + Number(x), 27 + Number(y), Number(n), 1, fill);
  return f;
}
