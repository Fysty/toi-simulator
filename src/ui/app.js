// UI state, input and dispatch. All game rules live in src/core; the screens are
// strings built by src/ui/views/ and contestView.js; this file turns clicks and
// keys into actions and re-renders.
import {
  newGame, advanceWeek, slotsFor, loadSave, isContestEntered, enterPendingContest, endingShown, seeEnding,
} from '../core/game.ts';
import { exportText, exportJson } from '../core/history.ts';
import { ACTIVITIES, isAvailable } from '../core/activities.ts';
import { TOPICS } from '../data/topics.ts';
import { BACKGROUNDS } from '../data/backgrounds.ts';
import { renderContestView, handleContestClick, contestKey, isTimeOver } from './contestView.js';
import { renderMain } from './views/main.js';
import { renderDrawer, renderCard, isDrawer, isCard } from './views/drawers.js';
import { renderStart, renderEnding } from './views/start.js';
import { renderHistory } from './views/history.js';
import { shownStats } from './stats.js';
import { bestTitle, titleIndex, TITLES } from './rating.js';

const SAVE_KEY = 'toi-sim-save';
// An unreadable save is copied here before a new game can overwrite it.
const SAVE_BACKUP_KEY = 'toi-sim-save-backup';
const LANG_KEY = 'toi-sim-lang';
// Remembered weekly plans (per slot count), study focus, and the last name and
// background picked on the start screen: UI preferences,
// kept apart from the save so it survives new games and reloads.
const PLAN_KEY = 'toi-sim-plan-v1';
const DEFAULT_PLAN = ['judge', 'judge', 'virtual', 'rest', 'book', 'rest'];
const DEFAULT_FOCUS = 'impl';
const ANIM_KEY = 'toi-sim-anim'; // 'on' | 'off'; unset follows the system's reduced-motion setting
const WEEK_ANIM_MS = 1000;

const app = document.getElementById('app');
let lang = localStorage.getItem(LANG_KEY) ?? 'zh';
let state = loadGame();
let prefs = loadPrefs();
let plan = []; // this week's plan as shown (unavailable picks fall back to rest)
let focus = prefs.focus;
let selectedBg = prefs.bg ?? 'ordinary';
let showHelp = false;
let anim = loadAnim();
let fresh = true; // this render shows something new, so entrance animations may play
let playing = null; // timer of the week animation; the state is already advanced and saved
// Screen state that is not worth saving.
// timetable: shown on a phone, where it is hidden at first (wide screens always show it).
const ui = { slot: 0, timetable: false, drawer: null, cards: [], history: false };
// The journal messages already shown, so only new ones play the writing animation.
const journalMark = () => ({ week: state?.log.at(-1)?.week, n: state?.log.at(-1)?.messages.length ?? 0 });
let read = journalMark();

const tr = (o) => (o == null ? '' : typeof o === 'string' ? o : (o[lang] ?? o.zh));
const L = (zh, en) => (lang === 'zh' ? zh : en);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// A save from an older version is migrated (src/core/save.js); one that
// can't be read (corrupt, from a newer version, or a migration failed) starts
// a new game; the unreadable save is kept under SAVE_BACKUP_KEY.
function loadGame() {
  const raw = localStorage.getItem(SAVE_KEY);
  let why = null;
  const loaded = loadSave(raw, (err) => (why = err));
  if (raw != null && !loaded) {
    let kept;
    try {
      localStorage.setItem(SAVE_BACKUP_KEY, raw);
      kept = `a copy was kept in localStorage "${SAVE_BACKUP_KEY}"`;
    } catch (err) {
      kept = `the backup could not be kept (${err?.message ?? err})`;
    }
    console.warn(`toi-sim: could not load the save (${why?.message ?? why}); ${kept}`);
  }
  return loaded;
}
function loadAnim() {
  const v = localStorage.getItem(ANIM_KEY);
  if (v === 'on' || v === 'off') return v === 'on';
  return !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
const saveGame = () => localStorage.setItem(SAVE_KEY, JSON.stringify(state));

// ---------- remembered plan ----------
function loadPrefs() {
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(PLAN_KEY));
  } catch {
    raw = null;
  }
  const plans = {};
  if (raw && typeof raw.plans === 'object' && raw.plans) {
    for (const [n, ids] of Object.entries(raw.plans)) {
      if (/^\d+$/.test(n) && Array.isArray(ids)) plans[n] = ids.map((id) => (typeof id === 'string' && ACTIVITIES[id] ? id : null));
    }
  }
  const okFocus = raw && TOPICS.some((t) => t.id === raw.focus);
  const name = typeof raw?.name === 'string' ? raw.name.slice(0, 16) : null;
  const bg = BACKGROUNDS.some((b) => b.id === raw?.bg) ? raw.bg : null;
  return { plans, focus: okFocus ? raw.focus : DEFAULT_FOCUS, name, bg };
}
function savePrefs() {
  try {
    localStorage.setItem(PLAN_KEY, JSON.stringify({ plans: prefs.plans, focus: prefs.focus, name: prefs.name, bg: prefs.bg }));
  } catch {
    /* storage full or blocked: the preference just isn't remembered */
  }
}
/** The remembered n-slot plan; gaps (unknown ids, shorter lists) use DEFAULT_PLAN. */
function wantedPlan(n) {
  const mine = prefs.plans[n] ?? [];
  return Array.from({ length: n }, (_, i) => mine[i] ?? DEFAULT_PLAN[i] ?? 'rest');
}
function rememberSlot(n, i, id) {
  if (!ACTIVITIES[id]) return;
  const want = wantedPlan(n);
  want[i] = id;
  prefs.plans[n] = want;
  savePrefs();
}

// What every view gets.
const helpers = () => ({ L, tr, esc, kbd, lang, langButton, historyButton, fresh });
// In a contest for real: a contest not entered yet still shows the week screen.
const inContest = () => !!state?.pendingContest && isContestEntered(state.pendingContest);

function screen() {
  if (!state) return renderStart(helpers(), { name: prefs.name, bg: selectedBg });
  if (inContest()) return renderContestView(state, helpers());
  if (ui.history) return renderHistory(state, helpers());
  if (endingShown(state)) return renderEnding(state, helpers());
  // Show the remembered plan; an activity not open this week shows (and plays)
  // as rest, but the remembered choice is kept for later weeks and runs.
  const n = slotsFor(state);
  plan = wantedPlan(n).map((id) => (isAvailable(state.player, id) ? id : 'rest'));
  ui.slot = Math.min(ui.slot, n - 1);
  const h = helpers();
  // What last week changed (saves from before the history have no snapshot).
  const before = state.log.length > 1 ? state.log.at(-2).stats : state.log.length ? state.startStats : null;
  const mark = journalMark();
  const newFrom = mark.week === read.week ? read.n : 0;
  read = mark;
  return renderMain(state, h, { ...ui, newFrom, plan, focus, ...shownStats(state.player, before) }) + renderDrawer(state, h, ui) + (ui.cards.length ? renderCard(ui.cards[0], state, h) : '');
}

// Every render replaces the page, so scroll positions and keyboard focus are
// carried over by hand.
function render() {
  renderHelp();
  const scrolls = [...(app.querySelectorAll?.('[data-scroll]') ?? [])].map((el) => [el.dataset.scroll, el.scrollTop]);
  const active = globalThis.document?.activeElement;
  const focusOn = active?.dataset?.action && active.matches?.(':focus-visible') ? active.dataset.action : null;
  app.innerHTML = `<div class="shell ${anim ? 'anim' : ''} ${anim && fresh ? 'fresh' : ''}">${screen()}</div>`;
  if (!fresh) for (const [name, top] of scrolls) { const el = app.querySelector(`[data-scroll="${name}"]`); if (el) el.scrollTop = top; }
  if (focusOn) app.querySelector(`[data-action="${focusOn}"]`)?.focus();
  fresh = false;
  hoverHint();
}

// Mouse over a subtask: frame it and the ones it includes, and show what a click
// would add, drop and cost. Only touches classes and text, so nothing re-renders under the mouse.
let hovered = null; // data-action of the subtask under the mouse
function hoverHint() {
  const marks = ['pointed', 'included', 'adds', 'drops'];
  for (const el of app.querySelectorAll?.(marks.map((m) => `.sub.${m}`).join()) ?? []) el.classList.remove(...marks);
  for (const el of app.querySelectorAll?.('.plan-next') ?? []) el.textContent = '';
  const chip = hovered && app.querySelector?.(`[data-action="${hovered}"][data-next]`);
  if (!chip) return;
  const i = hovered.split(':')[2];
  const mark = (list, cls) => {
    for (const j of list.split(',').filter(Boolean)) app.querySelector(`[data-action="c:sel:${i}:${j}"]`)?.classList.add(cls);
  };
  chip.classList.add('pointed');
  mark(chip.dataset.covers, 'included');
  mark(chip.dataset.adds, 'adds');
  mark(chip.dataset.drops, 'drops');
  const next = app.querySelector(`.plan-next[data-plan="${i}"]`);
  if (next) next.textContent = ` → ${chip.dataset.next}`;
}
document.addEventListener('pointerover', (ev) => {
  const now = ev.pointerType === 'mouse' ? (ev.target?.closest?.('[data-next]')?.dataset.action ?? null) : null;
  if (now === hovered) return;
  hovered = now;
  hoverHint();
});

const kbd = (k) => `<kbd>${k}</kbd>`;

const historyButton = () => `<button data-action="history">📜 ${L('紀錄', 'History')}${kbd('H')}</button>`;

// Language, animation and shortcut-help toggles, in every header.
function langButton() {
  return `<button data-action="lang">${lang === 'zh' ? 'English' : '中文'}${kbd('L')}</button><button data-action="anim" aria-pressed="${anim}">${L('動畫', 'Animation')}：${anim ? L('開', 'on') : L('關', 'off')}</button><button data-action="help" title="${esc(L('快捷鍵', 'Keyboard shortcuts'))}">${kbd('?')}</button>`;
}

// ---------- shortcut help ----------
// A small corner panel outside #app, so toggling it never re-renders the screen
// (and never wipes what was typed into the start screen's fields).
const helpEl = document.getElementById('help');

function renderHelp() {
  if (!helpEl) return;
  helpEl.hidden = !showHelp;
  if (!showHelp) {
    helpEl.innerHTML = '';
    return;
  }
  const row = (keys, what) => `<tr><td>${keys.map(kbd).join(' ')}</td><td>${what}</td></tr>`;
  helpEl.innerHTML = `<div class="help-card">
    <div class="help-head"><strong>${L('快捷鍵', 'Keyboard shortcuts')}</strong>
      <button data-action="help" title="${esc(L('關閉', 'Close'))}">✕</button></div>
    <table>
      <tr><th colspan="2">${L('全部畫面', 'Everywhere')}</th></tr>
      ${row(['↵'], L('主要按鈕（開始、過完這週、進入比賽、下一天、繼續、看結局）', 'Main button (start, play week, enter the contest, next day, continue, see the ending)'))}
      ${row(['L'], L('切換語言', 'Switch language'))}
      ${row(['?'], L('顯示 / 隱藏這個說明', 'Show / hide this help'))}
      <tr><th colspan="2">${L('每週計畫', 'Weekly plan')}</th></tr>
      ${row(['1', '…', '6'], L('選第 N 個時段', 'Go to slot N'))}
      ${row(['←', '↑', '↓', '→'], L('換這個時段的活動', "Change the slot's activity"))}
      ${row(['⇧↑', '⇧↓'], L('換專注主題', 'Change the focus topic'))}
      ${row(['G'], L('Rating 折線圖', 'Rating graph'))}
      ${row(['H'], L('📜 紀錄：回顧整輪遊戲（結局畫面也可以）', '📜 History: look back over the run (also on the ending screen)'))}
      <tr><th colspan="2">${L('比賽中', 'During a contest')}</th></tr>
      ${row(['A', '…', 'K'], L('選題（用題號）', 'Pick a problem by its label'))}
      ${row(['↑', '↓'], L('上一題 / 下一題', 'Previous / next problem'))}
      ${row(['↵'], L('進入單題頁', 'Open its page'))}
      ${row(['Backspace'], L('回總覽', 'Back to the overview'))}
      ${row(['V'], L('切換總覽和單題頁', 'Switch between overview and problem page'))}
      ${row(['1', '…', '9'], L('勾選 / 取消第 N 個子題', 'Tick / untick subtask N'))}
      ${row(['W'], L('讀題；寫選好的子題（或除錯、壓常）', 'Read it; write the ticked subtasks (or debug / optimize)'))}
      ${row(['T'], L('對拍', 'Stress-test'))}
      ${row(['O'], L('壓常 / 除錯重交', 'Optimize / debug & resubmit'))}
      ${row(['⇧H'], L('唬爛', 'Hack it'))}
      ${row(['⇧R'], L('讀完剩下的題目', 'Read the rest'))}
      ${row(['⇧B'], L('休息、喝飲料', 'Break & a drink'))}
      ${row(['Esc'], L('回總覽、取消選題', 'Back to overview, unpick the problem'))}
    </table>
    <p class="muted small">${L('提早交卷和自動打完請用滑鼠點。', 'Ending early and auto-play are mouse-only.')}</p>
  </div>`;
}

// ---------- events ----------
// Contest actions that end in a verdict: the contest screen shows it as a strip.
const JUDGED = /^c:(attempt|optimize|hack):/;

function dispatch(action) {
  if (playing) return finishWeek(); // any input skips the week animation
  if (!action) return;
  const [verb, arg] = action.split(':');
  if (action === 'lang') {
    lang = lang === 'zh' ? 'en' : 'zh';
    localStorage.setItem(LANG_KEY, lang);
    render();
  } else if (action === 'anim') {
    anim = !anim;
    localStorage.setItem(ANIM_KEY, anim ? 'on' : 'off');
    render();
  } else if (action === 'help') {
    showHelp = !showHelp;
    renderHelp();
  } else if (action === 'start') {
    const name = document.getElementById('name').value.trim() || L('小明', 'Ming');
    const seedText = document.getElementById('seed').value.trim();
    state = newGame({ name, backgroundId: selectedBg, seed: seedText ? Number(seedText) : undefined });
    prefs.name = name;
    prefs.bg = selectedBg;
    savePrefs();
    saveGame();
    Object.assign(ui, { slot: 0, drawer: null, cards: [], history: false });
    read = journalMark();
    fresh = true;
    render();
    globalThis.window?.scrollTo?.({ top: 0 });
  } else if (verb === 'c' && state?.pendingContest) {
    const week = state.pendingContest.week;
    const seen = messagesOf(week).length;
    if (!handleContestClick(state, action, L)) return;
    saveGame();
    if (!state.pendingContest) collectCards(messagesOf(week).slice(seen)); // the contest is over
    fresh = JUDGED.test(action) || arg === 'finish' || arg === 'results' || arg === 'nextday' || arg === 'auto' || arg === 'end';
    render();
    // On a phone the page scrolls: opening a problem shows its top, going back shows its card again.
    if (arg === 'open' || arg === 'over') app.querySelector?.('.task-head, tr.focus')?.scrollIntoView?.({ block: 'nearest' });
  } else if (!state) {
    return;
  } else if (action === 'history' || action === 'history-back') {
    if (inContest()) return; // from the week and ending screens only
    ui.history = action === 'history' && !ui.history;
    ui.drawer = null;
    showNew();
  } else if (action === 'dl-text') {
    download(`toi-sim-${state.seed}-${lang}.txt`, exportText(state, lang), 'text/plain;charset=utf-8');
  } else if (action === 'dl-json') {
    download(`toi-sim-${state.seed}.json`, exportJson(state), 'application/json');
  } else if (action === 'enter') {
    if (!state.pendingContest) return;
    enterPendingContest(state);
    ui.history = false;
    ui.drawer = null;
    saveGame();
    showNew();
  } else if (action === 'ending') {
    if (!state.ending) return;
    seeEnding(state);
    ui.drawer = null;
    saveGame();
    showNew();
  } else if (action === 'next') {
    playWeek();
  } else if (action === 'reset') {
    if (!state.ending && !confirm(L('確定要放棄目前的進度嗎？', 'Abandon the current run?'))) return;
    localStorage.removeItem(SAVE_KEY);
    state = null;
    ui.history = false;
    fresh = true;
    render();
  } else if (inContest() || endingShown(state)) {
    return;
  } else if (verb === 'slot') {
    ui.slot = Number(arg);
    render();
  } else if (verb === 'pick') {
    setSlot(ui.slot, arg);
    ui.slot = Math.min(ui.slot + 1, slotsFor(state) - 1); // on to the next slot
    render();
  } else if (verb === 'focus') {
    setFocus(arg);
  } else if (action === 'timetable') {
    ui.timetable = !ui.timetable;
    render();
  } else if (verb === 'drawer' && isDrawer(arg)) {
    ui.drawer = ui.drawer === arg ? null : arg;
    render();
  } else if (action === 'close') {
    ui.drawer = null;
    render();
  } else if (action === 'card') {
    ui.cards.shift();
    fresh = true;
    render();
  }
}

const messagesOf = (week) => state.log.find((w) => w.week === week)?.messages ?? [];
function collectCards(messages) {
  for (const m of messages) if (isCard(m.art)) ui.cards.push(m);
}

function playWeek() {
  if (state.pendingContest || state.ending) return render();
  const p = state.player;
  const had = (p.ratingHistory ?? []).length;
  const best = bestTitle(p.ratingHistory ?? []);
  ui.cards = [];
  ui.drawer = null;
  advanceWeek(state, { plan, focus }, { interactiveContests: true });
  saveGame();
  collectCards(state.log.at(-1)?.messages ?? []);
  const peak = Math.max(...(p.ratingHistory ?? []).slice(had).map((x) => x.rating), -Infinity);
  if (had && titleIndex(peak) > best) {
    const t = TITLES[titleIndex(peak)];
    ui.cards.push({ art: 'rank_up', zh: `Rating ${peak}，你現在是 ${t.name} 了！`, en: `Rating ${peak}: you are now ${t.name}!` });
  }
  // The old screen stays up while its slots get ticked off one by one.
  const main = anim ? app.querySelector?.('.main-screen') : null;
  if (!main) return finishWeek();
  main.classList.add('playing');
  playing = setTimeout(finishWeek, WEEK_ANIM_MS);
}
function finishWeek() {
  clearTimeout(playing);
  playing = null;
  ui.slot = 0;
  // An ordinary week keeps the scroll position, so on a phone the button stays
  // under the thumb. A contest or the ending puts its button at the top.
  if (state.pendingContest || state.ending) return showNew();
  fresh = true;
  render();
}
/** Render a different screen: entrance animations play, and it starts at the top. */
function showNew() {
  fresh = true;
  render();
  globalThis.window?.scrollTo?.({ top: 0 });
}

// Save a text file through a temporary <a download>. Does nothing where there
// is no Blob / object URL / DOM (e.g. the smoke test's stub).
function download(filename, text, type) {
  if (typeof Blob !== 'function' || typeof URL?.createObjectURL !== 'function' || typeof document.createElement !== 'function') return false;
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body?.appendChild?.(a);
  a.click?.();
  a.remove?.();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

app.addEventListener('click', (ev) => {
  if (playing) return finishWeek();
  const bgCard = ev.target.closest('[data-bg]');
  if (bgCard) {
    selectedBg = bgCard.dataset.bg;
    return render();
  }
  dispatch(ev.target.closest('[data-action]')?.dataset.action);
});

// Remember the name as it's typed, so re-rendering the start screen (picking a
// background) and later new games keep it.
app.addEventListener('input', (ev) => {
  if (ev.target?.id !== 'name') return;
  prefs.name = ev.target.value.slice(0, 16);
  savePrefs();
});

helpEl?.addEventListener('click', (ev) => {
  if (ev.target.closest('[data-action="help"]')) dispatch('help');
});

// The rating graph writes the hovered contest under itself.
app.addEventListener('mouseover', (ev) => {
  const tip = ev.target.closest?.('[data-tip]')?.dataset.tip;
  const out = tip && app.querySelector('[data-tip-out]');
  if (out) out.textContent = tip;
});

function setSlot(i, id) {
  if (ACTIVITIES[id] && isAvailable(state.player, id)) rememberSlot(slotsFor(state), i, id);
}

app.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.action === 'focus') {
    setFocus(el.value);
  }
});

// ---------- keyboard ----------
// Keys map to the same data-action strings as the buttons and go through
// dispatch(), so a shortcut does exactly what the click does. A shortcut whose
// button is missing or disabled on the current screen does nothing.
function enabledButton(action) {
  const needle = `data-action="${action}"`;
  for (const [tag] of app.innerHTML.matchAll(/<button\b[^>]*>/g)) {
    if (tag.includes(needle)) return !/\sdisabled(?:="[^"]*")?(?=[\s>])/.test(tag.replace(/\stitle="[^"]*"/, ''));
  }
  return false;
}

// Move the picked slot's activity around the activity grid. Left and right run
// on through the rows; up and down stay in the column and stop at the edge.
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function gridColumns() {
  const tops = [...(app.querySelectorAll?.('.act') ?? [])].map((el) => el.offsetTop);
  return tops.length ? tops.filter((y) => y === tops[0]).length : 5;
}
function moveActivity([dx, dy]) {
  const ids = Object.keys(ACTIVITIES).filter((id) => isAvailable(state.player, id));
  const at = ids.indexOf(plan[ui.slot]);
  const to = dx ? (at + dx + ids.length) % ids.length : at + dy * gridColumns();
  if (!ids[to]) return;
  setSlot(ui.slot, ids[to]);
  render();
}
/** Focus the topic above (-1) or below (+1) in the skill list, wrapping around. */
function moveFocus(d) {
  const at = TOPICS.findIndex((t) => t.id === focus);
  setFocus(TOPICS[(at + d + TOPICS.length) % TOPICS.length].id);
}
function setFocus(id) {
  if (!TOPICS.some((t) => t.id === id)) return;
  focus = prefs.focus = id;
  savePrefs();
  render(); // the focus topic is marked in the skill list
}

const DRAWER_KEYS = { g: 'drawer:rating', h: 'history' };

// What a key means on the current screen: an action string, 'render' (a
// UI-only change such as the focused problem), a function, or null.
function screenKey(ev, inSelect) {
  const { key } = ev;
  if (!state) return key === 'Enter' ? 'start' : null;
  if (ui.history) return key === 'Escape' || key.toLowerCase() === 'h' ? 'history-back' : null;
  const s = state.pendingContest;
  if (inContest()) {
    if (isTimeOver(s)) return key === 'Enter' ? 'c:results' : contestKey(state, key, ev.shiftKey);
    if (s.dayOver) return key === 'Enter' ? 'c:nextday' : null;
    if (s.awaitingRound || s.finished) return key === 'Enter' ? 'c:finish' : null;
    return contestKey(state, key, ev.shiftKey);
  }
  if (endingShown(state)) return key === 'Enter' ? 'reset' : key.toLowerCase() === 'h' ? 'history' : null;
  if (ui.cards.length) return key === 'Enter' || key === 'Escape' ? 'card' : null;
  if (key === 'Escape') return ui.drawer ? 'close' : null;
  const drawer = inSelect ? null : DRAWER_KEYS[key.toLowerCase()];
  if (drawer) return drawer;
  if (ui.drawer) return null;
  // Letters pick problems in a contest, so H is a week-screen key only.
  if (key === 'Enter') return s ? 'enter' : state.ending ? 'ending' : 'next';
  if (s || state.ending) return null;
  if (/^[1-9]$/.test(key) && Number(key) <= slotsFor(state)) return `slot:${Number(key) - 1}`;
  if (!inSelect && ev.shiftKey && ARROWS[key]) return ARROWS[key][1] ? () => moveFocus(ARROWS[key][1]) : null;
  if (!inSelect && ARROWS[key]) return () => moveActivity(ARROWS[key]);
  return null;
}

function onKey(ev) {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing) return;
  const { key } = ev;
  const isArrow = key.startsWith('Arrow');
  if (playing) {
    ev.preventDefault?.();
    if (!ev.repeat) finishWeek();
    return;
  }
  if (ev.repeat && !isArrow) {
    if (key === 'Enter') ev.preventDefault?.(); // one week / one action per press, also on a focused button
    return;
  }
  const target = ev.target ?? {};
  const tag = String(target.tagName ?? '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable) return;
  if (tag === 'BUTTON' && (key === 'Enter' || key === ' ')) return; // the browser clicks it already
  const inSelect = tag === 'SELECT';
  let act;
  if (key === '?') act = 'help';
  else if (key === 'Escape' && showHelp) act = 'help';
  else if (!inSelect && (key === 'l' || key === 'L')) act = 'lang';
  else act = screenKey(ev, inSelect);
  if (!act) return;
  ev.preventDefault?.();
  if (typeof act === 'function') return act();
  if (act === 'render') {
    render();
    app.querySelector?.('tr.focus, .task.focus')?.scrollIntoView?.({ block: 'nearest' });
    return;
  }
  if (act === 'help' || act === 'lang' || enabledButton(act)) dispatch(act);
}

document.addEventListener('keydown', onKey);

render();
