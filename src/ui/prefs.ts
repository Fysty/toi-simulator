// Everything kept in localStorage: the save, and the UI preferences that are
// apart from it so they survive new games.
import { ACTIVITIES } from '../core/activities.ts';
import { loadSave } from '../core/save.ts';
import type { ActivityId, BackgroundId, GameState, Lang, Look, TopicId } from '../core/types.ts';
import { messageOf } from '../core/util.ts';
import { BACKGROUNDS } from '../data/backgrounds.ts';
import { TOPIC_IDS, TOPICS } from '../data/topics.ts';
import { DEFAULT_LOOK, readLook } from './pixel/look.ts';

const SAVE_KEY = 'toi-sim-save';
// An unreadable save is copied here before a new game can overwrite it.
const SAVE_BACKUP_KEY = 'toi-sim-save-backup';
const LANG_KEY = 'toi-sim-lang';
const PLAN_KEY = 'toi-sim-plan-v1';
const ANIM_KEY = 'toi-sim-anim'; // 'on' | 'off'; unset follows the system's reduced-motion setting

const DEFAULT_PLAN: ActivityId[] = ['judge', 'judge', 'virtual', 'rest', 'book', 'rest'];
// 實作 used to be a topic (and the default); a remembered 'impl' now falls back to this.
const DEFAULT_FOCUS: TopicId = TOPIC_IDS[0];
export const NAME_LENGTH = 16;

// ---------- the save ----------
// A save from an older version is migrated (core/save.ts). One that can't be
// read (corrupt, from a newer version, or a migration failed) starts a new
// game, and is kept under SAVE_BACKUP_KEY.
export function loadGame(): GameState | null {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw === null) return null;
  let why: unknown = null;
  const loaded = loadSave(raw, (err) => (why = err));
  if (!loaded) {
    let kept: string;
    try {
      localStorage.setItem(SAVE_BACKUP_KEY, raw);
      kept = `a copy was kept in localStorage "${SAVE_BACKUP_KEY}"`;
    } catch (err) {
      kept = `the backup could not be kept (${messageOf(err)})`;
    }
    console.warn(`toi-sim: could not load the save (${messageOf(why)}); ${kept}`);
  }
  return loaded;
}
export const saveGame = (game: GameState) => localStorage.setItem(SAVE_KEY, JSON.stringify(game));
export const deleteSave = () => localStorage.removeItem(SAVE_KEY);

// ---------- language and animation ----------
export const loadLang = (): Lang => (localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'zh');
export const saveLang = (lang: Lang) => localStorage.setItem(LANG_KEY, lang);

export function loadAnim(): boolean {
  const v = localStorage.getItem(ANIM_KEY);
  if (v === 'on' || v === 'off') return v === 'on';
  return !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
export const saveAnim = (on: boolean) => localStorage.setItem(ANIM_KEY, on ? 'on' : 'off');

// ---------- what the player picked last time ----------
export interface Prefs {
  /** Weekly plans by slot count; null = never picked. */
  plans: Record<string, (ActivityId | null)[]>;
  focus: TopicId;
  /** The last name, background and look on the start screen. */
  name: string | null;
  bg: BackgroundId | null;
  look: Look;
}

const isActivity = (id: unknown): id is ActivityId => typeof id === 'string' && Object.hasOwn(ACTIVITIES, id);

/** Read the preferences; anything malformed falls back to its default. */
export function loadPrefs(): Prefs {
  let raw: Record<string, unknown> | null = null;
  try {
    raw = JSON.parse(localStorage.getItem(PLAN_KEY) ?? 'null') as Record<string, unknown> | null;
  } catch {
    /* corrupt: the defaults */
  }
  const plans: Prefs['plans'] = {};
  if (raw?.plans && typeof raw.plans === 'object') {
    for (const [n, ids] of Object.entries(raw.plans)) {
      if (/^\d+$/.test(n) && Array.isArray(ids)) plans[n] = ids.map((id) => (isActivity(id) ? id : null));
    }
  }
  return {
    plans,
    focus: TOPICS.find((t) => t.id === raw?.focus)?.id ?? DEFAULT_FOCUS,
    name: typeof raw?.name === 'string' ? raw.name.slice(0, NAME_LENGTH) : null,
    bg: BACKGROUNDS.find((b) => b.id === raw?.bg)?.id ?? null,
    look: readLook(raw?.look) ?? DEFAULT_LOOK,
  };
}
export function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(PLAN_KEY, JSON.stringify(prefs));
  } catch {
    /* storage full or blocked: the preference just isn't remembered */
  }
}

/** The remembered n-slot plan; gaps (unknown ids, shorter lists) use DEFAULT_PLAN. */
export function wantedPlan(prefs: Prefs, n: number): ActivityId[] {
  const mine = prefs.plans[n] ?? [];
  return Array.from({ length: n }, (_, i) => mine[i] ?? DEFAULT_PLAN[i] ?? 'rest');
}
