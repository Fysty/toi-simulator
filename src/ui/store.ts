// The state of the UI, in one place. Commands (commands.ts) change `ui` and
// call update(), which draws the screen again right away; components only read.
import { slotsFor, isContestEntered, endingShown } from '../core/game.ts';
import { isAvailable } from '../core/activities.ts';
import type { ActivityId, GameState, Lang, Look, Message } from '../core/types.ts';
import { newContestUi, type ContestUi } from './contest/state.ts';
import type { Act } from './pixel/actor.ts';
import { loadAnim, loadGame, loadLang, loadPrefs, wantedPlan, type Prefs } from './prefs.ts';

export type DrawerId = 'rating' | 'roadmap';
/** What the player is busy with; a submit goes straight to the judge. */
export type Job = 'write' | 'test' | 'debug' | 'optimize' | 'hack' | 'submit';
export type Screen = 'start' | 'intro' | 'week' | 'contest' | 'history' | 'ending';

/** An isolated contest or career supplied by a local playtest. */
export interface GamePreview {
  game: GameState;
  restart: () => void;
  /** A weekly preview continues after a contest. A standalone contest replays. */
  weeklyPlan?: ActivityId[];
}

export interface UiState {
  preview?: GamePreview;
  /** The game on screen; null on the start screen. */
  game: GameState | null;
  /** The opening of a new game (screens/intro): the line on screen and since when, and what the 學長 looks like. */
  intro: { step: number; at: number; guide: Look } | null;
  lang: Lang;
  anim: boolean;
  prefs: Prefs;
  /** What is typed as the seed on the start screen. */
  seed: string;
  help: boolean;
  about: boolean;
  history: boolean;
  drawer: DrawerId | null;
  /** Event cards still to be shown, one at a time. */
  cards: Message[];
  /** The slot being planned. */
  slot: number;
  /** Show the timetable on a phone, where it is hidden at first. */
  timetable: boolean;
  contest: ContestUi;
  /**
   * Work on a program or a submission on its way, like `playing`: `next` and its contest UI are already
   * decided and saved, but the screen stays as it was, so nothing gives the result away.
   */
  judging: { next: GameState; contest: ContestUi; problem?: number; job: Job; phase: 'write' | 'judge'; since: number; done: () => void; timer: ReturnType<typeof setTimeout> } | null;
  /** Just after an action of a contest: the hall stays in view while the character reacts. */
  reacting: ReturnType<typeof setTimeout> | null;
  /** What the character is doing right now, on the start screen or in a contest. */
  act: Act | null;
  /** The week animation: `next` is already saved, but `game` stays on screen until it is over. */
  playing: { next: GameState; cards: Message[]; /** ms per slot */ step: number; timer: ReturnType<typeof setTimeout> } | null;
  /** The numbers of a week that just ended have not been on screen yet: they move to where they are. */
  news: boolean;
  /** 公假 was just asked for: the 好感 it cost moves to where it is. */
  asked: boolean;
  /** The slot that was just filled; n makes each time different. */
  picked: { slot: number; n: number } | null;
  /** Slots of this week that a granted 公假 just added. */
  gained: number[];
  /** What the last submission brought, while animations are on. */
  gain: { problem: number; solved: number[]; points: number } | null;
  /** On the way into the contest hall (Queue.tsx). */
  entering: ReturnType<typeof setTimeout> | null;
  /** The last action went into the last 15 minutes. */
  bell: boolean;
  /** There is a certificate that has not been on the wall yet. */
  award: boolean;
  /** The game of the week before, when the character was somewhere else: its picture slides away. */
  leaving: GameState | null;
  /** Activities that opened just now, until they are picked or another week goes by. */
  unlocked: ActivityId[];
  /** This render shows something new, so entrance animations play. */
  fresh: boolean;
  /** Counts the fresh renders. The screen is keyed by it: animations start on new elements only. */
  epoch: number;
  /** Messages of the latest week from this one on are new since the last render. */
  newFrom: number;
}

const initial = (preview?: GamePreview): UiState => ({
  preview,
  game: preview?.game ?? loadGame(),
  intro: null,
  lang: loadLang(),
  anim: loadAnim(),
  prefs: loadPrefs(),
  seed: '',
  help: false,
  about: false,
  history: false,
  drawer: null,
  cards: [],
  slot: 0,
  timetable: false,
  contest: newContestUi(),
  act: null,
  judging: null,
  reacting: null,
  news: false,
  asked: false,
  picked: null,
  gained: [],
  gain: null,
  entering: null,
  bell: false,
  award: false,
  leaving: null,
  unlocked: [],
  playing: null,
  fresh: true,
  epoch: 0,
  newFrom: 0,
});

export let ui!: UiState; // set by resetUi()

/** Nothing changes by itself any more. */
export function stopTimers() {
  if (!ui) return; // the first resetUi()
  if (ui.playing) clearTimeout(ui.playing.timer);
  if (ui.judging) clearTimeout(ui.judging.timer);
  if (ui.reacting) clearTimeout(ui.reacting);
  if (ui.entering) clearTimeout(ui.entering);
}

/** Start over from what localStorage holds, like a page load. */
export function resetUi(preview?: GamePreview) {
  stopTimers();
  ui = initial(preview);
  const plan = preview?.weeklyPlan;
  if (plan) ui.prefs.plans = { [plan.length]: [...plan] };
  markJournalRead();
}

// ---------- derived ----------
/** The screen `ui` calls for. A contest not entered yet still shows the week screen. */
export function currentScreen(): Screen {
  const { game } = ui;
  if (!game) return 'start';
  if (ui.intro) return 'intro';
  if (isContestEntered(game.pendingContest)) return 'contest';
  if (ui.history) return 'history';
  return endingShown(game) ? 'ending' : 'week';
}

/**
 * This week's plan: the remembered one. An activity that is not open this week
 * shows (and plays) as rest, but stays remembered for later weeks and runs.
 */
export const currentPlan = (game: GameState): ActivityId[] =>
  wantedPlan(ui.prefs, slotsFor(game)).map((id) => (isAvailable(game.player, id) ? id : 'rest'));

export const currentSlot = (game: GameState) => Math.min(ui.slot, slotsFor(game) - 1);

// ---------- the journal ----------
// How much of it was already on screen, so only new messages are written in.
const journalMark = () => {
  const last = ui.game?.log.at(-1);
  return { week: last?.week, n: last?.messages.length ?? 0 };
};
let read: { week: number | undefined; n: number } = { week: undefined, n: 0 };
export const markJournalRead = () => (read = journalMark());

// ---------- drawing ----------
let paint = () => {};
/** Set what update() draws (see mount.tsx). */
export const onUpdate = (draw: () => void) => (paint = draw);

/**
 * Draw the screen again. fresh: something new is on it, so it is built anew and
 * the entrance animations play. top: scroll back to the top as well.
 */
export function update({ fresh = false, top = false } = {}) {
  ui.fresh = fresh;
  if (fresh) {
    ui.epoch++;
    ui.picked = null;
    ui.gained = [];
  }
  if (currentScreen() === 'week') {
    ui.newFrom = journalMark().week === read.week ? read.n : 0;
    markJournalRead();
  }
  // Keyboard focus stays on its button, also when the screen is built anew. After
  // a mouse click there is none, so that Enter goes back to being the shortcut.
  const el = document.activeElement;
  const action = el instanceof HTMLElement ? el.dataset.action : undefined;
  const byKeyboard = !!action && el!.matches(':focus-visible');
  if (action && !byKeyboard) (el as HTMLElement).blur();
  paint();
  if (!ui.cards.length && currentScreen() === 'week') Object.assign(ui, { news: false, award: false, leaving: null }); // a card covers what is new: it waits
  if (byKeyboard && !el!.isConnected) document.querySelector<HTMLElement>(`[data-action="${action}"]`)?.focus();
  ui.asked = false;
  if (top) window.scrollTo({ top: 0 });
}
