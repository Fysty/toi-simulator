// The character: heads and outfits, freely combined. actor.ts draws them.
import type { BackgroundId, HeadId, Look, OutfitId, Player, Text } from '../../core/types.ts';

const WHITE = '#fdfbf2';

interface Head extends Text {
  hair: string;
  skin: string;
  /** Neck and shadows. */
  skin2: string;
  extra?: 'headphones' | 'glasses' | 'bangs' | 'long' | 'ponytail' | 'curly';
}
export interface Outfit extends Text {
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
/** Classmates, and whoever sits next to you at a camp. */
export const NEIGHBOURS: Look[] = [
  { head: 'long', outfit: 'green_uniform' }, { head: 'black', outfit: 'green_uniform' },
  { head: 'curly', outfit: 'hoodie' }, { head: 'ponytail', outfit: 'tracksuit' },
];
/** The friends on the graduation photo. */
export const FRIENDS: Look[] = [BY_BACKGROUND.cram_kid, BY_BACKGROUND.gifted_math];

/** A stored look, or null if it isn't one this version knows. */
export function readLook(raw: unknown): Look | null {
  const { head, outfit } = (raw ?? {}) as Partial<Look>;
  return HEAD_IDS.includes(head!) && OUTFIT_IDS.includes(outfit!) ? { head: head!, outfit: outfit! } : null;
}

export type Looks = Pick<Player, 'backgroundId' | 'look'>;
export const lookOf = (p: Looks): Look => readLook(p.look) ?? BY_BACKGROUND[p.backgroundId] ?? DEFAULT_LOOK;

/** The 學長 of the opening: someone with short hair who does not look like you. */
export function randomGuide(you: Look): Look {
  const pick = <T>(ids: T[]) => ids[Math.floor(Math.random() * ids.length)];
  const heads = HEAD_IDS.filter((id) => id !== you.head && !['long', 'ponytail', 'bangs'].includes(id));
  return { head: pick(heads), outfit: pick(OUTFIT_IDS.filter((id) => id !== you.outfit)) };
}

/** Any look, with another head and another outfit than now. */
export function randomLook(now: Look): Look {
  const other = <T>(ids: T[], id: T) => {
    const rest = ids.filter((x) => x !== id);
    return rest[Math.floor(Math.random() * rest.length)];
  };
  return { head: other(HEAD_IDS, now.head), outfit: other(OUTFIT_IDS, now.outfit) };
}
