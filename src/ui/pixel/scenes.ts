// Pixel scenes: portraits, the contest hall, event pictures (the title is in title.ts, the
// main screen's rooms are in rooms.ts). Each function returns a Picture (a Stage,
// with the character in it) built only from what the player may know.
import type { Look } from '../../core/types.ts';
import type { Mood } from './actor.ts';
import { PixelCanvas, type Picture } from './canvas.ts';
import type { ClipId } from './clips.ts';
import { FRIENDS, lookOf, NEIGHBOURS, type Looks } from './look.ts';
import { flags, icon, K, kid, monitor, WHITE, WOOD } from './parts.ts';
import type { Screen } from './screen.ts';
import { stage, type Arrival, type Stage } from './stage.ts';

export type ContestMood = 'calm' | 'worried' | 'ac' | 'wa' | 'final';

// ---------- portraits ----------
const PORTRAIT_WALL = '#cfe0d4';
export const portrait = (look: Look, mood: Mood = 'normal', label = ''): Stage => stage(26, 28, label, (c) => {
  c.rect(0, 0, 26, 28, PORTRAIT_WALL);
  return { actor: { x: 2, y: 2, look, mood } };
});
/** Only the half that is being picked; it does not move. */
export function swatch(look: Look, part: 'head' | 'outfit'): Picture {
  const c = new PixelCanvas(26, part === 'head' ? 22 : 11);
  c.rect(0, 0, 26, 22, PORTRAIT_WALL);
  kid(c, 2, part === 'head' ? 2 : -15, look, 'normal');
  return c.picture();
}

// ---------- contest hall ----------
const VENUE: Record<string, { wall: string; floor: string; board: string }> = {
  regional: { wall: '#d5dfdc', floor: '#9aa9a5', board: '#2a6249' },
  nhspc: { wall: '#dcd6c4', floor: '#a98a63', board: '#a33c36' },
  ioi: { wall: '#294563', floor: '#1d2f45', board: '#3d78b8' },
  apio: { wall: '#c9d8e4', floor: '#8197a8', board: '#3d78b8' },
};
const CAMP_VENUE = { wall: '#dfd8c8', floor: '#8f8a80', board: '#2a6249' };

/** Only depends on what the player already sees. */
export function contestScene(
  contestId: string,
  { look, mood = 'calm', left = 1, habits, screen }: { look: Look; mood?: ContestMood; left?: number; habits?: ClipId[]; screen?: Pick<Screen, 'show' | 'since'> | null },
): Stage {
  const v = VENUE[contestId] ?? CAMP_VENUE;
  return stage(120, 60, '', (c, front) => {
    c.rect(0, 0, 120, 40, v.wall).rect(0, 38, 120, 2, K).rect(0, 40, 120, 20, v.floor);
    if (contestId === 'ioi') flags(c);
    else if (contestId === 'nhspc') c.rect(14, 3, 70, 8, v.board).rect(20, 6, 58, 2, '#f0be4a');
    else c.box(12, 3, 72, 15, v.board, '#8a5a3c').rect(18, 7, 22, 1, WHITE).rect(18, 10, 34, 1, '#a9c9ba').rect(18, 13, 14, 1, '#a9c9ba');
    // wall clock: the hand moves with the time left
    c.box(98, 4, 13, 13, mood === 'final' ? '#ffd0c8' : WHITE, K);
    const a = (1 - left) * Math.PI * 2;
    for (let i = 1; i < 5; i++) c.dot(104 + Math.round(Math.sin(a) * i), 10 - Math.round(Math.cos(a) * i), mood === 'final' ? '#cf4b42' : K);
    // rivals in the row behind
    for (let i = 0; i < 5; i++) {
      const x = 4 + i * 25;
      c.rect(x + 3, 25, 7, 7, ['#33302e', '#4a3226', '#2b2b33', '#5b4030', '#33302e'][i]).rect(x + 1, 32, 11, 7, ['#7f9a94', '#8aa3b8', '#b39a7a', '#8f8aa8', '#7f9a94'][i]).rect(x + 12, 28, 9, 7, K).rect(x + 13, 29, 7, 5, '#5f8f7c');
    }
    const faces: Record<ContestMood, Mood> = { calm: 'normal', worried: 'worried', final: 'worried', ac: 'happy', wa: 'tired' };
    front.rect(22, 52, 82, 8, '#d9a870').rect(22, 51, 82, 1, K);
    monitor(front, 68, 33, 26, 15, mood === 'ac' ? ['#8be0a5'] : mood === 'wa' ? ['#ff9b8f'] : undefined);
    if (mood === 'ac') front.dot(35, 27, '#f0be4a').rect(34, 29, 3, 1, '#f0be4a').dot(35, 31, '#f0be4a').dot(64, 25, '#f0be4a').rect(63, 27, 3, 1, '#f0be4a').dot(64, 29, '#f0be4a');
    return { actor: { x: 40, y: 27, look, mood: faces[mood], habits }, item: { id: 'tea', x: 25, y: 40 }, screen: screen ? { x: 69, y: 34, w: 24, h: 13, ...screen } : undefined };
  });
}

// ---------- event pictures ----------
/** c: behind the character, f: in front. Returns where the character is and its mood. */
type Paint = (c: PixelCanvas, f: PixelCanvas) => [x: number, y: number, mood: Mood, arrival?: Arrival];
const PICTURES: Record<string, Paint> = {
  burnout(c, f) {
    c.rect(0, 0, 72, 44, '#2c3b4d').rect(0, 34, 72, 10, '#1f2b39');
    c.box(8, 4, 16, 14, '#48607c', K).rect(18, 7, 3, 3, '#f7e9b0');
    f.rect(4, 36, 64, 3, '#8a5a3c').rect(4, 35, 64, 1, K);
    icon(f, 52, 23, 'tea');
    f.box(8, 31, 12, 4, WHITE, K);
    return [25, 12, 'burnout'];
  },
  cut(c, f) {
    // the shuttle bus home
    c.rect(0, 0, 72, 44, '#c9a24d').rect(0, 34, 72, 10, '#6f7e80').rect(0, 33, 72, 1, K);
    for (const x of [4, 39]) {
      c.box(x, 5, 29, 21, '#6d8aa3', K);
      for (let i = 0; i < 10; i++) c.rect(x + 2 + ((i * 11) % 25), 7 + ((i * 5) % 15), 1, 3, '#b9d4e4');
      c.rect(x + 1, 22, 27, 3, '#4d6a70');
    }
    f.rect(33, 27, 1, 3, '#4c9cc8').rect(38, 27, 1, 2, '#4c9cc8');
    f.rect(18, 38, 34, 6, '#3f5f8a').rect(18, 37, 34, 1, K);
    return [24, 14, 'tired'];
  },
  national_team(c, f) {
    c.rect(0, 0, 72, 44, '#8ecdec').rect(0, 36, 72, 8, '#9aa9a5').rect(0, 35, 72, 1, K);
    // a plane, a red banner, and you
    c.rect(44, 14, 24, 5, WHITE).rect(66, 9, 3, 6, '#cf4b42').rect(50, 19, 9, 3, '#aeb9b8').rect(41, 15, 3, 3, WHITE).rect(47, 15, 15, 1, '#3d78b8');
    c.rect(3, 3, 38, 7, '#cf4b42').rect(8, 6, 28, 1, '#f0be4a').rect(4, 10, 1, 25, '#8a5a3c').rect(39, 10, 1, 25, '#8a5a3c');
    icon(f, 40, 24, 'flag');
    return [12, 12, 'happy'];
  },
  training_invite(c, f) {
    c.rect(0, 0, 72, 44, '#cfe0d4').rect(0, 34, 72, 10, '#b98a5e').box(26, 3, 42, 22, '#2a6249', '#8a5a3c');
    c.rect(31, 8, 14, 1, WHITE).rect(33, 11, 20, 1, '#a9c9ba').rect(33, 14, 12, 1, '#a9c9ba').rect(54, 14, 8, 6, '#a9c9ba').rect(55, 15, 6, 4, '#2a6249');
    icon(f, 40, 29, 'training');
    f.rect(0, 38, 72, 6, '#d9a870').rect(0, 37, 72, 1, K);
    return [3, 12, 'happy'];
  },
  gsat(c, f) {
    c.rect(0, 0, 72, 44, '#d5dfdc').rect(0, 34, 72, 10, '#9aa9a5').box(6, 3, 60, 9, '#2a6249', '#8a5a3c').rect(24, 7, 24, 1, WHITE);
    f.rect(12, 37, 48, 7, '#d9a870').rect(12, 36, 48, 1, K);
    f.box(17, 33, 9, 4, WHITE, K);
    icon(f, 48, 24, 'study');
    return [25, 11, 'worried'];
  },
  qualify(c, f) {
    // the letter came: a mailbox downstairs, and the way on
    c.rect(0, 0, 72, 44, '#a9d4e8').rect(0, 32, 72, 12, '#8fb27a').rect(0, 31, 72, 1, K).rect(3, 6, 16, 3, WHITE).rect(6, 4, 8, 2, WHITE).rect(52, 9, 14, 3, WHITE).rect(55, 7, 7, 2, WHITE);
    c.box(3, 17, 12, 9, '#3f8f68', K).rect(5, 20, 8, 1, K).rect(8, 26, 2, 14, K);
    icon(f, 48, 22, 'envelope');
    f.rect(0, 38, 72, 6, '#c9785c').rect(0, 37, 72, 1, K);
    return [23, 12, 'happy'];
  },
  lounge(c, f) {
    // three friends and a table of mahjong, anime on the big screen
    c.rect(0, 0, 72, 44, '#5b4a63').rect(0, 34, 72, 10, '#4a3b52').box(21, 1, 30, 11, '#a9d4e8', K).rect(25, 5, 5, 5, '#f4a9b8').rect(38, 4, 6, 6, '#f0be4a').rect(33, 8, 3, 2, WHITE);
    kid(c, -1, 13, NEIGHBOURS[2], 'happy');
    kid(c, 51, 13, NEIGHBOURS[3], 'happy');
    f.rect(2, 36, 68, 8, '#2a6249').rect(2, 35, 68, 1, K);
    for (let i = 0; i < 9; i++) f.box(10 + i * 6, 33 + (i % 2), 5, 6, WHITE, K).dot(12 + i * 6, 35 + (i % 2), i % 3 ? '#3f8f68' : '#cf4b42');
    return [25, 13, 'happy'];
  },
  comeback(c, f) {
    // back at the desk, the sun coming up
    c.rect(0, 0, 72, 44, '#cfe0d4').rect(0, 34, 72, 10, '#b98a5e').box(4, 3, 24, 17, '#f2b880', K).rect(5, 13, 22, 6, '#d98a86').rect(12, 9, 8, 6, '#fbe3a4').rect(5, 15, 22, 4, '#8b6f8a').rect(15, 4, 1, 15, K);
    c.box(52, 4, 14, 10, WHITE, WOOD).rect(54, 7, 9, 1, '#cf4b42').rect(54, 10, 7, 1, '#aeb9b8');
    f.rect(0, 38, 72, 6, '#d9a870').rect(0, 37, 72, 1, K);
    monitor(f, 47, 20, 22, 14, ['#8be0a5', '#f0be4a', WHITE]);
    icon(f, 3, 26, 'book_back');
    return [21, 12, 'normal'];
  },
  rank_up(c, f) {
    c.rect(0, 0, 72, 44, '#27507f').rect(0, 36, 72, 8, '#1d3a5c');
    // the stairs, and a new step on top of them
    [6, 10, 14].forEach((h, i) => f.box(3 + i * 10, 44 - h, 11, h, ['#aeb9b8', '#63b36c', '#4fb3b0'][i], K));
    for (const [x, y] of [[8, 9], [66, 9], [20, 18], [69, 21]]) f.dot(x, y - 1, '#f0be4a').rect(x - 1, y, 3, 1, '#f0be4a').dot(x, y + 1, '#f0be4a');
    return [36, 2, 'happy', { how: 'rise', x: 33, y: 27, picture: new PixelCanvas(30, 27).box(0, 0, 30, 27, '#f0be4a', K).rect(13, 3, 4, 8, WHITE).picture() }];
  },
  award(c, f) {
    c.rect(0, 0, 72, 44, '#a33c36').rect(0, 34, 72, 10, '#8a5a3c').rect(0, 33, 72, 1, K);
    for (let x = 0; x < 72; x += 8) c.rect(x, 0, 4, 33, '#8f322d');
    c.box(22, 32, 28, 12, '#f0be4a', K).rect(34, 35, 4, 6, WHITE);
    icon(f, 6, 17, 'medal');
    icon(f, 54, 17, 'medal');
    return [25, 7, 'happy'];
  },
  graduation(c, f) {
    c.rect(0, 0, 72, 44, '#a9d4e8').rect(0, 30, 72, 14, '#8fb27a').rect(6, 12, 60, 19, '#c9785c').rect(6, 11, 60, 1, K).rect(31, 5, 10, 8, '#c9785c').rect(33, 7, 6, 4, WHITE);
    for (let i = 0; i < 6; i++) c.box(9 + i * 10 - (i > 2 ? 1 : 0), 16, 6, 8, '#f7e9b0', K);
    // friends on both sides, blossoms in the air
    kid(c, 3, 17, FRIENDS[0], 'happy');
    kid(c, 47, 17, FRIENDS[1], 'happy');
    for (let i = 0; i < 14; i++) f.dot((i * 23) % 72, (i * 11) % 28, '#f4a9b8');
    return [25, 18, 'happy'];
  },
};
export const picture = (id: string, p: Looks, label = ''): Stage => stage(72, 44, label, (back, front) => {
  const [x, y, mood, arrival] = (PICTURES[id] ?? PICTURES.award)(back, front);
  return { actor: { x, y, look: lookOf(p), mood }, arrival };
});
