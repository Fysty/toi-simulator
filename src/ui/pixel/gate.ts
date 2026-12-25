// The opening: the school gate on a summer morning, with the clubs recruiting.
import type { Look, Text } from '../../core/types.ts';
import { actorPicture, MOOD_POSE, ORIGIN, type Mood, type Pose } from './actor.ts';
import { PixelCanvas, type Picture } from './canvas.ts';
import { icon, K, WHITE, WOOD } from './parts.ts';
import { stage, type Stage } from './stage.ts';

interface Placed {
  x: number;
  y: number;
}
export interface Gate {
  w: number;
  h: number;
  back: Picture;
  /** New students at the gate, far away. */
  walkers: (Placed & { picture: Picture })[];
  /** The one behind the table, and the table with its name. */
  clubs: (Placed & { person: Picture; table: Picture; name: Text })[];
}

const [W, H] = [180, 100];

/** Somebody from the waist up, on nothing. */
export const bust = (look: Look, mood: Mood): Stage => stage(46, 34, '', () => ({ actor: { ...ORIGIN, look, mood } }));

const CLUBS: { x: number; y: number; name: Text; look: Look; pose: Partial<Pose>; cloth: string; thing: string }[] = [
  { x: -8, y: 34, name: { zh: '熱舞社', en: 'Dance' }, look: { head: 'ponytail', outfit: 'tracksuit' }, pose: { ...MOOD_POSE.happy, arms: 'cheer' }, cloth: '#a33c36', thing: 'medal' },
  { x: 34, y: 30, name: { zh: '桌遊社', en: 'Games' }, look: { head: 'curly', outfit: 'hoodie' }, pose: { mouth: 'open', fx: 'talk', eyes: 'right' }, cloth: '#7d549b', thing: 'cards_back' },
  { x: 106, y: 30, name: { zh: '籃球社', en: 'Hoops' }, look: { head: 'brown', outfit: 'yellow' }, pose: { ...MOOD_POSE.happy, arms: 'hold', prop: 'sports' }, cloth: '#b57f2c', thing: 'tea' },
  { x: 148, y: 34, name: { zh: '資訊社', en: 'CS club' }, look: { head: 'glasses', outfit: 'green_uniform' }, pose: { ...MOOD_POSE.happy, eyes: 'left' }, cloth: '#2a6249', thing: 'judge' },
];

export function gateScene(): Gate {
  const c = new PixelCanvas(W, H);
  // the sky
  c.rect(0, 0, W, 40, '#8ecdec').rect(0, 26, W, 16, '#a9d4e8');
  for (const [x, y, w] of [[10, 6, 24], [62, 3, 16], [134, 8, 28]]) c.rect(x, y + 2, w, 3, WHITE).rect(x + 4, y, Math.floor(w / 2), 2, WHITE);
  // the school, with a clock over the entrance
  c.box(30, 17, 120, 34, '#e8dcc0', K).box(78, 6, 24, 14, '#e8dcc0', K).box(85, 8, 10, 10, WHITE, K).rect(90, 10, 1, 4, K).rect(90, 13, 3, 1, K);
  for (let f = 0; f < 2; f++) for (let i = 0; i < 10; i++) c.box(34 + i * 11 + (i > 4 ? 3 : 0), 21 + f * 10, 9, 7, '#a9d4e8', K);
  // trees behind the wall
  for (const x of [8, 24, 156, 172]) c.rect(x - 1, 34, 3, 14, '#5f3c2a').rect(x - 9, 24, 19, 12, '#3f8f68').rect(x - 6, 20, 13, 5, '#3f8f68').rect(x - 9, 32, 19, 4, '#2a6249').rect(x - 4, 23, 4, 2, '#63b36c');
  // the wall, the pavement and the road up to the gate
  c.rect(0, 41, W, 12, '#c9785c').rect(0, 40, W, 1, K).rect(0, 45, W, 1, '#a85f47').rect(0, 49, W, 1, '#a85f47').rect(0, 53, W, 47, '#c9c3b2').rect(0, 53, W, 1, K);
  for (let x = 0; x < W; x += 15) c.rect(x, 68, 1, 32, '#b5ae9b');
  c.rect(0, 68, W, 1, '#b5ae9b').rect(0, 84, W, 1, '#b5ae9b');
  c.rect(68, 34, 44, 19, '#d9d3c4');
  for (let y = 53; y < H; y++) c.rect(68 - Math.floor((y - 53) / 2), y, 44 + 2 * Math.floor((y - 53) / 2), 1, '#aeb9b8');
  // the gate: two pillars and the banner between them
  for (const x of [58, 112]) c.box(x, 20, 10, 35, '#d9b37c', K).box(x - 1, 17, 12, 4, WOOD, K).box(x + 3, 26, 4, 14, WHITE, K).rect(x + 4, 28, 2, 1, K).rect(x + 4, 31, 2, 1, K).rect(x + 4, 34, 2, 1, K);
  c.box(68, 22, 44, 10, '#cf4b42', K).rect(70, 24, 40, 1, '#f0be4a').rect(70, 30, 40, 1, '#f0be4a');

  const walkers = ([[74, 40, '#fdfbf2', '#27507f', '#33302e'], [84, 42, '#fdfbf2', '#3f8f68', '#4a3226'], [93, 39, '#a779c4', '#3a4148', '#2b2b33'], [101, 43, '#fdfbf2', '#27507f', '#6b4128']] as const)
    .map(([x, y, top, legs, hair]) => ({
      x, y,
      // from behind: a bag on the back
      picture: new PixelCanvas(8, 15).rect(2, 1, 4, 4, hair).rect(1, 5, 6, 6, top).rect(2, 6, 4, 4, '#cf4b42').rect(2, 11, 2, 4, legs).rect(5, 11, 1, 4, legs).picture(),
    }));

  const clubs = CLUBS.map(({ x, y, name, look, pose, cloth, thing }) => {
    const person = new PixelCanvas(46, 34);
    for (const [fill, d] of actorPicture(look, { ...MOOD_POSE.normal, ...pose }).paths) for (const [, px, py, n] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) person.rect(Number(px) - 4, Number(py), Number(n), 1, fill);
    const table = new PixelCanvas(40, 52);
    table.rect(0, 33, 40, 1, K).rect(0, 34, 40, 2, '#d9a870').box(0, 36, 40, 10, cloth, K).rect(3, 46, 2, 6, K).rect(35, 46, 2, 6, K);
    icon(table, 28, 21, thing);
    return { x, y, name, person: person.picture(), table: table.picture() };
  });
  return { w: W, h: H, back: c.picture(), walkers, clubs };
}
