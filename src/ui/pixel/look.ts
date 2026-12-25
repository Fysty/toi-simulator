// The character: heads and outfits, freely combined, and how they are drawn.
import type { BackgroundId, HeadId, Look, OutfitId, Player, Text } from '../../core/types.ts';
import type { PixelCanvas } from './canvas.ts';

export type Mood = 'normal' | 'happy' | 'tired' | 'worried' | 'burnout';

const K = '#26343b';
const WHITE = '#fdfbf2';

interface Head extends Text {
  hair: string;
  skin: string;
  /** Neck and shadows. */
  skin2: string;
  extra?: 'headphones' | 'glasses' | 'bangs' | 'long' | 'ponytail' | 'curly';
}
interface Outfit extends Text {
  top: string;
  trim: string;
  /** Down the middle; the trim if there is none. */
  middle?: string;
  extra?: 'hood' | 'stripes' | 'print';
}

const LIGHT = { skin: '#f0c39d', skin2: '#dca57c' };
export const HEADS: Record<HeadId, Head> = {
  headphones: { zh: '戴耳機', en: 'Headphones', hair: '#2b2b33', ...LIGHT, extra: 'headphones' },
  glasses: { zh: '戴眼鏡', en: 'Glasses', hair: '#3a2a22', ...LIGHT, extra: 'glasses' },
  brown: { zh: '棕色短髮', en: 'Short brown hair', hair: '#4a3226', ...LIGHT },
  bangs: { zh: '齊瀏海', en: 'Straight bangs', hair: '#2f2a2a', ...LIGHT, extra: 'bangs' },
  black: { zh: '黑色短髮', en: 'Short black hair', hair: '#33302e', ...LIGHT },
  long: { zh: '長直髮', en: 'Long straight hair', hair: '#3b2b3a', skin: '#f6d2b3', skin2: '#e2b08c', extra: 'long' },
  ponytail: { zh: '馬尾', en: 'Ponytail', hair: '#6b4128', skin: '#e3ad82', skin2: '#c98f66', extra: 'ponytail' },
  curly: { zh: '捲髮', en: 'Curly hair', hair: '#3d2a20', skin: '#c68d62', skin2: '#a9724b', extra: 'curly' },
};
export const OUTFITS: Record<OutfitId, Outfit> = {
  jacket: { zh: '深色外套', en: 'Dark jacket', top: '#4a5d6b', trim: '#8fb8c9' },
  blue_uniform: { zh: '藍領制服', en: 'Blue-collar uniform', top: '#f4f1e6', trim: '#3d78b8' },
  green_uniform: { zh: '綠領制服', en: 'Green-collar uniform', top: '#f4f1e6', trim: '#3f8f68' },
  yellow: { zh: '黃上衣', en: 'Yellow shirt', top: '#e3b352', trim: '#b57f2c' },
  coat: { zh: '白袍', en: 'Lab coat', top: '#ffffff', trim: '#a9b8ba', middle: '#5a7f94' },
  hoodie: { zh: '連帽外套', en: 'Hoodie', top: '#a779c4', trim: '#7d549b', extra: 'hood' },
  tracksuit: { zh: '運動服', en: 'Tracksuit', top: '#cf4b42', trim: '#8f322d', middle: WHITE, extra: 'stripes' },
  tshirt: { zh: '黑色 T 恤', en: 'Black T-shirt', top: '#3a4148', trim: '#565f68', middle: '#3a4148', extra: 'print' },
};
export const HEAD_IDS = Object.keys(HEADS) as HeadId[];
export const OUTFIT_IDS = Object.keys(OUTFITS) as OutfitId[];

// ---------- whose look ----------
/** The looks from before they could be picked: each background had its own. */
const BY_BACKGROUND: Record<BackgroundId, Look> = {
  early_coder: { head: 'headphones', outfit: 'jacket' },
  gifted_math: { head: 'glasses', outfit: 'blue_uniform' },
  ordinary: { head: 'brown', outfit: 'green_uniform' },
  cram_kid: { head: 'bangs', outfit: 'yellow' },
  science_class: { head: 'black', outfit: 'coat' },
};
export const DEFAULT_LOOK: Look = BY_BACKGROUND.ordinary;
/** The friends on the graduation photo. */
export const FRIENDS: Look[] = [BY_BACKGROUND.cram_kid, BY_BACKGROUND.gifted_math];

/** A stored look, or null if it isn't one this version knows. */
export function readLook(raw: unknown): Look | null {
  const { head, outfit } = (raw ?? {}) as Partial<Look>;
  return HEAD_IDS.includes(head!) && OUTFIT_IDS.includes(outfit!) ? { head: head!, outfit: outfit! } : null;
}

export type Looks = Pick<Player, 'backgroundId' | 'look'>;
export const lookOf = (p: Looks): Look => readLook(p.look) ?? BY_BACKGROUND[p.backgroundId] ?? DEFAULT_LOOK;

/** Any look, with another head and another outfit than now. */
export function randomLook(now: Look): Look {
  const other = <T>(ids: T[], id: T) => {
    const rest = ids.filter((x) => x !== id);
    return rest[Math.floor(Math.random() * rest.length)];
  };
  return { head: other(HEAD_IDS, now.head), outfit: other(OUTFIT_IDS, now.outfit) };
}

// ---------- drawing ----------
function body(c: PixelCanvas, x: number, y: number, o: Outfit, skin: string) {
  if (o.extra === 'hood') c.rect(x + 4, y + 16, 14, 3, K).rect(x + 5, y + 16, 12, 3, o.trim);
  c.rect(x + 3, y + 18, 16, 8, K).rect(x + 4, y + 18, 14, 8, o.top);
  c.rect(x + 2, y + 20, 1, 6, K).rect(x + 19, y + 20, 1, 6, K).rect(x + 3, y + 20, 1, 6, o.top).rect(x + 18, y + 20, 1, 6, o.top);
  c.rect(x + 8, y + 18, 6, 2, o.trim).rect(x + 10, y + 20, 2, 6, o.middle ?? o.trim);
  if (o.extra === 'hood') c.rect(x + 8, y + 20, 1, 3, WHITE).rect(x + 13, y + 20, 1, 3, WHITE);
  if (o.extra === 'stripes') c.rect(x + 4, y + 19, 1, 7, WHITE).rect(x + 17, y + 19, 1, 7, WHITE);
  if (o.extra === 'print') {
    // >_ on the chest, short sleeves
    c.dot(x + 8, y + 21, '#8be0a5').dot(x + 9, y + 22, '#8be0a5').dot(x + 8, y + 23, '#8be0a5').rect(x + 11, y + 23, 3, 1, '#8be0a5');
    c.rect(x + 3, y + 24, 1, 2, skin).rect(x + 18, y + 24, 1, 2, skin);
  }
}

/** Head and shoulders, 22×26, front view. */
export function kid(c: PixelCanvas, x: number, y: number, look: Look, mood: Mood = 'normal') {
  const { hair, skin, skin2, extra } = HEADS[look.head];
  body(c, x, y, OUTFITS[look.outfit], skin);
  y += mood === 'burnout' ? 3 : mood === 'tired' ? 1 : 0;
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
  if (mood === 'burnout') c.dot(x + 8, y, hair).dot(x + 13, y, hair).dot(x + 14, y - 1, hair);
  // face
  const eye = (ex: number) => {
    if (mood === 'happy') c.dot(ex, y + 11, K).dot(ex + 1, y + 10, K).dot(ex + 2, y + 11, K);
    else if (mood === 'tired') c.rect(ex, y + 11, 3, 1, K).rect(ex, y + 12, 3, 1, skin2);
    else if (mood === 'burnout') c.dot(ex, y + 10, K).dot(ex + 2, y + 10, K).dot(ex + 1, y + 11, K).dot(ex, y + 12, K).dot(ex + 2, y + 12, K);
    else c.rect(ex + 1, y + 10, 1, 2, K).dot(ex + 1, y + 9, mood === 'worried' ? K : skin);
  };
  eye(x + 6);
  eye(x + 13);
  if (mood === 'happy') c.rect(x + 9, y + 14, 4, 1, K).dot(x + 8, y + 13, K).dot(x + 13, y + 13, K).rect(x + 6, y + 13, 2, 1, '#e8967c').rect(x + 14, y + 13, 2, 1, '#e8967c');
  else if (mood === 'worried') c.dot(x + 9, y + 14, K).dot(x + 10, y + 13, K).dot(x + 11, y + 14, K).dot(x + 12, y + 13, K).rect(x + 18, y + 6, 1, 3, '#7cc0e0').dot(x + 18, y + 9, '#4c9cc8');
  else if (mood === 'burnout') c.rect(x + 9, y + 14, 4, 2, K);
  else c.rect(x + 10, y + 14, 2, 1, K);
  if (extra === 'glasses') c.rect(x + 9, y + 10, 4, 1, K).rect(x + 5, y + 9, 1, 3, K).rect(x + 16, y + 9, 1, 3, K).rect(x + 6, y + 8, 3, 1, K).rect(x + 13, y + 8, 3, 1, K);
  if (extra === 'headphones') c.rect(x + 2, y + 8, 2, 6, '#cf4b42').rect(x + 18, y + 8, 2, 6, '#cf4b42').rect(x + 5, y, 12, 1, '#cf4b42');
}
