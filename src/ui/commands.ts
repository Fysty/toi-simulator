// Everything the player can do, as data. A button and its keyboard shortcut
// send the same command through dispatch().
import {
  advanceWeek, enterPendingContest, leaveChance, newGame, requestLeave, seeEnding, slotsFor,
} from '../core/game.ts';
import { ACTIVITIES, isAvailable } from '../core/activities.ts';
import { FINAL_WINDOW } from '../core/contestSession.ts';
import { exportJson, exportText, localizer } from '../core/history.ts';
import type { ActivityId, BackgroundId, GameState, HeadId, LiveSession, Look, Message, OutfitId, TopicId } from '../core/types.ts';
import { calendarEvents, placeOf, shownWeek, slotTimes } from './calendarModel.ts';
import { isCard } from './cards.ts';
import { clockNow } from './clock.ts';
import { reactionTo, verdictIn } from './contest/reaction.ts';
import { canRun, runContestCommand, shownSession, type ContestCommand } from './contest/state.ts';
import type { ClipId } from './pixel/clips.ts';
import { INTRO } from './screens/intro/lines.ts';
import { randomGuide, randomLook } from './pixel/look.ts';
import { deleteSave, saveAnim, saveGame, saveLang, savePrefs, wantedPlan } from './prefs.ts';
import { bestTitle, titleIndex, TITLES } from './rating.ts';
import { currentPlan, currentScreen, currentSlot, markJournalRead, ui, update, type DrawerId, type Job } from './store.ts';

export type Command =
  | ContestCommand
  | { type: 'lang' | 'anim' | 'help' }
  | { type: 'about'; open: boolean }
  | { type: 'start' | 'reset' }
  /** The opening: the next line, or straight into the game. */
  | { type: 'introNext' | 'introSkip' }
  | { type: 'background'; id: BackgroundId }
  | { type: 'head'; id: HeadId }
  | { type: 'outfit'; id: OutfitId }
  | { type: 'randomLook' }
  | { type: 'history' | 'historyBack' }
  | { type: 'download'; format: 'text' | 'json' }
  /** 過完這週, 進入比賽, 看結局. */
  | { type: 'next' | 'enter' | 'ending' }
  /** 請公假: ask for this week off school, for more slots. */
  | { type: 'leave' }
  | { type: 'slot'; slot: number }
  | { type: 'pick'; activity: ActivityId }
  | { type: 'study'; slot: number; id: string }
  | { type: 'focus'; topic: TopicId }
  | { type: 'timetable' }
  | { type: 'drawer'; drawer: DrawerId }
  /** Close the drawer / put the event card away. */
  | { type: 'close' | 'card' };

/** A command as a string, for the page (data-action) and the UI test. */
export const commandId = ({ type, ...args }: Command) => [type, ...(Object.values(args) as (string | number | boolean | undefined)[])].filter((x) => x !== undefined).join(':');

const WEEK_ANIM_MS = 1000;
// Contest commands after which the screen shows something new.
const NEWS = new Set<ContestCommand['act']>(['write', 'attempt', 'verify', 'optimize', 'hack', 'finish', 'results', 'nextDay', 'auto', 'end']);

// These take contest time too, but nobody waits for a verdict.
const QUICK = new Set<ContestCommand['act']>(['read', 'rest', 'think']);

const L = (zh: string, en: string) => localizer(ui.lang).L(zh, en);

export function dispatch(c: Command) {
  if (skipAnimation()) return; // the input was only for that
  switch (c.type) {
    case 'lang':
      ui.lang = ui.lang === 'zh' ? 'en' : 'zh';
      if (!ui.preview) saveLang(ui.lang);
      return update();
    case 'anim':
      ui.anim = !ui.anim;
      if (!ui.preview) saveAnim(ui.anim);
      return update();
    case 'help':
      ui.help = !ui.help;
      return update();
    case 'about':
      ui.about = c.open;
      return update();
  }
  const { game } = ui;
  const screen = currentScreen();
  if (!game) {
    if (c.type === 'start') startGame();
    if (c.type === 'background') {
      ui.prefs.bg = c.id;
      update();
    }
    if (c.type === 'head') setLook({ ...ui.prefs.look, head: c.id });
    if (c.type === 'outfit') setLook({ ...ui.prefs.look, outfit: c.id });
    if (c.type === 'randomLook') setLook(randomLook(ui.prefs.look));
    return;
  }
  if (screen === 'intro') {
    if (c.type === 'introNext') nextLine();
    if (c.type === 'introSkip') endIntro();
    return;
  }
  if (screen === 'contest') return c.type === 'contest' ? playContest(game, c) : undefined;
  switch (c.type) {
    case 'history':
    case 'historyBack':
      ui.history = c.type === 'history' && !ui.history;
      ui.drawer = null;
      return update({ fresh: true, top: true });
    case 'download':
      if (c.format === 'text') return download(`toi-sim-${game.seed}-${ui.lang}.txt`, exportText(game, ui.lang), 'text/plain;charset=utf-8');
      return download(`toi-sim-${game.seed}.json`, exportJson(game), 'application/json');
    case 'reset':
      if (ui.preview) return ui.preview.restart();
      if (!game.ending && !confirm(L('確定要放棄目前的進度嗎？', 'Abandon the current run?'))) return;
      deleteSave();
      ui.game = null;
      ui.history = false;
      return update({ fresh: true });
  }
  if (screen !== 'week') return;
  switch (c.type) {
    case 'enter':
      if (!game.pendingContest) return;
      enterPendingContest(game);
      queueUp();
      return leaveWeek(game);
    case 'ending':
      if (!game.ending) return;
      seeEnding(game);
      return leaveWeek(game);
    case 'next':
      return playWeek(game);
    case 'leave':
      if (leaveChance(game) === null) return;
      return askForLeave(game);
    case 'slot':
      ui.slot = c.slot;
      return update();
    case 'study':
      if (currentPlan(game)[c.slot] !== 'upsolve' || game.ending || game.pendingContest) return;
      if (c.id) {
        if (!game.player.notebook?.some(q => q.id === c.id) || Object.values(game.upsolves ?? {}).includes(c.id)) return;
        (game.upsolves ??= {})[c.slot] = c.id;
      } else delete game.upsolves?.[c.slot];
      if (!ui.preview) saveGame(game);
      return update();
    case 'pick':
      setSlot(game, c.activity);
      ui.unlocked = ui.unlocked.filter((id) => id !== c.activity);
      showPicked(game);
      ui.slot = Math.min(currentSlot(game) + 1, slotsFor(game) - 1); // on to the next slot
      return update();
    case 'focus':
      ui.prefs.focus = c.topic;
      if (!ui.preview) savePrefs(ui.prefs);
      return update();
    case 'timetable':
      ui.timetable = !ui.timetable;
      return update();
    case 'drawer':
      ui.drawer = ui.drawer === c.drawer ? null : c.drawer;
      return update();
    case 'close':
      ui.drawer = null;
      return update();
    case 'card':
      ui.cards.shift();
      return update({ fresh: true });
  }
}

/** Whether a command would do something: a contest action can be out of reach. */
export function isEnabled(c: Command) {
  if (c.type === 'leave') return !!ui.game && leaveChance(ui.game) !== null;
  return c.type !== 'contest' || canRun(ui.contest, ui.game?.pendingContest ?? null, c);
}

// ---------- start ----------
/** Remember the name as it is typed, so picking a background and later games keep it. */
export function setName(name: string) {
  ui.prefs.name = name;
  savePrefs(ui.prefs);
}

function setLook(look: Look) {
  ui.prefs.look = look;
  ui.act = { clip: 'dressed', at: clockNow() };
  savePrefs(ui.prefs);
  update();
}

function startGame() {
  const { prefs } = ui;
  prefs.name = prefs.name?.trim() || L('小明', 'Ming');
  prefs.bg ??= 'ordinary';
  savePrefs(prefs);
  const seed = ui.seed.trim();
  ui.game = newGame({ name: prefs.name, backgroundId: prefs.bg, look: prefs.look, seed: seed ? Number(seed) : undefined });
  saveGame(ui.game);
  Object.assign(ui, { seed: '', slot: 0, drawer: null, cards: [], history: false, unlocked: [] });
  ui.intro = { step: 0, at: clockNow(), guide: randomGuide(prefs.look) };
  markJournalRead();
  update({ fresh: true, top: true });
}

// ---------- the opening ----------
function nextLine() {
  if (!ui.intro) return;
  if (ui.intro.step + 1 >= INTRO.length) return endIntro();
  ui.intro = { ...ui.intro, step: ui.intro.step + 1, at: clockNow() };
  update();
}
function endIntro() {
  ui.intro = null;
  update({ fresh: true, top: true });
}

// ---------- the week ----------
/** Plan an activity for the current slot, and remember it. */
export function setSlot(game: GameState, id: ActivityId) {
  if (!isAvailable(game.player, id)) return;
  const n = slotsFor(game);
  const want = wantedPlan(ui.prefs, n);
  const slot = currentSlot(game);
  if (id !== 'upsolve' && game.upsolves?.[slot]) {
    delete game.upsolves[slot];
    if (!ui.preview) saveGame(game);
  }
  want[slot] = id;
  ui.prefs.plans[n] = want;
  if (!ui.preview) savePrefs(ui.prefs);
}

const ENTER_MS = 3600; // see Queue.module.css
/** Into the hall; drawn by the caller's update(). */
function queueUp() {
  if (!ui.anim) return;
  ui.entering = setTimeout(goIn, ENTER_MS);
}
function goIn() {
  if (ui.entering) clearTimeout(ui.entering);
  ui.entering = null;
  update();
}

/** The activity hops into its slot, and the character holds it up. */
export function showPicked(game: GameState) {
  if (!ui.anim) return;
  const slot = currentSlot(game);
  ui.picked = { slot, n: (ui.picked?.n ?? 0) + 1 };
  if (!isBurnedOut(game)) ui.act = { clip: 'show', at: clockNow(), shows: [currentPlan(game)[slot]] };
}
const isBurnedOut = (game: GameState) => (game.player.flags.burnout ?? 0) > 0;

/** Off to the contest or the ending. */
function leaveWeek(game: GameState) {
  ui.drawer = null;
  if (!ui.preview) saveGame(game);
  update({ fresh: true, top: true });
}

const cardsIn = (messages: Message[]) => messages.filter((m) => isCard(m.art));

/** A card for a rating title never held before. */
function titleCard(before: GameState, after: GameState): Message[] {
  const old = before.player.ratingHistory ?? [];
  const now = (after.player.ratingHistory ?? []).slice(old.length);
  if (!old.length || !now.length) return [];
  const peak = Math.max(...now.map((x) => x.rating));
  const { name } = TITLES[titleIndex(peak)];
  if (titleIndex(peak) <= bestTitle(old)) return [];
  return [{ art: 'rank_up', tone: 'good', zh: `Rating ${peak}，你現在是 ${name} 了！`, en: `Rating ${peak}: you are now ${name}!` }];
}

function playWeek(game: GameState) {
  if (game.pendingContest || game.ending) return;
  // Played on a copy, so the old week stays up while its slots get ticked off one by one.
  const next = structuredClone(game);
  advanceWeek(next, { plan: currentPlan(game), focus: ui.prefs.focus }, { interactiveContests: true });
  if (!ui.preview) saveGame(next);
  const cards = [...cardsIn(next.log.at(-1)?.messages ?? []), ...titleCard(game, next)];
  ui.drawer = null;
  const plan = currentPlan(game);
  const step = Math.floor((WEEK_ANIM_MS - 120) / plan.length);
  if (ui.anim && !isBurnedOut(game)) ui.act = { clip: 'show', at: clockNow(), shows: plan, step };
  ui.playing = { next, cards, step, timer: setTimeout(finishWeek, ui.anim ? WEEK_ANIM_MS : 0) };
  if (ui.anim) update();
  else finishWeek();
}

/** 請公假: granted, this week has extra slots, which pop in. */
function askForLeave(game: GameState) {
  const events = calendarEvents(game).filter((e) => e.week === game.week);
  const before = slotTimes(game, events);
  const { granted } = requestLeave(game);
  if (granted && game.upsolves) {
    const plan = currentPlan(game);
    for (const key of Object.keys(game.upsolves)) if (plan[+key] !== 'upsolve') delete game.upsolves[+key];
  }
  if (!ui.preview) saveGame(game);
  ui.gained = slotTimes(game, events).flatMap((t, i) => (before.some((b) => b.day === t.day && b.from === t.from) ? [] : [i]));
  ui.asked = ui.anim;
  ui.act = { clip: granted ? 'fist' : 'wa', at: clockNow() };
  update();
}

/** The activities there are now and were not before. */
const opened = (before: GameState, after: GameState) =>
  (Object.keys(ACTIVITIES) as ActivityId[]).filter((id) => isAvailable(after.player, id) && !isAvailable(before.player, id));

/** Show the week that was just played. */
export function finishWeek() {
  if (!ui.playing) return;
  const { next, cards, timer } = ui.playing;
  clearTimeout(timer);
  const old = ui.game!;
  const place = (g: GameState) => placeOf(g, shownWeek(g), calendarEvents(g));
  ui.leaving = ui.anim && place(old) !== place(next) ? old : null;
  ui.unlocked = opened(old, next);
  Object.assign(ui, { playing: null, game: next, cards, slot: 0, act: null, news: ui.anim });
  // An ordinary week keeps the scroll position, so on a phone the button stays
  // under the thumb. A contest or the ending puts its button at the top.
  update({ fresh: true, top: !!(next.pendingContest || next.ending) });
}

/** End an animation the player is waiting for. Returns whether there was one. */
export function skipAnimation(): boolean {
  if (ui.playing) finishWeek();
  else if (ui.judging) ui.judging.done();
  else if (ui.entering) goIn();
  else return false;
  return true;
}

// ---------- contests ----------
const WRITE_MS = 1200;
const THINK_MS = 1500; // nothing submitted in the end: a program written, a failing case, no idea
const REACT_MS = 2000;
/** Any time in between, whatever the result: waiting longer must not mean anything. */
const judgeMs = () => 2000 + Math.random() * 1200;
/** Work on a program; it may end in a submission. */
const WORKS = new Set<ContestCommand['act']>(['write', 'attempt', 'verify', 'optimize', 'hack']);

function playContest(game: GameState, c: ContestCommand) {
  if (!isEnabled(c)) return;
  if (ui.preview && !ui.preview.weeklyPlan && c.act === 'finish') return ui.preview.restart();
  if (c.act === 'end' && !confirm(L('確定要提早結束嗎？', 'End early?'))) return;
  if (ui.reacting) clearTimeout(ui.reacting);
  ui.reacting = null;
  ui.act = null;
  ui.gain = null;
  ui.bell = false;
  const s = game.pendingContest && shownSession(ui.contest, game.pendingContest);
  if (s && (WORKS.has(c.act) || QUICK.has(c.act))) return playAction(game, s, c);
  const week = game.pendingContest?.week;
  const messages = () => game.log.find((w) => w.week === week)?.messages ?? [];
  const seen = messages().length;
  const awards = game.player.awards.length;
  runContestCommand(ui.contest, game, c);
  if (!ui.preview && !['plan', 'aim', 'cancelPlan', 'test', 'cancelTest'].includes(c.act)) saveGame(game);
  if (c.act === 'nextDay') queueUp();
  ui.award = ui.anim && game.player.awards.length > awards;
  if (!game.pendingContest) ui.cards.push(...cardsIn(messages().slice(seen))); // the contest is over
  update({ fresh: NEWS.has(c.act) });
  // On a phone the page scrolls: opening a problem shows its top, going back shows its card again.
  if (c.act === 'open' || c.act === 'overview') showCurrent('page', 'row');
}

/** Something that takes contest time: the character does it, and reacts. */
function playAction(game: GameState, s: LiveSession, c: ContestCommand) {
  const problem = 'problem' in c ? c.problem : undefined;
  const st = problem !== undefined ? s.run.progress[problem] : undefined;
  // A draft without a failing case is only sent.
  const job: Job = c.act === 'hack' || c.act === 'optimize' ? c.act : c.act === 'verify' ? 'test'
    : st?.status === 'wa' || st?.draft?.evidence ? 'debug' : st?.draft ? 'submit' : 'write';
  const known = s.run.events.length;
  const early = s.run.duration - s.run.t > FINAL_WINDOW;
  const wait = ui.anim && WORKS.has(c.act);
  // Like a week, this is played on a copy, and shown when it is judged.
  const next = wait ? structuredClone(game) : game;
  const contest = wait ? structuredClone(ui.contest) : ui.contest;
  runContestCommand(contest, next, c);
  if (!ui.preview) saveGame(next);
  if (c.act === 'write') ui.contest.thinking = null;
  ui.contest.testing = null; // the choice is made, whatever comes of it
  const { run } = shownSession(contest, next.pendingContest!)!;
  const events = run.events.slice(known);
  const done = () => {
    if (ui.judging) clearTimeout(ui.judging.timer);
    const clip = reactionTo(run, events);
    const e = verdictIn(events);
    if (ui.anim && e?.points) ui.gain = { problem: e.problem!, solved: e.solved ?? [], points: e.points };
    ui.bell = ui.anim && early && run.duration - run.t <= FINAL_WINDOW;
    Object.assign(ui, { judging: null, game: next, contest, act: clip && { clip, at: clockNow() } });
    if (WORKS.has(c.act)) {
      ui.reacting = setTimeout(() => {
        ui.reacting = null;
        update();
      }, REACT_MS);
    }
    update({ fresh: NEWS.has(c.act) });
  };
  if (!wait) return done();
  const phase = (name: 'write' | 'judge', clip: ClipId, ms: number, then: () => void) => {
    const since = clockNow();
    ui.act = { clip, at: since };
    ui.judging = { next, contest, problem, job, phase: name, since, done, timer: setTimeout(then, ms) };
    update();
  };
  const judged = verdictIn(events);
  const judge = () => phase('judge', 'nervous', judgeMs(), done);
  if (job === 'submit') return judge();
  phase('write', 'type', judged ? WRITE_MS : THINK_MS, judged ? judge : done);
}

/** Scroll to the picked problem, wherever it is marked with data-current. */
export function showCurrent(...places: ('page' | 'row' | 'nav')[]) {
  for (const el of document.querySelectorAll(places.map((p) => `[data-current="${p}"]`).join())) el.scrollIntoView?.({ block: 'nearest' });
}

// ---------- downloads ----------
function download(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
