// The character in motion. A Pose says how it sits; poseAt() says which pose it
// has at a moment, as a pure function of time, so a rebuilt screen carries on
// where it was. components/Actor.tsx keeps the time.
import type { ActivityId } from '../../core/types.ts';
import type { Look, Player } from '../../core/types.ts';
import { PixelCanvas, type Picture } from './canvas.ts';
import { CLIPS, showing, type Clip, type ClipId } from './clips.ts';
import { ICONS, PALETTE } from './icons.ts';
import { HEADS, OUTFITS, type Outfit } from './look.ts';

export type Mood = 'normal' | 'happy' | 'tired' | 'worried' | 'burnout';

export interface Pose {
  /** Where the head is, from sitting up straight. */
  head: [dx: number, dy: number];
  eyes: 'open' | 'blink' | 'left' | 'right' | 'down' | 'wide' | 'happy' | 'tired' | 'dizzy';
  mouth: 'flat' | 'smile' | 'wavy' | 'open';
  /** typeA and typeB take turns, and so do writeA and writeB (pencil and paper); hold: one hand out, with the prop; both: the prop in front, in two hands. */
  /** Off the chair, up to 2 pixels: the desk hides the rest. */
  jump?: number;
  arms: 'down' | 'typeA' | 'typeB' | 'writeA' | 'writeB' | 'cheer' | 'headHold' | 'chin' | 'hold' | 'both' | 'fist';
  /** An icon in the hand. */
  prop?: string;
  fx?: 'sweat' | 'zzz' | 'sparkle' | 'question' | 'steam' | 'bulb' | 'note' | 'talk';
}

/** How each mood sits still. */
export const MOOD_POSE: Record<Mood, Pose> = {
  normal: { head: [0, 0], eyes: 'open', mouth: 'flat', arms: 'down' },
  happy: { head: [0, 0], eyes: 'happy', mouth: 'smile', arms: 'down' },
  tired: { head: [0, 1], eyes: 'tired', mouth: 'flat', arms: 'down' },
  worried: { head: [0, 0], eyes: 'wide', mouth: 'wavy', arms: 'down', fx: 'sweat' },
  burnout: { head: [0, 3], eyes: 'dizzy', mouth: 'open', arms: 'down' },
};

export function moodOf(p: Player): Mood {
  if ((p.flags?.burnout ?? 0) > 0) return 'burnout';
  if (p.stress > 75) return 'worried';
  if (p.energy < 25) return 'tired';
  if (p.motivation >= 75 && p.stress < 50) return 'happy';
  return 'normal';
}

// ---------- time ----------
/** A clip that started at a moment of the shared clock. */
export interface Act {
  clip: ClipId;
  at: number;
  /** The activities it shows, one after the other, each for `step` ms. */
  shows?: ActivityId[];
  step?: number;
}

/** The clip's pose `ms` after its start; null once it is over. */
function clipPose(clip: Clip, ms: number): Partial<Pose> | null {
  if (ms < 0) return null;
  for (const [length, pose] of clip) {
    if (ms < length) return pose;
    ms -= length;
  }
  return null;
}

/** A fixed "random" number from 0 to 1 for the nth stretch of time. */
function chance(n: number, salt: number) {
  let x = Math.imul(n + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
  return ((x ^ (x >>> 15)) >>> 0) / 2 ** 32;
}
/** Something that lasts `length` ms, once at a varying moment of every `every` ms. Returns how far into it t is, or null. */
function now(t: number, every: number, length: number, salt: number, odds = 1): number | null {
  const n = Math.floor(t / every);
  if (chance(n, salt) >= odds) return null;
  const into = t - n * every - chance(n, salt + 1) * (every - length);
  return into >= 0 && into < length ? into : null;
}

/** Sitting there: the head stays still, and now and then the face changes. */
function idlePose(mood: Mood, t: number): Pose {
  const pose = { ...MOOD_POSE[mood] };
  const blink = now(t, 3600, 200, 40) !== null;
  switch (mood) {
    case 'happy':
      if (now(t, 8000, 2400, 10) !== null) pose.eyes = blink ? 'blink' : 'open';
      break;
    case 'tired': {
      const doze = now(t, 11000, 3000, 20);
      if (doze !== null) Object.assign(pose, doze < 2400 ? { eyes: 'blink', fx: 'zzz' } : { eyes: 'wide' }); // asleep, and up with a start
      break;
    }
    case 'burnout':
      if (now(t, 9000, 2400, 50) !== null) pose.fx = 'steam';
      break;
    default: {
      const every = mood === 'worried' ? 5000 : 9000;
      if (mood === 'normal' && now(t, 14000, 2000, 60, 0.6) !== null) pose.mouth = 'smile';
      if (now(t, every, 1200, 30, 0.6) !== null) pose.eyes = chance(Math.floor(t / every), 32) < 0.5 ? 'left' : 'right';
      if (blink) pose.eyes = 'blink';
    }
  }
  return pose;
}

/** One of the habits every HABIT_MS, at a varying moment, so 6 to 14 seconds apart. */
const HABIT_MS = 10000;
function habitAt(t: number, habits: ClipId[]): Act | null {
  if (!habits.length) return null;
  const n = Math.floor(t / HABIT_MS);
  return { clip: habits[Math.floor(chance(n, 70) * habits.length)], at: n * HABIT_MS + 1500 + chance(n, 71) * 4000 };
}

/** act: something going on right now; otherwise the character has its habits, or with `still` just sits there. */
export function poseAt(t: number, mood: Mood, act?: Act | null, habits: ClipId[] = [], still = false): Pose {
  const doing = (a: Act | null | undefined) => {
    const pose = a && clipPose(CLIPS[a.clip], t - a.at);
    return pose && a.shows ? showing(a.shows[Math.min(a.shows.length - 1, Math.floor((t - a.at) / (a.step ?? Infinity)))]) : pose;
  };
  const clip = doing(act) || (!still && doing(habitAt(t, habits)));
  if (clip) return { ...MOOD_POSE[mood], ...clip };
  return still ? MOOD_POSE[mood] : idlePose(mood, t);
}

// ---------- drawing ----------
const K = '#26343b';
const WHITE = '#fdfbf2';

function body(c: PixelCanvas, x: number, y: number, o: Outfit, skin: string, arms: Pose['arms']) {
  if (o.extra === 'hood') c.rect(x + 4, y + 16, 14, 3, K).rect(x + 5, y + 16, 12, 3, o.trim);
  c.rect(x + 3, y + 18, 16, 8, K).rect(x + 4, y + 18, 14, 8, o.top);
  const shortSleeves = o.extra === 'print';
  // sleeves hanging down; [outside, inside] columns
  const sleeve = (out: number, inner: number) => {
    c.rect(x + out, y + 20, 1, 6, K).rect(x + inner, y + 20, 1, 6, o.top);
    if (shortSleeves) c.rect(x + inner, y + 24, 1, 2, skin);
  };
  if (arms !== 'cheer') {
    if (arms !== 'hold') sleeve(2, 3);
    if (arms !== 'fist') sleeve(19, 18);
  }
  c.rect(x + 8, y + 18, 6, 2, o.trim).rect(x + 10, y + 20, 2, 6, o.middle ?? o.trim);
  if (o.extra === 'hood') c.rect(x + 8, y + 20, 1, 3, WHITE).rect(x + 13, y + 20, 1, 3, WHITE);
  if (o.extra === 'stripes') c.rect(x + 4, y + 19, 1, 7, WHITE).rect(x + 17, y + 19, 1, 7, WHITE);
  // >_ on the chest
  if (shortSleeves) c.dot(x + 8, y + 21, '#8be0a5').dot(x + 9, y + 22, '#8be0a5').dot(x + 8, y + 23, '#8be0a5').rect(x + 11, y + 23, 3, 1, '#8be0a5');
}

/** The arms that are not just hanging down, over the body and (all but cheer) the head. */
function drawArms(c: PixelCanvas, x: number, y: number, o: Outfit, skin: string, { arms, prop }: Pose) {
  const sleeve = o.extra === 'print' ? skin : o.top;
  const hand = (hx: number, hy: number) => c.rect(hx - 1, hy, 5, 3, K).rect(hx, hy - 1, 3, 5, K).rect(hx, hy, 3, 3, skin);
  if (arms === 'typeA' || arms === 'typeB') {
    // hands on the keyboard, one lifted
    const [l, r] = arms === 'typeA' ? [0, 1] : [1, 0];
    c.rect(x + 3, y + 20 + l, 5, 4, K).rect(x + 3, y + 21 + l, 5, 2, sleeve).rect(x + 14, y + 20 + r, 5, 4, K).rect(x + 14, y + 21 + r, 5, 2, sleeve);
    c.rect(x + 7, y + 20 + l, 3, 4, K).rect(x + 7, y + 21 + l, 2, 2, skin).rect(x + 12, y + 20 + r, 3, 4, K).rect(x + 13, y + 21 + r, 2, 2, skin);
  } else if (arms === 'writeA' || arms === 'writeB') {
    // a sheet of paper, one hand keeping it in place, the other with a pencil going along the line
    const px = x + (arms === 'writeA' ? 9 : 12);
    c.rect(x + 3, y + 20, 16, 6, K).rect(x + 4, y + 21, 14, 5, WHITE).rect(x + 7, y + 22, px - x - 6, 1, '#8d9a9c');
    c.rect(x + 1, y + 20, 4, 4, K).rect(x + 2, y + 21, 2, 2, sleeve).rect(x + 4, y + 21, 2, 2, skin);
    // the pencil leans out over the shoulder, so that it shows
    for (let i = 0; i < 9; i++) c.rect(px + i, y + 21 - i, 4, 1, K).rect(px + i, y + 22 - i, 4, 1, K);
    for (let i = 0; i < 9; i++) c.rect(px + 1 + i, y + 21 - i, 2, 1, i > 6 ? '#e8967c' : '#f0be4a');
    c.dot(px, y + 22, K).rect(px + 2, y + 20, 4, 4, K).rect(px + 3, y + 21, 2, 2, skin).rect(px + 5, y + 20, x + 20 - px - 5, 4, K).rect(px + 5, y + 21, x + 19 - px - 5, 2, sleeve);
  } else if (arms === 'cheer') {
    for (const ax of [x - 2, x + 19]) {
      c.rect(ax, y + 6, 5, 16, K).rect(ax + 1, y + 7, 3, 14, sleeve);
      hand(ax + 1, y + 3);
    }
    c.rect(x + 2, y + 19, 2, 2, o.top).rect(x + 18, y + 19, 2, 2, o.top);
  } else if (arms === 'fist') {
    c.rect(x + 18, y + 14, 5, 10, K).rect(x + 19, y + 15, 3, 8, sleeve);
    hand(x + 19, y + 11);
  } else if (arms === 'headHold') {
    for (const [ax, hx] of [[x, x + 2], [x + 18, x + 17]]) {
      c.rect(ax, y + 11, 4, 13, K).rect(ax + 1, y + 12, 2, 11, sleeve);
      hand(hx, y + 8);
    }
  } else if (arms === 'chin') {
    c.rect(x + 14, y + 18, 5, 6, K).rect(x + 14, y + 19, 4, 4, sleeve);
    hand(x + 12, y + 15);
  } else if (arms === 'hold') {
    c.rect(x - 1, y + 19, 6, 5, K).rect(x, y + 20, 5, 3, sleeve);
    if (prop) c.grid(x - 12, y + 10, ICONS[prop], PALETTE);
    hand(x - 2, y + 19);
  } else if (arms === 'both') {
    if (prop) c.grid(x + 5, y + 13, ICONS[prop], PALETTE);
    for (const [ax, hx] of [[x + 2, x + 4], [x + 17, x + 15]]) {
      c.rect(ax, y + 20, 3, 5, K).rect(ax + (hx > ax ? 1 : 0), y + 21, 2, 3, sleeve);
      hand(hx, y + 20);
    }
  }
}

function drawFx(c: PixelCanvas, x: number, y: number, fx: Pose['fx']) {
  const ink = (rows: string[], colour: string, dx = 21, dy = -2) => c.grid(x + dx, y + dy, rows, { x: colour });
  if (fx === 'sweat') c.rect(x + 18, y + 6, 1, 3, '#7cc0e0').dot(x + 18, y + 9, '#4c9cc8');
  else if (fx === 'zzz') ink(['....xxx', '......x', 'xxx..x.', '..x.xxx', '.x.....', 'xxx....'], K);
  else if (fx === 'question') ink(['.xxx.', 'x...x', '...x.', '..x..', '.....', '..x..'], '#cf4b42');
  else if (fx === 'bulb') c.grid(x + 21, y - 4, ['.kkk.', 'kywyk', 'kyyyk', 'kyyyk', '.kyk.', '.kEk.', '..k..'], PALETTE);
  else if (fx === 'note') ink(['..xx.', '..x.x', '..x..', 'xxx..', 'xxx..'], '#3d78b8');
  else if (fx === 'talk') c.grid(x - 9, y - 1, ['.kkkkkkk.', 'kwwwwwwwk', 'kwkwkwkwk', 'kwwwwwwwk', '.kkkkwkk.', '.....kk..'], PALETTE);
  else if (fx === 'steam') ink(['.x...x.', 'x...x..', '.x...x.', 'x...x..'], '#8d9a9c', 7, -6);
  else if (fx === 'sparkle') {
    const star = ['.x.', 'xxx', '.x.'];
    ink(star, '#f0be4a', 21, 0);
    ink(star, '#f0be4a', -3, 2);
    ink(star, '#f0be4a', 23, 8);
  }
}

/** Head and shoulders, 22×26, front view. */
export function drawActor(c: PixelCanvas, x: number, bodyY: number, look: Look, pose: Pose) {
  const { hair, skin, skin2, extra } = HEADS[look.head];
  const outfit = OUTFITS[look.outfit];
  const { eyes, mouth, arms } = pose;
  bodyY -= pose.jump ?? 0;
  const bodyX = x;
  body(c, bodyX, bodyY, outfit, skin, arms);
  if (arms === 'cheer') drawArms(c, bodyX, bodyY, outfit, skin, pose);
  x += pose.head[0];
  const y = bodyY + pose.head[1];
  // hair behind the head
  if (extra === 'long') {
    for (const hx of [x + 1, x + 16]) c.rect(hx, y + 5, 5, 16, K).rect(hx + 1, y + 5, 3, 15, hair);
  } else if (extra === 'ponytail') {
    c.rect(x + 17, y + 2, 5, 12, K).rect(x + 18, y + 3, 3, 10, hair).rect(x + 19, y + 14, 2, 1, K);
  }
  c.rect(x + 9, y + 16, 4, 3, skin2);
  c.rect(x + 4, y + 2, 14, 15, K).rect(x + 5, y + 1, 12, 17, K).rect(x + 3, y + 5, 16, 9, K);
  if (extra === 'curly') {
    c.rect(x + 2, y + 2, 18, 8, K).rect(x + 4, y, 14, 3, K).rect(x + 6, y - 1, 3, 1, K).rect(x + 12, y - 1, 4, 1, K);
    c.rect(x + 3, y + 3, 16, 6, hair).rect(x + 5, y + 1, 12, 3, hair).rect(x + 6, y, 3, 1, hair).rect(x + 12, y, 4, 1, hair);
  }
  c.rect(x + 5, y + 6, 12, 10, skin).rect(x + 6, y + 16, 10, 1, skin);
  c.rect(x + 4, y + 9, 1, 3, skin).rect(x + 17, y + 9, 1, 3, skin);
  // hair
  c.rect(x + 5, y + 2, 12, 5, hair).rect(x + 4, y + 4, 2, 5, hair).rect(x + 16, y + 4, 2, 5, hair);
  c.rect(x + 7, y + 7, 2, 1, hair).rect(x + 12, y + 7, 3, 1, hair);
  if (extra === 'bangs') c.rect(x + 6, y + 7, 10, 1, hair);
  if (extra === 'long') c.rect(x + 4, y + 8, 1, 6, hair).rect(x + 17, y + 8, 1, 6, hair).rect(x + 6, y + 7, 3, 1, hair).rect(x + 10, y + 6, 1, 1, skin);
  if (extra === 'ponytail') c.rect(x + 6, y + 7, 6, 1, hair).rect(x + 12, y + 7, 3, 1, skin).rect(x + 17, y + 4, 2, 2, '#cf4b42');
  if (extra === 'curly') {
    const curl = '#5e4333';
    for (const [dx, dy] of [[4, 5], [7, 2], [10, 4], [13, 2], [17, 5], [15, 5], [7, 6]]) c.dot(x + dx, y + dy, curl).dot(x + dx + 1, y + dy - 1, curl);
  }
  if (eyes === 'dizzy') c.dot(x + 8, y, hair).dot(x + 13, y, hair).dot(x + 14, y - 1, hair);
  // face
  const eye = (ex: number) => {
    if (eyes === 'happy') c.dot(ex, y + 11, K).dot(ex + 1, y + 10, K).dot(ex + 2, y + 11, K);
    else if (eyes === 'tired') c.rect(ex, y + 11, 3, 1, K).rect(ex, y + 12, 3, 1, skin2);
    else if (eyes === 'dizzy') c.dot(ex, y + 10, K).dot(ex + 2, y + 10, K).dot(ex + 1, y + 11, K).dot(ex, y + 12, K).dot(ex + 2, y + 12, K);
    else if (eyes === 'blink') c.rect(ex, y + 11, 3, 1, K);
    else if (eyes === 'down') c.rect(ex + 1, y + 12, 1, 1, K).rect(ex, y + 11, 3, 1, K);
    else {
      const at = eyes === 'left' ? ex : eyes === 'right' ? ex + 2 : ex + 1;
      c.rect(at, y + 10, 1, 2, K).dot(at, y + 9, eyes === 'wide' ? K : skin);
    }
  };
  eye(x + 6);
  eye(x + 13);
  if (mouth === 'smile') c.rect(x + 9, y + 14, 4, 1, K).dot(x + 8, y + 13, K).dot(x + 13, y + 13, K).rect(x + 6, y + 13, 2, 1, '#e8967c').rect(x + 14, y + 13, 2, 1, '#e8967c');
  else if (mouth === 'wavy') c.dot(x + 9, y + 14, K).dot(x + 10, y + 13, K).dot(x + 11, y + 14, K).dot(x + 12, y + 13, K);
  else if (mouth === 'open') c.rect(x + 9, y + 14, 4, 2, K);
  else c.rect(x + 10, y + 14, 2, 1, K);
  drawFx(c, x, y, pose.fx);
  if (extra === 'glasses') c.rect(x + 9, y + 10, 4, 1, K).rect(x + 5, y + 9, 1, 3, K).rect(x + 16, y + 9, 1, 3, K).rect(x + 6, y + 8, 3, 1, K).rect(x + 13, y + 8, 3, 1, K);
  if (extra === 'headphones') c.rect(x + 2, y + 8, 2, 6, '#cf4b42').rect(x + 18, y + 8, 2, 6, '#cf4b42').rect(x + 5, y, 12, 1, '#cf4b42');
  if (arms !== 'cheer') drawArms(c, bodyX, bodyY, outfit, skin, pose);
}

/** Where the character's top left corner is on actorPicture(): room for arms, props and fx. */
export const ORIGIN = { x: 14, y: 8 };
export function actorPicture(look: Look, pose: Pose): Picture {
  const c = new PixelCanvas(46, 34);
  drawActor(c, ORIGIN.x, ORIGIN.y, look, pose);
  return c.picture();
}
