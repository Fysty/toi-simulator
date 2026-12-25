// Pixel scenes: the player's room, the contest hall, event pictures. Each
// function returns a Picture built only from what the player may know.
import type { BackgroundId, Player } from '../../core/types.ts';
import { PixelCanvas, type Picture } from './canvas.ts';
import { ICONS, PALETTE } from './icons.ts';

const K = '#26343b';
const SKIN = '#f0c39d';
const SKIN2 = '#dca57c';
const WHITE = '#fdfbf2';

// Hair and clothes per background, so each start feels like someone else.
const LOOK: Record<BackgroundId, { hair: string; top: string; trim: string; extra: string }> = {
  early_coder: { hair: '#2b2b33', top: '#4a5d6b', trim: '#8fb8c9', extra: 'headphones' },
  gifted_math: { hair: '#3a2a22', top: '#f4f1e6', trim: '#3d78b8', extra: 'glasses' },
  ordinary: { hair: '#4a3226', top: '#f4f1e6', trim: '#3f8f68', extra: '' },
  cram_kid: { hair: '#2f2a2a', top: '#e3b352', trim: '#b57f2c', extra: 'bangs' },
  science_class: { hair: '#33302e', top: '#ffffff', trim: '#a9b8ba', extra: 'coat' },
};

export type Mood = 'normal' | 'happy' | 'tired' | 'worried' | 'burnout';
export type ContestMood = 'calm' | 'worried' | 'ac' | 'wa' | 'final';

export function moodOf(p: Player): Mood {
  if ((p.flags?.burnout ?? 0) > 0) return 'burnout';
  if (p.stress > 75) return 'worried';
  if (p.energy < 25) return 'tired';
  if (p.motivation >= 75 && p.stress < 50) return 'happy';
  return 'normal';
}

/** Head and shoulders, 22×26, front view. */
function kid(c: PixelCanvas, x: number, y: number, bg: BackgroundId, mood: Mood = 'normal') {
  const L = LOOK[bg] ?? LOOK.ordinary;
  const drop = mood === 'burnout' ? 3 : mood === 'tired' ? 1 : 0;
  // body
  c.rect(x + 3, y + 18, 16, 8, K).rect(x + 4, y + 18, 14, 8, L.top);
  c.rect(x + 2, y + 20, 1, 6, K).rect(x + 19, y + 20, 1, 6, K).rect(x + 3, y + 20, 1, 6, L.top).rect(x + 18, y + 20, 1, 6, L.top);
  c.rect(x + 8, y + 18, 6, 2, L.trim).rect(x + 10, y + 20, 2, 6, L.extra === 'coat' ? '#5a7f94' : L.trim);
  // head
  y += drop;
  c.rect(x + 9, y + 16, 4, 3, SKIN2);
  c.rect(x + 4, y + 2, 14, 15, K).rect(x + 5, y + 1, 12, 17, K).rect(x + 3, y + 5, 16, 9, K);
  c.rect(x + 5, y + 6, 12, 10, SKIN).rect(x + 6, y + 16, 10, 1, SKIN);
  c.rect(x + 4, y + 9, 1, 3, SKIN).rect(x + 17, y + 9, 1, 3, SKIN);
  // hair
  c.rect(x + 5, y + 2, 12, 5, L.hair).rect(x + 4, y + 4, 2, 5, L.hair).rect(x + 16, y + 4, 2, 5, L.hair);
  c.rect(x + 7, y + 7, 2, 1, L.hair).rect(x + 12, y + 7, 3, 1, L.hair);
  if (L.extra === 'bangs') c.rect(x + 6, y + 7, 10, 1, L.hair);
  if (mood === 'burnout') c.dot(x + 8, y, L.hair).dot(x + 13, y, L.hair).dot(x + 14, y - 1, L.hair);
  // face
  const eye = (ex: number) => {
    if (mood === 'happy') c.dot(ex, y + 11, K).dot(ex + 1, y + 10, K).dot(ex + 2, y + 11, K);
    else if (mood === 'tired') c.rect(ex, y + 11, 3, 1, K).rect(ex, y + 12, 3, 1, SKIN2);
    else if (mood === 'burnout') c.dot(ex, y + 10, K).dot(ex + 2, y + 10, K).dot(ex + 1, y + 11, K).dot(ex, y + 12, K).dot(ex + 2, y + 12, K);
    else c.rect(ex + 1, y + 10, 1, 2, K).dot(ex + 1, y + 9, mood === 'worried' ? K : SKIN);
  };
  eye(x + 6);
  eye(x + 13);
  if (mood === 'happy') c.rect(x + 9, y + 14, 4, 1, K).dot(x + 8, y + 13, K).dot(x + 13, y + 13, K).rect(x + 6, y + 13, 2, 1, '#e8967c').rect(x + 14, y + 13, 2, 1, '#e8967c');
  else if (mood === 'worried') c.dot(x + 9, y + 14, K).dot(x + 10, y + 13, K).dot(x + 11, y + 14, K).dot(x + 12, y + 13, K).rect(x + 18, y + 6, 1, 3, '#7cc0e0').dot(x + 18, y + 9, '#4c9cc8');
  else if (mood === 'burnout') c.rect(x + 9, y + 14, 4, 2, K);
  else c.rect(x + 10, y + 14, 2, 1, K);
  if (L.extra === 'glasses') c.rect(x + 9, y + 10, 4, 1, K).rect(x + 5, y + 9, 1, 3, K).rect(x + 16, y + 9, 1, 3, K).rect(x + 6, y + 8, 3, 1, K).rect(x + 13, y + 8, 3, 1, K);
  if (L.extra === 'headphones') c.rect(x + 2, y + 8, 2, 6, '#cf4b42').rect(x + 18, y + 8, 2, 6, '#cf4b42').rect(x + 5, y, 12, 1, '#cf4b42');
}

const icon = (c: PixelCanvas, x: number, y: number, id: string) => c.grid(x, y, ICONS[id], PALETTE);

function monitor(c: PixelCanvas, x: number, y: number, w = 24, h = 16, lines = ['#f0be4a', '#a9d4e8', '#fdfbf2']) {
  c.box(x, y, w, h, '#1f4f3e', K).rect(x + w / 2 - 3, y + h, 6, 3, '#6f7e80').rect(x + w / 2 - 6, y + h + 2, 12, 1, K);
  for (let j = 0; j < Math.floor((h - 4) / 2); j++) c.rect(x + 3 + ((j * 2) % 5), y + 2 + j * 2, 5 + ((j * 7) % Math.max(4, w - 14)), 1, lines[j % lines.length]);
}

// ---------- your room ----------
function weatherIn(c: PixelCanvas, x: number, y: number, w: number, h: number, month: number, art: string | null) {
  const typhoon = art === 'typhoon';
  const winter = month === 12 || month <= 2;
  c.box(x, y, w, h, typhoon ? '#6d7f8a' : winter ? '#b9c9d2' : month >= 6 && month <= 9 ? '#8ecdec' : '#a9d4e8', K);
  if (typhoon) {
    for (let i = 0; i < 9; i++) c.dot(x + 3 + ((i * 7) % (w - 5)), y + 3 + ((i * 5) % (h - 6)), WHITE).dot(x + 2 + ((i * 7) % (w - 5)), y + 4 + ((i * 5) % (h - 6)), WHITE);
  } else if (!winter) {
    c.rect(x + w - 8, y + 3, 4, 4, '#f7d56b');
    c.rect(x + 3, y + 5, 7, 2, WHITE).rect(x + 5, y + 4, 4, 1, WHITE);
  } else c.rect(x + 2, y + 4, 10, 2, '#dfe7ea').rect(x + 12, y + 7, 9, 2, '#dfe7ea');
  // rooftops with a water tower, seen from a Taiwanese apartment
  c.rect(x + 1, y + h - 7, 9, 6, '#7f9a94').rect(x + 10, y + h - 5, w - 11, 4, '#98aca4').rect(x + 14, y + h - 9, 4, 4, '#c4cfcf').rect(x + 3, y + h - 5, 2, 2, '#f7d56b');
  c.rect(x + Math.floor(w / 2), y, 1, h, K);
  if (typhoon) for (let i = 3; i < h - 3; i++) c.dot(x + i, y + i, '#e9d9a6').dot(x + h - i, y + i, '#e9d9a6');
}

/** The main screen's picture: window follows month and weather, awards collect on the wall. */
export function roomScene(p: Player, { month, art = null, label = '' }: { month: number; art?: string | null; label?: string }): Picture {
  const c = new PixelCanvas(132, 57);
  c.rect(0, 0, 132, 40, '#cfe0d4').rect(0, 40, 132, 2, '#a8c2b2').rect(0, 42, 132, 15, '#b98a5e').rect(0, 47, 132, 1, '#a5784f').rect(0, 54, 132, 1, '#a5784f');
  weatherIn(c, 5, 5, 34, 21, month, art);
  // shelf
  c.rect(99, 22, 28, 2, '#8a5a3c').rect(99, 24, 28, 1, K);
  const spines = ['#cf4b42', '#3d78b8', '#f0be4a', '#3f8f68', '#a779c4', '#df8a3c'];
  const total = Object.values(p.skills ?? {}).reduce((a, b) => a + b, 0);
  for (let i = 0; i < Math.min(7, 2 + Math.floor(total / 60)); i++) c.rect(101 + i * 3, 14 + (i % 3), 2, 8 - (i % 3), spines[i % 6]);
  // certificates
  const best: Record<string, string> = { gold: '#f0be4a', first: '#f0be4a', silver: '#aeb9b8', second: '#aeb9b8' };
  (p.awards ?? []).slice(-5).forEach((a, i) => {
    const x = 44 + i * 11;
    const y = 4 + (i % 2);
    c.box(x, y, 9, 7, WHITE, '#8a5a3c').rect(x + 2, y + 2, 5, 1, '#aeb9b8').rect(x + 4, y + 4, 2, 1, best[a.tier] ?? '#df8a3c');
  });
  if (!(p.awards ?? []).length) c.box(80, 6, 11, 9, WHITE, '#8a5a3c').rect(82, 8, 7, 1, '#cf4b42').rect(82, 10, 7, 1, '#aeb9b8').rect(82, 12, 5, 1, '#aeb9b8');
  const mood = moodOf(p);
  kid(c, 55, 22, p.backgroundId, mood);
  // desk
  c.rect(12, 47, 108, 4, '#d9a870').rect(12, 46, 108, 1, K).rect(12, 51, 108, 1, K).rect(16, 52, 4, 5, '#8a5a3c').rect(112, 52, 4, 5, '#8a5a3c');
  monitor(c, 84, 28, 26, 15);
  icon(c, 28, 35, mood === 'tired' || mood === 'burnout' ? 'tea' : 'book');
  if (mood === 'worried') c.box(44, 43, 8, 3, WHITE, K).box(78, 44, 5, 2, WHITE, K);
  return c.picture(label);
}

export function portrait(bg: BackgroundId, mood: Mood = 'normal'): Picture {
  const c = new PixelCanvas(26, 28);
  c.rect(0, 0, 26, 28, '#cfe0d4');
  kid(c, 2, 2, bg, mood);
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
  { bg, mood = 'calm', left = 1 }: { bg: BackgroundId; mood?: ContestMood; left?: number },
): Picture {
  const v = VENUE[contestId] ?? CAMP_VENUE;
  const c = new PixelCanvas(120, 60);
  c.rect(0, 0, 120, 40, v.wall).rect(0, 38, 120, 2, K).rect(0, 40, 120, 20, v.floor);
  if (contestId === 'ioi') {
    ['#cf4b42', '#f0be4a', '#3f8f68', '#fdfbf2', '#a779c4', '#df8a3c', '#a9d4e8'].forEach((f, i) => c.rect(4 + i * 17, 3, 10, 6, f).rect(4 + i * 17, 3, 1, 10, WHITE));
  } else if (contestId === 'nhspc') c.rect(14, 3, 70, 8, v.board).rect(20, 6, 58, 2, '#f0be4a');
  else c.box(12, 3, 72, 15, v.board, '#8a5a3c').rect(18, 7, 22, 1, WHITE).rect(18, 10, 34, 1, '#a9c9ba').rect(18, 13, 14, 1, '#a9c9ba');
  // wall clock: the hand moves with the time left
  c.box(98, 4, 13, 13, WHITE, K);
  const a = (1 - left) * Math.PI * 2;
  for (let i = 1; i < 5; i++) c.dot(104 + Math.round(Math.sin(a) * i), 10 - Math.round(Math.cos(a) * i), mood === 'final' ? '#cf4b42' : K);
  // rivals in the row behind
  for (let i = 0; i < 5; i++) {
    const x = 4 + i * 25;
    c.rect(x + 3, 25, 7, 7, ['#33302e', '#4a3226', '#2b2b33', '#5b4030', '#33302e'][i]).rect(x + 1, 32, 11, 7, ['#7f9a94', '#8aa3b8', '#b39a7a', '#8f8aa8', '#7f9a94'][i]).rect(x + 12, 28, 9, 7, K).rect(x + 13, 29, 7, 5, '#5f8f7c');
  }
  const faces: Record<ContestMood, Mood> = { calm: 'normal', worried: 'worried', final: 'worried', ac: 'happy', wa: 'tired' };
  const face = faces[mood];
  kid(c, 40, 27, bg, face);
  c.rect(22, 52, 82, 8, '#d9a870').rect(22, 51, 82, 1, K);
  monitor(c, 68, 33, 26, 15, mood === 'ac' ? ['#8be0a5'] : mood === 'wa' ? ['#ff9b8f'] : undefined);
  icon(c, 25, 40, 'tea');
  if (mood === 'ac') c.dot(35, 27, '#f0be4a').rect(34, 29, 3, 1, '#f0be4a').dot(35, 31, '#f0be4a').dot(64, 25, '#f0be4a').rect(63, 27, 3, 1, '#f0be4a').dot(64, 29, '#f0be4a');
  return c.picture();
}

// ---------- event pictures ----------
type Paint = (c: PixelCanvas, p: Pick<Player, 'backgroundId'>) => void;
const PICTURES: Record<string, Paint> = {
  burnout(c, p) {
    c.rect(0, 0, 72, 44, '#2c3b4d').rect(0, 34, 72, 10, '#1f2b39');
    c.box(8, 4, 16, 14, '#48607c', K).rect(18, 7, 3, 3, '#f7e9b0');
    kid(c, 25, 12, p.backgroundId, 'burnout');
    c.rect(4, 36, 64, 3, '#8a5a3c').rect(4, 35, 64, 1, K);
    icon(c, 52, 23, 'tea');
    c.box(8, 31, 12, 4, WHITE, K);
  },
  cut(c, p) {
    // the shuttle bus home
    c.rect(0, 0, 72, 44, '#c9a24d').rect(0, 34, 72, 10, '#6f7e80').rect(0, 33, 72, 1, K);
    for (const x of [4, 39]) {
      c.box(x, 5, 29, 21, '#6d8aa3', K);
      for (let i = 0; i < 10; i++) c.rect(x + 2 + ((i * 11) % 25), 7 + ((i * 5) % 15), 1, 3, '#b9d4e4');
      c.rect(x + 1, 22, 27, 3, '#4d6a70');
    }
    kid(c, 24, 14, p.backgroundId, 'tired');
    c.rect(33, 27, 1, 3, '#4c9cc8').rect(38, 27, 1, 2, '#4c9cc8');
    c.rect(18, 38, 34, 6, '#3f5f8a').rect(18, 37, 34, 1, K);
  },
  national_team(c, p) {
    c.rect(0, 0, 72, 44, '#8ecdec').rect(0, 36, 72, 8, '#9aa9a5').rect(0, 35, 72, 1, K);
    // a plane, a red banner, and you
    c.rect(44, 14, 24, 5, WHITE).rect(66, 9, 3, 6, '#cf4b42').rect(50, 19, 9, 3, '#aeb9b8').rect(41, 15, 3, 3, WHITE).rect(47, 15, 15, 1, '#3d78b8');
    c.rect(3, 3, 38, 7, '#cf4b42').rect(8, 6, 28, 1, '#f0be4a').rect(4, 10, 1, 25, '#8a5a3c').rect(39, 10, 1, 25, '#8a5a3c');
    kid(c, 12, 12, p.backgroundId, 'happy');
    icon(c, 40, 24, 'flag');
  },
  training_invite(c, p) {
    c.rect(0, 0, 72, 44, '#cfe0d4').rect(0, 34, 72, 10, '#b98a5e').box(26, 3, 42, 22, '#2a6249', '#8a5a3c');
    c.rect(31, 8, 14, 1, WHITE).rect(33, 11, 20, 1, '#a9c9ba').rect(33, 14, 12, 1, '#a9c9ba').rect(54, 14, 8, 6, '#a9c9ba').rect(55, 15, 6, 4, '#2a6249');
    kid(c, 3, 12, p.backgroundId, 'happy');
    icon(c, 40, 29, 'training');
    c.rect(0, 38, 72, 6, '#d9a870').rect(0, 37, 72, 1, K);
  },
  gsat(c, p) {
    c.rect(0, 0, 72, 44, '#d5dfdc').rect(0, 34, 72, 10, '#9aa9a5').box(6, 3, 60, 9, '#2a6249', '#8a5a3c').rect(24, 7, 24, 1, WHITE);
    kid(c, 25, 11, p.backgroundId, 'worried');
    c.rect(12, 37, 48, 7, '#d9a870').rect(12, 36, 48, 1, K);
    c.box(17, 33, 9, 4, WHITE, K);
    icon(c, 48, 24, 'study');
  },
  rank_up(c, p) {
    c.rect(0, 0, 72, 44, '#27507f').rect(0, 36, 72, 8, '#1d3a5c');
    [8, 14, 20, 28].forEach((h, i) => c.box(4 + i * 9, 36 - h, 8, h, ['#aeb9b8', '#63b36c', '#4fb3b0', '#f0be4a'][i], K));
    kid(c, 46, 18, p.backgroundId, 'happy');
    for (const [x, y] of [[46, 8], [68, 12], [42, 20], [56, 5]]) c.dot(x, y - 1, '#f0be4a').rect(x - 1, y, 3, 1, '#f0be4a').dot(x, y + 1, '#f0be4a');
  },
  award(c, p) {
    c.rect(0, 0, 72, 44, '#a33c36').rect(0, 34, 72, 10, '#8a5a3c').rect(0, 33, 72, 1, K);
    for (let x = 0; x < 72; x += 8) c.rect(x, 0, 4, 33, '#8f322d');
    c.box(22, 32, 28, 12, '#f0be4a', K).rect(34, 35, 4, 6, WHITE);
    kid(c, 25, 7, p.backgroundId, 'happy');
    icon(c, 6, 17, 'medal');
    icon(c, 54, 17, 'medal');
  },
  graduation(c, p) {
    c.rect(0, 0, 72, 44, '#a9d4e8').rect(0, 30, 72, 14, '#8fb27a').rect(6, 12, 60, 19, '#c9785c').rect(6, 11, 60, 1, K).rect(31, 5, 10, 8, '#c9785c').rect(33, 7, 6, 4, WHITE);
    for (let i = 0; i < 6; i++) c.box(9 + i * 10 - (i > 2 ? 1 : 0), 16, 6, 8, '#f7e9b0', K);
    // friends on both sides, blossoms in the air
    kid(c, 3, 17, 'cram_kid', 'happy');
    kid(c, 47, 17, 'gifted_math', 'happy');
    kid(c, 25, 18, p.backgroundId, 'happy');
    for (let i = 0; i < 14; i++) c.dot((i * 23) % 72, (i * 11) % 28, '#f4a9b8');
  },
};
export function picture(id: string, p: Pick<Player, 'backgroundId'>, label = ''): Picture {
  const c = new PixelCanvas(72, 44);
  (PICTURES[id] ?? PICTURES.award)(c, p);
  return c.picture(label);
}

/** Start screen: the school at dusk, with a lit computer room on the top floor. */
export function titleScene(label = ''): Picture {
  const c = new PixelCanvas(200, 56);
  ['#f2b880', '#eda27c', '#d98a86', '#a7809a'].reverse().forEach((s, i) => c.rect(0, i * 11, 200, 12, s));
  c.rect(150, 22, 9, 9, '#fbe3a4').rect(149, 24, 11, 5, '#fbe3a4');
  c.rect(0, 34, 200, 12, '#8b6f8a');
  for (let i = 0; i < 14; i++) c.rect(i * 15, 28 + ((i * 7) % 8), 11, 14, '#6d5b7b').rect(i * 15 + 3, 31 + ((i * 7) % 8), 2, 2, '#fbe3a4');
  c.rect(0, 46, 200, 10, '#3d4a4f').rect(0, 45, 200, 1, K);
  c.box(34, 14, 96, 32, '#d8a184', K).box(74, 5, 16, 11, '#d8a184', K).box(78, 7, 8, 7, WHITE, K).rect(82, 9, 1, 2, K).rect(82, 11, 2, 1, K);
  for (let f = 0; f < 3; f++) for (let i = 0; i < 10; i++) {
    const lit = f === 0 && i >= 6 && i <= 8;
    if (!(f === 2 && (i === 4 || i === 5))) c.box(38 + i * 9, 18 + f * 9, 7, 6, lit ? '#9df0c0' : f === 1 && i === 2 ? '#fbe3a4' : '#5e6c84', K);
  }
  c.box(74, 35, 16, 11, '#5e4a44', K).rect(81, 36, 1, 10, K);
  for (const x of [14, 140, 178]) c.rect(x + 1, 16, 2, 30, '#5f3c2a').rect(x - 6, 13, 16, 2, '#2a6249').rect(x - 4, 11, 12, 2, '#3f8f68').rect(x - 8, 15, 4, 3, '#2a6249').rect(x + 8, 15, 4, 3, '#2a6249');
  // a student on the way home, still thinking about a problem
  c.rect(108, 40, 4, 4, '#26343b').rect(107, 44, 6, 6, WHITE).rect(107, 50, 6, 4, '#27507f').rect(113, 44, 3, 5, '#cf4b42');
  return c.picture(label);
}
