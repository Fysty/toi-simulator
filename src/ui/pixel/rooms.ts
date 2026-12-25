// The picture on the main screen: the classroom, your room, or a camp. Every
// room has the character in the same spot, so that it stays put when they change.
import type { ActivityId, Look, Player } from '../../core/types.ts';
import { moodOf } from './actor.ts';
import { PixelCanvas } from './canvas.ts';
import { habits, type Place } from './clips.ts';
import { lookOf, NEIGHBOURS } from './look.ts';
import { flags, K, kid, monitor, WHITE, WOOD } from './parts.ts';
import { drawWindow, weatherOf } from './sky.ts';
import { stage, type Arrival, type Scenery, type Stage } from './stage.ts';

export interface RoomOptions {
  place: Place;
  /** The week and its month. */
  week: number;
  month: number;
  typhoon?: boolean;
  newYear?: boolean;
  /** Last week's activities. */
  plan?: ActivityId[];
  label?: string;
  /** The latest award was not on the wall before. */
  newAward?: boolean;
}

const SPINES = ['#cf4b42', '#3d78b8', '#f0be4a', '#3f8f68', '#a779c4', '#df8a3c'];
/** More books the more you know. */
const books = (p: Player) => Math.min(7, 2 + Math.floor(Object.values(p.skills ?? {}).reduce((a, b) => a + b, 0) / 60));

const SEAL: Record<string, string> = { gold: '#f0be4a', first: '#f0be4a', silver: '#aeb9b8', second: '#aeb9b8' };
const certificate = (c: PixelCanvas, x: number, y: number, tier: string) =>
  c.box(x, y, 9, 7, WHITE, WOOD).rect(x + 2, y + 2, 5, 1, '#aeb9b8').rect(x + 4, y + 4, 2, 1, SEAL[tier] ?? '#df8a3c');
/** The latest awards, each where `at` says. isNew: the last one is only just being put up; it is returned instead. */
function certificates(c: PixelCanvas, p: Player, n: number, isNew: boolean | undefined, at: (i: number) => [x: number, y: number]): Arrival | undefined {
  const awards = (p.awards ?? []).slice(-n);
  const last = isNew ? awards.pop() : undefined;
  awards.forEach((a, i) => certificate(c, ...at(i), a.tier));
  if (!last) return undefined;
  const [x, y] = at(awards.length);
  return { how: 'slap', x, y, picture: certificate(new PixelCanvas(9, 7), 0, 0, last.tier).picture() };
}

/** Someone around you, never with your own head. */
const neighbour = (p: Player, i: number): Look => (NEIGHBOURS[i].head === lookOf(p).head ? { ...NEIGHBOURS[i], head: 'glasses' } : NEIGHBOURS[i]);

type Paint = (c: PixelCanvas, front: PixelCanvas, p: Player, o: RoomOptions) => Scenery;

const paintClass: Paint = (c, front, p, { week, month, typhoon, newAward }) => {
  c.rect(0, 0, 132, 40, '#e4e6d6').rect(0, 34, 132, 6, '#b9cfc0').rect(0, 40, 132, 2, '#8fa598').rect(0, 42, 132, 15, '#c2b8a3');
  for (let x = 6; x < 132; x += 20) c.rect(x, 42, 1, 15, '#aca28d');
  const sky = drawWindow(c, 5, 5, 34, 21, weatherOf(week, month, !!typhoon), 'school', month >= 6 && month <= 9);
  // the blackboard, with who is on duty today
  c.box(43, 3, 48, 21, '#2a6249', WOOD).rect(47, 7, 18, 1, WHITE).rect(47, 10, 25, 1, '#a9c9ba').rect(47, 13, 14, 1, '#a9c9ba').rect(84, 7, 2, 2, '#f0be4a').rect(84, 11, 2, 7, '#a9c9ba').rect(66, 23, 7, 1, WHITE);
  // the notice board
  c.box(95, 3, 33, 21, '#d9b37c', WOOD);
  const arrival = certificates(c, p, 6, newAward, (i) => [97 + (i % 3) * 10, 5 + Math.floor(i / 3) * 9]);
  if (!p.awards?.length) c.rect(98, 6, 8, 10, WHITE).rect(100, 8, 4, 1, '#aeb9b8').rect(100, 10, 4, 1, '#aeb9b8').rect(110, 7, 6, 5, '#a9d4e8').rect(119, 6, 6, 8, '#f7e9b0').rect(110, 15, 9, 5, '#e8b7a0');
  // classmates, each at a desk
  kid(c, 4, 26, neighbour(p, 0), 'normal');
  kid(c, 106, 26, neighbour(p, 1), 'tired');
  for (const x of [0, 102]) c.rect(x, 48, 30, 1, K).rect(x, 49, 30, 3, '#cf9f68').rect(x, 52, 30, 1, K).rect(x + 3, 53, 2, 4, '#6f7e80').rect(x + 25, 53, 2, 4, '#6f7e80');
  // your desk: textbooks, and a notebook
  front.rect(34, 46, 64, 1, K).rect(34, 47, 64, 4, '#d9a870').rect(34, 51, 64, 1, K).rect(37, 52, 3, 5, '#6f7e80').rect(92, 52, 3, 5, '#6f7e80');
  const n = books(p);
  for (let i = 0; i < n; i++) front.rect(80 + (i % 2), 44 - i * 2, 14, 2, SPINES[i % 6]).rect(92 + (i % 2), 44 - i * 2, 1, 2, WHITE);
  front.rect(80, 45 - n * 2, 15, 1, K);
  return { sky, arrival };
};

const paintHome: Paint = (c, front, p, { week, month, typhoon, newYear, newAward }) => {
  const summer = month >= 6 && month <= 9;
  c.rect(0, 0, 132, 40, '#cfe0d4').rect(0, 40, 132, 2, '#a8c2b2').rect(0, 42, 132, 15, '#b98a5e').rect(0, 47, 132, 1, '#a5784f').rect(0, 54, 132, 1, '#a5784f');
  const sky = drawWindow(c, 5, 5, 34, 21, weatherOf(week, month, !!typhoon), 'home', summer);
  // shelf
  c.rect(99, 22, 28, 2, WOOD).rect(99, 24, 28, 1, K);
  for (let i = 0; i < books(p); i++) c.rect(101 + i * 3, 14 + (i % 3), 2, 8 - (i % 3), SPINES[i % 6]);
  const arrival = certificates(c, p, 5, newAward, (i) => [44 + i * 11, 4 + (i % 2)]);
  if (!p.awards?.length) c.box(80, 6, 11, 9, WHITE, WOOD).rect(82, 8, 7, 1, '#cf4b42').rect(82, 10, 7, 1, '#aeb9b8').rect(82, 12, 5, 1, '#aeb9b8');
  // the bed: a thin blanket in summer, a thick quilt in winter
  c.rect(0, 30, 3, 17, WOOD).rect(3, 30, 1, 17, K).rect(4, 40, 42, 7, WHITE).box(5, 36, 10, 5, WHITE, K);
  if (summer) c.rect(17, 38, 29, 1, K).rect(17, 39, 29, 8, '#a9d4e8').rect(17, 42, 29, 1, WHITE);
  else c.rect(16, 33, 30, 1, K).rect(15, 34, 31, 13, '#a779c4').rect(15, 38, 31, 1, '#c9a8dd').rect(15, 43, 31, 1, '#c9a8dd').rect(25, 34, 1, 13, '#c9a8dd').rect(36, 34, 1, 13, '#c9a8dd');
  if (newYear) {
    // couplets by the window and 春 on the wall, the paper turned by a corner
    c.rect(40, 4, 3, 22, '#cf4b42');
    for (let y = 6; y < 25; y += 4) c.rect(41, y, 1, 2, '#f0be4a');
    for (let i = 0; i < 6; i++) c.rect(113 - i, 1 + i, 1 + 2 * i, 1, '#cf4b42').rect(113 - i, 11 - i, 1 + 2 * i, 1, '#cf4b42');
    c.rect(111, 4, 5, 1, '#f0be4a').rect(110, 6, 7, 1, '#f0be4a').rect(113, 3, 1, 4, '#f0be4a').rect(112, 8, 3, 2, '#f0be4a');
  }
  // desk
  front.rect(12, 47, 108, 4, '#d9a870').rect(12, 46, 108, 1, K).rect(12, 51, 108, 1, K).rect(16, 52, 4, 5, WOOD).rect(112, 52, 4, 5, WOOD);
  monitor(front, 84, 28, 26, 15);
  if (summer) {
    front.rect(117, 40, 2, 5, '#6f7e80').rect(113, 45, 10, 1, K);
    front.box(112, 28, 12, 12, '#eef4f2', K).rect(117, 30, 2, 8, '#8fb8c9').rect(114, 33, 8, 2, '#8fb8c9').rect(117, 33, 2, 2, K);
  }
  return { sky, arrival, item: { id: 'tea', x: 28, y: 35 } };
};

/** Side by side at a long table, a screen each. */
function longTable(c: PixelCanvas, front: PixelCanvas, p: Player) {
  kid(c, 0, 22, neighbour(p, 2), 'normal');
  kid(c, 111, 22, neighbour(p, 3), 'happy');
  front.rect(0, 46, 132, 1, K).rect(0, 47, 132, 5, '#d9d3c4').rect(0, 52, 132, 1, K).rect(10, 53, 3, 4, '#6f7e80').rect(119, 53, 3, 4, '#6f7e80');
  monitor(front, 23, 30, 18, 13);
  monitor(front, 82, 28, 26, 15);
}

const paintCamp: Paint = (c, front, p) => {
  c.rect(0, 0, 132, 40, '#dfd8c8').rect(0, 38, 132, 2, '#b8b09e').rect(0, 40, 132, 17, '#8f8a80');
  // the slides: a graph and its explanation
  c.rect(38, 1, 56, 2, '#6f7e80').box(40, 3, 52, 19, WHITE, K);
  c.rect(49, 9, 9, 1, '#8d9a9c').rect(52, 8, 1, 8, '#8d9a9c').rect(52, 15, 7, 1, '#8d9a9c');
  for (const [x, y, f] of [[46, 7, '#3d78b8'], [57, 8, '#cf4b42'], [51, 14, '#3f8f68'], [58, 14, '#f0be4a']] as const) c.rect(x, y, 3, 3, f);
  c.rect(67, 7, 20, 1, K).rect(67, 10, 16, 1, '#aeb9b8').rect(67, 13, 19, 1, '#aeb9b8').rect(67, 16, 12, 1, '#aeb9b8');
  // a whiteboard full of ideas, and the schedule
  c.box(4, 4, 28, 15, WHITE, '#8d9a9c').rect(7, 7, 9, 1, '#3d78b8').rect(7, 10, 14, 1, '#3d78b8').rect(7, 13, 6, 1, '#cf4b42').rect(20, 13, 8, 3, '#a9d4e8');
  c.box(100, 4, 26, 15, '#a33c36', K).rect(104, 8, 18, 1, '#f0be4a').rect(107, 12, 12, 1, '#f0be4a');
  longTable(c, front, p);
  return {};
};

const paintIoi: Paint = (c, front, p) => {
  c.rect(0, 0, 132, 40, '#294563').rect(0, 38, 132, 2, K).rect(0, 40, 132, 17, '#1d2f45');
  flags(c);
  c.rect(123, 3, 9, 6, '#cf4b42').rect(123, 3, 1, 10, WHITE).box(48, 12, 36, 9, '#3d78b8', K).rect(54, 16, 24, 1, WHITE);
  longTable(c, front, p);
  return {};
};

const PAINT: Record<Place, Paint> = { class: paintClass, home: paintHome, camp: paintCamp, ioi: paintIoi };

export function roomScene(p: Player, o: RoomOptions): Stage {
  const mood = moodOf(p);
  const look: Look = lookOf(p);
  return stage(132, 57, o.label ?? '', (c, front) => ({
    actor: { x: 55, y: 22, look, mood, habits: habits(o.place, mood, o.plan, o.month >= 6 && o.month <= 9) },
    ...PAINT[o.place](c, front, p, o),
  }));
}
