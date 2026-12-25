// Keyboard shortcuts: each key is turned into the command its button sends, so
// a shortcut does exactly what the click does.
import { ACTIVITIES, isAvailable } from '../core/activities.ts';
import { THINK_BUDGETS } from '../core/contestSession.ts';
import { slotsFor } from '../core/game.ts';
import type { ActivityId, GameState } from '../core/types.ts';
import { TOPICS } from '../data/topics.ts';
import { dispatch, isEnabled, setSlot, showCurrent, showPicked, skipAnimation, type Command } from './commands.ts';
import { contestKey, isTimeOver } from './contest/state.ts';
import { currentPlan, currentScreen, currentSlot, ui, update } from './store.ts';

/** What a key does: send a command, or something only the keyboard can do. */
type KeyAction = Command | (() => void) | null;

const ARROWS: Record<string, [dx: number, dy: number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** How many activities are in a row of the grid right now. */
function gridColumns() {
  const tops = [...document.querySelectorAll<HTMLElement>('[data-activity]')].map((el) => el.offsetTop);
  return tops.filter((y) => y === tops[0]).length;
}
/**
 * Move the picked slot's activity around the activity grid. Left and right run
 * on through the rows; up and down stay in the column and stop at the edge.
 */
function moveActivity(game: GameState, [dx, dy]: [number, number]) {
  const ids = (Object.keys(ACTIVITIES) as ActivityId[]).filter((id) => isAvailable(game.player, id));
  const at = ids.indexOf(currentPlan(game)[currentSlot(game)]);
  const to = dx ? (at + dx + ids.length) % ids.length : at + dy * gridColumns();
  if (!ids[to]) return;
  setSlot(game, ids[to]);
  showPicked(game);
  update();
}
/** Focus the topic above (-1) or below (+1) in the skill list, wrapping around. */
function moveFocus(d: number) {
  const at = TOPICS.findIndex((t) => t.id === ui.prefs.focus);
  dispatch({ type: 'focus', topic: TOPICS[(at + d + TOPICS.length) % TOPICS.length].id });
}

function contestAction(game: GameState, ev: KeyboardEvent): KeyAction {
  const s = game.pendingContest!;
  if (ev.key === 'Enter') {
    if (isTimeOver(ui.contest, s)) return { type: 'contest', act: 'results' };
    if (s.dayOver) return { type: 'contest', act: 'nextDay' };
    if (s.awaitingRound || s.finished) return { type: 'contest', act: 'finish' };
  }
  const act = contestKey(ui.contest, s, ev.key, ev.shiftKey);
  if (act !== 'moved') return act;
  return () => {
    update();
    showCurrent('row', 'nav');
  };
}

function weekAction(game: GameState, ev: KeyboardEvent, inSelect: boolean): KeyAction {
  const { key } = ev;
  const letter = key.toLowerCase();
  if (ui.cards.length) return key === 'Enter' || key === 'Escape' ? { type: 'card' } : null;
  if (key === 'Escape') return ui.drawer ? { type: 'close' } : null;
  if (!inSelect && letter === 'g') return { type: 'drawer', drawer: 'rating' };
  if (!inSelect && letter === 'r') return { type: 'drawer', drawer: 'roadmap' };
  if (!inSelect && letter === 'h') return { type: 'history' };
  if (ui.drawer) return null;
  if (key === 'Enter') return { type: game.pendingContest ? 'enter' : game.ending ? 'ending' : 'next' };
  if (game.pendingContest || game.ending) return null;
  if (!inSelect && letter === 'p') return { type: 'leave' };
  if (/^[1-9]$/.test(key) && Number(key) <= slotsFor(game)) return { type: 'slot', slot: Number(key) - 1 };
  const arrow = ARROWS[key];
  if (inSelect || !arrow) return null;
  if (ev.shiftKey) return arrow[1] ? () => moveFocus(arrow[1]) : null;
  return () => moveActivity(game, arrow);
}

/** What a key means on the current screen. */
function keyAction(ev: KeyboardEvent, inSelect: boolean): KeyAction {
  const { key } = ev;
  if (key === '?' || (key === 'Escape' && ui.help)) return { type: 'help' };
  const letter = key.toLowerCase();
  if (!inSelect && letter === 'l') return { type: 'lang' };
  switch (currentScreen()) {
    case 'start':
      return key === 'Enter' ? { type: 'start' } : null;
    case 'intro':
      return key === 'Enter' || key === ' ' || key === 'ArrowRight' ? { type: 'introNext' } : key === 'Escape' ? { type: 'introSkip' } : null;
    case 'contest':
      return contestAction(ui.game!, ev);
    case 'history':
      return key === 'Escape' || letter === 'h' ? { type: 'historyBack' } : null;
    case 'ending':
      return key === 'Enter' ? { type: 'reset' } : letter === 'h' ? { type: 'history' } : null;
    case 'week':
      return weekAction(ui.game!, ev, inSelect);
  }
}

export function onKeyDown(ev: KeyboardEvent) {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing) return;
  const { key, target } = ev;
  if (ui.contest.thinking) {
    const { problem } = ui.contest.thinking;
    const budget = THINK_BUDGETS[Number(key) - 1];
    if (ev.repeat) {
      if (key === 'Enter') ev.preventDefault();
      return;
    }
    if (key === 'Escape' || key.toLowerCase() === 'w' || key.toLowerCase() === 's' || budget) {
      ev.preventDefault();
      if (budget) dispatch({ type: 'contest', act: 'think', problem, budget });
      else if (key.toLowerCase() === 's') dispatch({ type: 'contest', act: 'aim', problem, simplify: !ui.contest.thinking.simplify });
      else if (key === 'Escape') dispatch({ type: 'contest', act: 'cancelPlan' });
      else dispatch({ type: 'contest', act: 'write', problem });
    }
    return;
  }
  if (ui.contest.testing !== null) {
    if (key === 'Escape') {
      ev.preventDefault();
      dispatch({ type: 'contest', act: 'cancelTest' });
    }
    return;
  }
  if (ui.about) { // nothing behind it reacts
    if (key === 'Escape') {
      ev.preventDefault();
      dispatch({ type: 'about', open: false });
    }
    return;
  }
  if (ui.playing || ui.judging || ui.entering) {
    ev.preventDefault();
    if (!ev.repeat) skipAnimation();
    return;
  }
  if (ev.repeat && !key.startsWith('Arrow')) {
    if (key === 'Enter') ev.preventDefault(); // one week / one action per press, also on a focused button
    return;
  }
  const el = target instanceof HTMLElement ? target : null;
  const tag = el?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || el?.isContentEditable) return;
  if (tag === 'BUTTON' && (key === 'Enter' || key === ' ')) return; // the browser clicks it already
  const act = keyAction(ev, tag === 'SELECT');
  if (!act) return;
  ev.preventDefault();
  if (typeof act === 'function') act();
  else if (isEnabled(act)) dispatch(act);
}
