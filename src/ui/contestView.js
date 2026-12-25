// Interactive contest screen. Rendering only: rules live in core/contestSession.js
// and are reached through the game.js wrappers.
import { TOPIC_BY_ID } from '../data/topics.ts';
import { CONTESTS } from '../data/contests.ts';
import {
  canAct,
  problemView,
  perceivedAttempt,
  coverClosure,
  readMinutes,
  currentScore,
  roundStanding,
  roundGap,
  FINAL_WINDOW,
} from '../core/contestSession.ts';
import { contestScene, picture } from './pixel/scenes.js';
import { contestAction, autoPlayPendingContest, finishPendingContest, nextContestDay, pendingResult } from '../core/game.ts';
import { finalPending } from '../core/selection.ts';
import { selectionLines } from '../core/history.ts';

/**
 * Label of round/day i (0-based): 第 N 場 / Round N for contests whose rounds are
 * weeks apart (dayGap > 0), Day N for same-week multi-day contests (IOI, APIO…).
 */
export const roundLabel = (def, i, L) => (roundGap(def ?? {}) > 0 ? L(`第 ${i + 1} 場`, `Round ${i + 1}`) : `Day ${i + 1}`);

// The verdict-log line and topic names live in core/history.js (pure, shared
// with the history screen and the text export); re-exported for the UI.
export { topicNames, fmtClock, formatEvent } from '../core/history.ts';
import { formatEvent, fmtClock, topicNames } from '../core/history.ts';

function statusOf(v, L) {
  if (!v.read) return [L('未讀', 'Unread'), 'muted'];
  if (v.subtasks.length && v.subtasks.every((x) => x.solved)) return [L('滿分', 'Full'), 'good'];
  if (v.hacked) return [L(`唬爛 +${v.hack}`, `Hacked +${v.hack}`), 'muted'];
  if (v.stuck) return [L('卡住', 'Stuck'), 'muted'];
  if (v.status === 'wa') return ['WA', 'bad'];
  if (v.status === 'tle') return ['TLE', 'bad'];
  if (v.score > 0) return [L('部分分', 'Partial'), ''];
  return [L('未開始', 'Not started'), 'muted'];
}

// Your gut feeling about an attempt, from the (noisy) perceived chance.
const feel = (p, L) =>
  p >= 0.85 ? L('穩', 'easy') : p >= 0.55 ? L('應該可以', 'likely') : p >= 0.25 ? L('有機會', 'maybe') : p >= 0.08 ? L('很難', 'hard') : L('沒頭緒', 'no clue');

const btn = (action, label, enabled, cls = '', title = '', attrs = '') =>
  `<button data-action="${action}" ${enabled ? '' : 'disabled'} class="${cls}"${title ? ` title="${title}"` : ''}${attrs}>${label}</button>`;

// ---------- subtask selection (UI-only, never saved) ----------
// Which subtasks the player has ticked for the next attempt, per contest day and
// problem. Lives in this module, so it survives re-renders but not a reload.
const selections = new Map();
const selKey = (s, i) => `${s.contestId}|${s.startWeek ?? s.week}|${s.day}|${i}`;
// A stuck (failed) subtask can be picked again when the engine allows a rethink;
// ask canAct rather than assume, so this also works with older rules.
const retryable = (s, i, j) => canAct(s.run, { type: 'attempt', problem: i, subtasks: [j] });
const openSubtasks = (v, s, i) =>
  (v.subtasks ?? []).map((x, j) => (x.solved || (x.failed && !(s && retryable(s, i, j))) ? -1 : j)).filter((j) => j >= 0);

/** The subtasks ticked for problem i. Nothing is ticked until the player does it. */
function selectionFor(s, i, v = problemView(s, i)) {
  const open = new Set(openSubtasks(v, s, i));
  return (selections.get(selKey(s, i)) ?? []).filter((j) => open.has(j));
}

function toggleSelection(s, i, j) {
  const v = problemView(s, i);
  if (!v.read || !openSubtasks(v, s, i).includes(j)) return;
  const key = selKey(s, i);
  selections.set(key, toggled(v, selectionFor(s, i, v), j));
}

/** The selection after clicking subtask j. */
function toggled(v, sel, j) {
  if (sel.includes(j)) return sel.filter((k) => k !== j);
  // A subtask this one already covers no longer needs its own pick.
  const covers = new Set(v.subtasks[j].covers ?? []);
  return [...sel.filter((k) => !covers.has(k)), j].sort((a, b) => a - b);
}

/** What an action would take and give: 「約 24 分鐘・應該可以・+53 分」. */
function planText(info, L) {
  const minutes = L(`約 ${Math.round(info.minutes)} 分鐘`, `~${Math.round(info.minutes)} min`);
  if (info.kind !== 'attempt') return minutes;
  const bonus = Math.round(Number(info.bonus) || 0);
  return [minutes, feel(info.p, L), L(`+${Math.round(info.gain)} 分`, `+${Math.round(info.gain)} pts`), bonus > 0 ? `💡+${bonus}` : ''].filter(Boolean).join(L('・', ' · '));
}

// ---------- keyboard focus (UI-only, never saved) ----------
// The problem the keyboard acts on, for one contest day. Cleared when the day changes.
let focused = null; // { key, i }
const dayKey = (s) => `${s.contestId}|${s.startWeek ?? s.week}|${s.day}`;
function focusOf(s) {
  if (!s?.run || !focused || focused.key !== dayKey(s)) return null;
  return focused.i < s.run.problems.length ? focused.i : null;
}
// Plain keys inside a contest. Letters a–k are problem labels; the per-problem
// actions use w t o v (past k) or Shift, so they never clash with a label.
const ACTION_KEYS = new Set(['w', 't', 'o', 'v']);

// The open problem page, or null for the overview (how every contest day starts).
let page = null; // dayKey
const pageOf = (s) => (page === dayKey(s) ? focusOf(s) : null);
function focusProblem(s, i) {
  focused = { key: dayKey(s), i };
}

/**
 * The data-action a key stands for on the live contest screen, 'render' when
 * it only moved the keyboard focus, or null. The caller checks the button is
 * enabled and dispatches it like a click.
 */
export function contestKey(state, key, shift = false) {
  const live = state?.pendingContest;
  const s = isTimeOver(live) ? over.view : live;
  if (!s?.run || s.finished || s.awaitingRound) return null;
  const i = focusOf(s);
  if (key === 'Escape') {
    if (i === null) return null;
    if (pageOf(s) !== null) page = null;
    else focused = null;
    return 'render';
  }
  if (key === 'Backspace') {
    if (pageOf(s) === null) return null;
    page = null;
    return 'render';
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const n = s.run.problems.length;
    const d = key === 'ArrowDown' ? 1 : -1;
    focusProblem(s, i === null ? (d > 0 ? 0 : n - 1) : (i + d + n) % n);
    return 'render';
  }
  if (shift && /^[A-Za-z]$/.test(key)) {
    const k = key.toLowerCase();
    if (k === 'r') return 'c:read';
    if (k === 'b') return 'c:rest';
    if (k === 'h') return i === null ? null : `c:hack:${i}`;
    return null;
  }
  const k = key.length === 1 ? key.toLowerCase() : key;
  if (/^[a-z]$/.test(k) && !ACTION_KEYS.has(k)) {
    const j = s.run.problems.findIndex((pr) => String(pr.label).toLowerCase() === k);
    if (j < 0) return null;
    focusProblem(s, j);
    return 'render';
  }
  if (i === null) return null;
  const v = problemView(s, i);
  if (k === 'v') return pageOf(s) === null ? `c:open:${i}` : 'c:over';
  if (k === 'Enter') return pageOf(s) === null ? `c:open:${i}` : null;
  if (k === 't') return `c:test:${i}`;
  if (/^[0-9]$/.test(k)) return `c:sel:${i}:${k === '0' ? 9 : Number(k) - 1}`;
  if (k === 'w' || k === 'o') {
    if (!v.read) return k === 'o' ? null : `c:read:${i}`;
    const info = perceivedAttempt(s, i, v.status === 'idle' ? selectionFor(s, i, v) : undefined);
    if (info?.kind === 'optimize') return `c:optimize:${i}`;
    if (k === 'o' && info?.kind !== 'debug') return null;
    return `c:attempt:${i}`;
  }
  return null;
}

const closureOf = (v, sel) => new Set(sel.length ? coverClosure(v, sel) : []);
const subLabel = (j, L) => L(`子題 ${j + 1}`, `subtask ${j + 1}`);
// Accumulated insight on a stuck subtask (0..1) as 1–3 dots; 0 shows nothing.
const insightDots = (x) => {
  const n = Number.isFinite(x) && x > 0 ? Math.min(3, Math.max(1, Math.ceil(x * 3))) : 0;
  return n ? `<i class="ins">${'•'.repeat(n)}</i>` : '';
};

// Topic guesses: 「你的猜測：動態規劃 70%・圖論 35%」 with a small bar per guess.
function beliefLine(v, { L, tr, esc }) {
  const guesses = (v.belief ?? [])
    .filter((b) => Number.isFinite(b.conf) && b.conf > 0.005)
    .slice()
    .sort((a, b) => b.conf - a.conf)
    .slice(0, 3);
  const body = guesses.length
    ? guesses
        .map((b) => {
          const pct = Math.round(Math.max(0, Math.min(1, b.conf)) * 100);
          return `<span class="guess"><span class="gbar"><i style="width:${pct}%"></i></span>${esc(tr(TOPIC_BY_ID[b.id] ?? { zh: b.id, en: b.id }))} ${pct}%</span>`;
        })
        .join('')
    : `<span class="muted">${L('還看不出來', 'no idea yet')}</span>`;
  return `<div class="small beliefs"><span class="muted">${L('你的猜測', 'Your guess')}：</span>${body}</div>`;
}

// A covered score alone doesn't supply a solution for reuse.
function reuseHint(v, j, L) {
  const target = v.subtasks[j];
  if (target.solved || v.hacked) return '';
  return target.sources.map((from) => {
    const source = v.subtasks[from];
    if (source.implemented) return `<strong class="good">${L(`可沿用子題 ${from + 1} 的解法`, `Using solution ${from + 1}`)}</strong>`;
    if (source.solved) return '';
    return L(`先寫出子題 ${from + 1} 可降低難度`, `Solve subtask ${from + 1} directly to make this easier`);
  }).filter(Boolean).join(' · ');
}

// Everything shown about one problem: shared by the overview row and the problem page.
function problemParts(s, i, h) {
  const { L, esc } = h;
  const run = s.run;
  const v = problemView(s, i);
  const [status, scls] = statusOf(v, L);
  // Key hints only on the problem the keyboard is on, to keep the table calm.
  const isFocus = focusOf(s) === i;
  const k = (key) => (isFocus && h.kbd ? h.kbd(key) : '');
  const base = { v, status, scls, isFocus };
  if (!v.read) {
    return { ...base, main: btn(`c:read:${i}`, `📖 ${L('讀題', 'Read')} <small>~${Math.round(readMinutes(run, i))}′</small>${k('W')}`, canAct(run, { type: 'read', problem: i }), 'primary') };
  }
  // Stuck is not final: a problem whose open subtasks all failed can still be rethought.
  const editable = v.status === 'idle' && !v.hacked && !run.over;
  const sel = editable ? selectionFor(s, i, v) : [];
  const shown = v.status === 'wa' && v.pending?.length ? v.pending : sel;
  const cover = closureOf(v, shown);
  const chipList = v.subtasks
    .map((sub, j) => {
      const state = [sub.failed && !sub.solved ? 'failed' : '', sub.solved ? 'done' : v.pending?.includes(j) ? 'pend' : sel.includes(j) ? 'sel' : cover.has(j) ? 'covered' : '']
        .filter(Boolean)
        .join(' ');
      const again = !!sub.failed && !sub.solved && retryable(s, i, j);
      const canPick = editable && !sub.solved && (!sub.failed || again);
      const also = (sub.covers ?? []).filter((k) => k !== j);
      const tip = [
        `${subLabel(j, L)}: ${sub.points}${L(' 分', ' pts')}`,
        also.length ? L(`也會通過子題 ${also.map((k) => k + 1).join('、')}`, `also passes subtask${also.length > 1 ? 's' : ''} ${also.map((k) => k + 1).join(', ')}`) : '',
        sub.solved
          ? L('已通過', 'solved')
          : !sub.failed
            ? ''
            : again
              ? L('上次卡住了；累積的想法會讓下次比較容易', 'stuck last time; the ideas you collected make the next try easier')
              : L('卡住了', 'stuck'),
        j < 10 ? L(`鍵 ${(j + 1) % 10}`, `key ${(j + 1) % 10}`) : '',
      ].filter(Boolean).join(L('；', '; '));
      const mark = !sub.failed || sub.solved ? '' : again || sub.insight > 0 ? insightDots(sub.insight) : '✗';
      // For the mouse: what this subtask includes, and what clicking it would change (see hoverHint in app.js).
      const next = canPick ? toggled(v, sel, j) : [];
      const info = next.length ? perceivedAttempt(s, i, next) : null;
      const after = closureOf(v, next);
      const open = v.subtasks.map((_, k) => k).filter((k) => !v.subtasks[k].solved);
      const list = (test) => open.filter(test).join(',');
      const hint = canPick ? ` data-covers="${list((k) => also.includes(k))}" data-adds="${list((k) => after.has(k) && !cover.has(k))}" data-drops="${list((k) => cover.has(k) && !after.has(k))}" data-next="${esc(info ? planText(info, L) : L('不寫', 'nothing'))}"` : '';
      return btn(`c:sel:${i}:${j}`, `${sub.points}${mark}`, canPick, `sub ${state}`.trim(), esc(tip), hint);
    });
  let main = '';
  const info = perceivedAttempt(s, i, v.status === 'idle' ? sel : undefined);
  // What the main button would do goes next to it, so the button keeps its size.
  let plan = '';
  if (info?.kind === 'optimize') {
    plan = planText(info, L);
    main = btn(`c:optimize:${i}`, `${L('壓常', 'Optimize')}${k('W')}`, canAct(run, { type: 'optimize', problem: i }), 'primary');
  } else if (info?.kind === 'debug') {
    plan = planText(info, L);
    main = btn(`c:attempt:${i}`, `${L('除錯重交', 'Debug & resubmit')}${k('W')}`, canAct(run, { type: 'attempt', problem: i }), 'primary');
  } else if (info?.kind === 'attempt' && sel.length) {
    const retry = info.retry ?? sel.some((j) => v.subtasks[j]?.failed);
    plan = planText(info, L);
    main = btn(
      `c:attempt:${i}`,
      `${retry ? L('換個角度再想', 'Rethink') : L('寫這些子題', 'Write these')}${k('W')}`,
      canAct(run, { type: 'attempt', problem: i, subtasks: sel }),
      'primary',
      retry ? esc(L('之前卡住的子題：這次從別的角度想，累積的想法會加分', 'A subtask you got stuck on: think about it from another angle; the ideas you collected help')) : '',
    );
  } else if (editable && openSubtasks(v, s, i).length) {
    plan = `<span class="muted">${L('先選要寫的子題', 'Pick subtasks to write')}</span>`;
    main = btn(`c:attempt:${i}`, `${L('寫這些子題', 'Write these')}${k('W')}`, false, 'primary');
  }
  const planLine = `<div class="plan-line small">${plan}<span class="plan-next" data-plan="${i}"></span></div>`;
  const test = btn(`c:test:${i}`, `${L('對拍', 'Stress-test')}${k('T')}`, canAct(run, { type: 'test', problem: i }));
  const hack = btn(`c:hack:${i}`, `${L('唬爛', 'Hack it')}${k('⇧H')}`, canAct(run, { type: 'hack', problem: i }));
  const est = Number.isFinite(v.difficultyEst) ? `≈${Math.round(v.difficultyEst)}` : '?';
  return { ...base, chipList, main, planLine, test, hack, est, cover, sel };
}

// The second button is for phones, which have no task list on the side.
const nameButton = (i, v, { L, tr, esc }) => `<button class="link" data-action="c:open:${i}">${esc(tr(v.name))}</button><button class="detail" data-action="c:open:${i}">${L('詳細資訊', 'Details')}</button>`;

function liveRow(s, i, h) {
  const { L, esc } = h;
  const { v, status, scls, isFocus, chipList, main, planLine, test, hack, est } = problemParts(s, i, h);
  const cls = [v.read ? '' : 'unread', isFocus ? 'focus' : ''].filter(Boolean).join(' ');
  if (!v.read) {
    return `<tr class="${cls}" data-problem="${i}">
      <td><strong>${esc(v.label)}</strong></td>
      <td class="pcell">${nameButton(i, v, h)}<div class="muted small">${L('還沒讀題：子題、難度、類型都不知道', 'Not read yet: subtasks, difficulty and type unknown')}</div></td>
      <td class="num muted">?</td>
      <td class="${scls}">${status}</td>
      <td class="num"><strong>${v.score}</strong></td>
      <td class="acts"><div class="c-actions">${main}</div></td>
    </tr>`;
  }
  return `<tr${cls ? ` class="${cls}"` : ''} data-problem="${i}">
    <td><strong>${esc(v.label)}</strong></td>
    <td class="pcell">${nameButton(i, v, h)}${beliefLine(v, h)}
      <div class="subs">${chipList.join('')}${v.tested ? ` <span class="tag">${L('已對拍', 'tested')}</span>` : ''}</div>${planLine}
      ${v.subtasks.map((_, j) => {
        const hint = reuseHint(v, j, L);
        return hint ? `<div class="small muted">${subLabel(j, L)} · ${hint}</div>` : '';
      }).join('')}</td>
    <td class="num">${est}</td>
    <td class="${scls}"${v.stuck ? ` title="${esc(L('目前的子題都卡住了，但還能換個角度再想', 'Every open subtask is stuck for now, but you can still rethink them'))}"` : ''}>${status}</td>
    <td class="num"><strong>${v.score}</strong></td>
    <td class="acts"><div class="c-actions">${main}${test}${hack}</div></td>
  </tr>`;
}

// One problem, laid out like a judge's task page.
function problemPage(s, i, h) {
  const { L, tr, esc } = h;
  const { v, status, scls, chipList, main, planLine, test, hack, est, cover, sel } = problemParts(s, i, h);
  const paper = `<div class="paper ${v.read ? '' : 'sealed'}" aria-hidden="true">${[92, 78, 85, 40].map((w) => `<i style="width:${w}%"></i>`).join('')}</div>`;
  const head = `<button class="back" data-action="c:over">‹ ${L('返回總覽', 'Back to overview')}</button><div class="task-head"><h2>${esc(v.label)}. ${esc(tr(v.name))}</h2><span class="${scls}">${status}</span><strong class="task-score">${v.score}</strong></div>`;
  if (!v.read) {
    return `<div class="task-page unread-page">${head}${paper}<p class="muted">${L('還沒讀題：子題、難度、類型都不知道。', 'Not read yet: subtasks, difficulty and type unknown.')}</p><div class="c-actions">${main}</div></div>`;
  }
  const rows = v.subtasks.map((x, j) => {
    const also = (x.covers ?? []).filter((k) => k !== j).map((k) => k + 1);
    const hint = reuseHint(v, j, L);
    const estimate = !x.solved && !v.hacked && v.status === 'idle' ? perceivedAttempt(s, i, [j]) : null;
    const note = x.implemented ? L('已寫出', 'implemented')
      : x.solved ? L('已通過', 'solved')
      : v.pending?.includes(j) ? L('待修正', 'needs a fix')
      : sel.includes(j) ? L('準備寫', 'picked')
      : cover.has(j) ? L('會一起通過', 'covered')
      : x.failed ? L('卡住，可再想', 'can rethink') : '';
    return `<tr><td>${subLabel(j, L)}</td><td>${chipList[j]}</td><td class="muted">${also.length ? L(`包含子題 ${also.join('、')}`, `includes ${also.join(', ')}`) : ''}
      ${hint ? `<div class="small">${hint}</div>` : ''}</td><td>${note}
      ${estimate ? `<div class="small muted">~${Math.round(estimate.minutes)}′ · ${feel(estimate.p, L)} · +${estimate.gain}</div>` : ''}</td></tr>`;
  }).join('');
  return `<div class="task-page">${head}${paper}
    <p>${L('估計難度', 'Estimated difficulty')} <strong>${est}</strong>${v.tested ? ` <span class="tag">${L('已對拍', 'tested')}</span>` : ''}</p>${beliefLine(v, h)}
    <table class="subtasks"><tr><th>${L('子題', 'Subtask')}</th><th>${L('分數（點選要寫的）', 'Points (click to pick)')}</th><th>${L('涵蓋與沿用', 'Coverage & reuse')}</th><th>${L('單寫預估', 'Solo estimate')}</th></tr>${rows}</table>
    ${planLine}<div class="c-actions">${main}${test}${hack}</div></div>`;
}

// The judge's task list: always visible, shows only what you know.
function taskNav(s, h) {
  const { L, tr, esc } = h;
  const open = pageOf(s);
  const items = s.run.problems.map((_, i) => {
    const v = problemView(s, i);
    const boxes = v.read ? v.subtasks.map((x) => `<i class="${x.solved ? 'done' : x.failed ? 'failed' : ''}"></i>`).join('') : `<small>${L('未讀', 'unread')}</small>`;
    return `<button class="task ${open === i ? 'open' : ''} ${focusOf(s) === i ? 'focus' : ''}" data-action="c:open:${i}"><b>${esc(v.label)}</b><span class="t-name">${esc(tr(v.name))}</span><span class="t-score">${v.read ? v.score : ''}</span><span class="t-subs">${boxes}</span></button>`;
  }).join('');
  return `<nav class="tasks"><button class="task over ${open === null ? 'open' : ''}" data-action="c:over"><b>≡</b><span class="t-name">${L('總覽', 'Overview')}</span>${open !== null && h.kbd ? h.kbd('Backspace') : ''}</button>${items}</nav>`;
}

// The verdict strip right after a submission: 「評測中…」, then the result.
const SUBMITTED = new Set(['ac', 'wa', 'tle', 'hack']);
const VERDICTS = new Set([...SUBMITTED, 'stuck', 'debugfail', 'optfail', 'blocked', 'timeout']);
const lastVerdict = (run) => run.events.findLast((e) => VERDICTS.has(e.kind)) ?? null;
// The strip is always there, so nothing moves when a verdict comes in. It keeps the
// latest verdict, and turns into the way out when the time is up.
function verdictStrip(run, h, next = null) {
  const { L, tr, esc } = h;
  const e = lastVerdict(run);
  const { text, cls } = e ? formatEvent(e, run.problems, L, tr) : { text: '', cls: 'none' };
  const judged = !!e && SUBMITTED.has(e.kind);
  return `<div class="verdict ${cls} ${judged ? 'judged' : ''}" role="status">${judged ? `<span class="judging">${L('評測中⋯⋯', 'Judging...')}</span>` : ''}
    ${next ? `<strong class="time-over">${run.t >= run.duration ? 'TIME OVER!' : L('比賽結束！', 'All done!')}</strong>` : ''}
    <span class="outcome">${e ? esc(text) : L('還沒有送出任何程式', 'Nothing submitted yet')}</span>
    ${next ? `<button class="to-results" data-action="c:results">${next} <b>➜</b>${h.kbd ? h.kbd('↵') : ''}</button>` : ''}</div>`;
}

// When the last action of a day uses up the time, the screen stays as it was with
// 「TIME OVER!」 until the player asks for the results. The session itself has moved
// on (and is saved); this keeps the finished day around for display only.
let over = null; // { s, view }
export const isTimeOver = (s) => !!over && over.s === s;
function keepIfOver(s, before) {
  if (s.days.length > before.days.length) over = { s, view: before };
}

export function renderContestView(state, h) {
  const s = state.pendingContest;
  if (isTimeOver(s)) return renderLive({ ...state, pendingContest: over.view }, h, s);
  if (s.awaitingRound) return renderInterim(state, h);
  if (s.dayOver) return renderDayEnd(state, h);
  return s.finished ? renderFinal(state, h) : renderLive(state, h);
}

// The most used keys, under the problems.
function keyLine(run, onPage, { L, kbd }) {
  if (!kbd) return '';
  const labels = `${run.problems[0].label}</kbd>–<kbd>${run.problems.at(-1).label}`;
  const items = [
    [kbd('@').replace('@', labels), L('選題', 'pick a problem')],
    onPage ? [kbd('Backspace'), L('回總覽', 'overview')] : [kbd('↵'), L('進入單題', 'open it')],
    [`${kbd('1')}–${kbd('9')}`, L('選子題', 'tick subtasks')],
    [kbd('W'), L('讀題、寫子題', 'read / write')],
    [kbd('T'), L('對拍', 'stress-test')],
    [kbd('?'), L('全部快捷鍵', 'all shortcuts')],
  ];
  return `<p class="key-line muted small">${items.map(([k, what]) => `<span>${k} ${what}</span>`).join('')}</p>`;
}

function renderLive(state, h, ended = null) {
  const { L, tr, esc, langButton } = h;
  const kb = (key) => (h.kbd ? h.kbd(key) : '');
  const s = state.pendingContest;
  const def = CONTESTS[s.contestId];
  const run = s.run;
  const left = run.duration - run.t;
  const final = left <= FINAL_WINDOW;
  const score = currentScore(s);
  const prev = s.days.map((d, i) => `${roundLabel(def, i, L)}: ${d.run.score}`).join(' · ');
  const unread = run.problems.filter((_, i) => !problemView(s, i).read).length;
  const open = pageOf(s);
  const log = run.events
    .slice()
    .reverse()
    .map((e) => {
      const { text, cls } = formatEvent(e, run.problems, L, tr);
      const [time, ...rest] = text.split(' ');
      return `<div class="${cls} ${open !== null && e.problem !== undefined && e.problem !== open ? 'elsewhere' : ''}"><time>${time}</time><span>${esc(rest.join(' '))}</span></div>`;
    })
    .join('');
  const moreDays = s.day + 1 < s.nDays;
  const e = lastVerdict(run);
  const recent = e && run.t - e.t < 1 ? e.kind : null; // the character reacts to a verdict that just came in
  const mood = recent === 'ac' ? 'ac' : recent === 'wa' || recent === 'tle' ? 'wa' : final ? 'final' : run.me.stress > 70 ? 'worried' : 'calm';
  const overview = `<table class="problems">
        <tr><th>#</th><th>${L('題目 / 子題', 'Problem / subtasks')}</th><th class="num">${L('估計難度', 'Est. diff.')}</th><th>${L('狀態', 'Status')}</th><th class="num">${L('得分', 'Score')}</th><th></th></tr>
        ${run.problems.map((_, i) => liveRow(s, i, h)).join('')}
      </table>`;
  const passed = Math.min(100, (run.t / run.duration) * 100);
  return `<div class="cms ${final ? 'final-minutes' : ''}">
    <header class="top cms-top">
      <div>
        <h1>${tr(def)}</h1>
        <span>${s.nDays > 1 ? `${roundLabel(def, s.day, L)} / ${s.nDays}` : ''}${prev ? `　${prev}` : ''}</span>
      </div>
      <div class="row"><span>${L('考生', 'Contestant')} <strong>${esc(state.player.name)}</strong></span>${langButton()}</div>
    </header>
    <div class="time-bar" role="progressbar" aria-label="${L('已過時間', 'Time used')}" aria-valuenow="${Math.round(passed)}"><i style="width:${passed.toFixed(1)}%"></i><b style="width:${((FINAL_WINDOW / run.duration) * 100).toFixed(1)}%"></b></div>
    <aside class="cms-side">
      <div class="side-info">
      <div class="clock ${final ? 'final' : ''}"><small>${L('剩餘時間', 'Time left')}</small>${fmtClock(Math.max(0, left))}</div>
      <p class="small ${final ? 'bad' : 'muted'}">${final ? L('最後 15 分鐘：沒有上傳間隔限制', 'Final 15 min: no submission interval') : L(`已過 ${fmtClock(run.t)}，共 ${fmtClock(run.duration)}`, `${fmtClock(run.t)} of ${fmtClock(run.duration)} used`)}</p>
      <div class="side-line"><span>${L('總分', 'Score')}</span><span><strong class="live-score">${score}</strong> / ${s.maxScore}</span></div>
      <div class="side-line"><span>${L('緊張度', 'Nerves')}</span><span class="bar ${run.me.stress > 70 ? 'warn' : ''}"><i style="width:${Math.round(run.me.stress)}%"></i></span><span>${Math.round(run.me.stress)}</span></div>
      </div>
      ${taskNav(s, h)}
      <div class="side-acts">
        ${btn('c:read', `📖 ${unread === run.problems.length ? L('先把所有題目讀完', 'Read all problems') : L('讀完剩下的題目', 'Read the rest')} <small>~${Math.round(readMinutes(run))}′</small>${kb('⇧R')}`, canAct(run, { type: 'read' }))}
        ${btn('c:rest', `🧋 ${L('休息、喝飲料', 'Break & a drink')} <small>~8′</small>${kb('⇧B')}`, canAct(run, { type: 'rest' }))}
      </div>
      <div class="side-acts leave">
        ${btn('c:end', `${moreDays ? (roundGap(def) > 0 ? L('結束這一場', 'End this round') : L('結束今天', 'End this day')) : L('提早交卷', 'End contest early')}`, !run.over)}
        ${btn('c:auto', `${L('自動打完這場', 'Auto-play this contest')}`, !run.over)}
      </div>
    </aside>
    <main class="cms-main">
      ${verdictStrip(run, h, ended && L('查看結果', 'See the results'))}
      <section class="panel" data-scroll="task">${open === null ? overview : problemPage(s, open, h)}
        <details class="rules"><summary>${L('怎麼玩', 'How it works')}</summary><p>${L(
        '題目要先讀過才知道子題和難度。點子題可以選要寫哪些：寫出較難子題的解通常也會通過它包含的子題（淺色標示）；最後一個子題是滿分解。難度和類型都是你的猜測，可能看錯，做得越多猜得越準；「有機會」這類感覺只是直覺。對拍可以大幅降低下一次 WA 的機會；TLE 要靠壓常；讀過的題目隨時可以唬爛拿一點部分分，但唬爛之後這題就不能再認真寫了。卡住不是終點：先去寫別題或休息，回來再想通常比較容易；每次卡住也會累積想法。',
        'Read a problem to see its subtasks and difficulty. Click subtasks to choose which to write: a solution to a harder subtask usually also passes the subtasks it contains (shown lighter); the last subtask is the full solution. Difficulty and type are your own guesses and may be wrong; they get better the more you work on a problem. The feeling (likely, maybe…) is just your gut. Stress-testing sharply lowers the next WA chance; TLE needs optimizing; any problem you have read can be hacked for a few partial points at any time, but after a hack you can no longer really work on it. Being stuck is not final: work on another problem or take a break, and a rethink later is usually easier; every time you get stuck you also collect ideas.',
      )}</p></details>
        ${keyLine(run, open !== null, h)}</section>
      <div class="cms-bottom">
        <section class="panel"><h2>${L('評測紀錄', 'Submissions')}</h2>
          <div class="timeline log" data-scroll="log">${log || `<div class="muted empty">${L('比賽開始！先決定要讀哪一題。', 'The contest begins! Pick a problem to read.')}</div>`}</div></section>
        <div class="hall">${contestScene(s.contestId, { bg: state.player.backgroundId, mood, left: Math.max(0, left) / run.duration })}</div>
      </div>
    </main></div>`;
}

/** The big "差 N 分晉級" line, shared with the game screen. */
export function gapLine(r, { L, tr }) {
  const sel = r.selection;
  if (r.qualified) {
    const next = CONTESTS[r.qualified];
    if (sel?.stage === 'final') return `<div class="gap good">🇹🇼 ${L(`入選國手！取得「${tr(next)}」資格`, `National team! You are going to the ${tr(next)}`)}</div>`;
    return `<div class="gap good">🎉 ${L(`晉級！取得「${tr(next)}」資格`, `Advanced to ${tr(next)}!`)}</div>`;
  }
  if (sel?.stage === 'stage2') {
    return `<div class="gap">${L('國手名單：APIO 之後的決選公布', 'The team is picked in the final selection after APIO')}</div>`;
  }
  if (sel && r.gap != null && r.gap > 0) {
    const gap = r.gap.toFixed(1);
    const fin = sel.stage === 'final';
    return `<div class="gap bad">${fin ? L(`差 ${gap} 分入選國手`, `${gap} short of the national team`) : L(`差 ${gap} 分晉級`, `${gap} short of advancing`)}</div>
      <div class="muted">${fin
        ? L(`國手線 ${sel.cutoff.toFixed(1)} 分，你的決選成績 ${sel.score.toFixed(1)} 分`, `Team line ${sel.cutoff.toFixed(1)}, your final score ${sel.score.toFixed(1)}`)
        : L(`錄取線 ${sel.cutoff.toFixed(1)} 分，你的複選成績 ${sel.score.toFixed(1)} 分`, `Line ${sel.cutoff.toFixed(1)}, your stage-1 score ${sel.score.toFixed(1)}`)}</div>`;
  }
  if (r.gap != null && r.gap > 0) {
    return `<div class="gap bad">${L(`差 ${r.gap} 分晉級`, `${r.gap} point${r.gap === 1 ? '' : 's'} short of advancing`)}</div>
      <div class="muted">${L(`晉級線 ${r.cutoff} 分，你拿了 ${r.score} 分`, `Cutoff ${r.cutoff}, you scored ${r.score}`)}</div>`;
  }
  return '';
}

/**
 * The weighted selection scores of a result (複選 / 第二階段 / 決選): the
 * formula lines and, for the 決選, the cohort table.
 */
export function selectionBlock(sel, h) {
  if (!sel) return '';
  const lines = selectionLines(sel, h.L('zh', 'en'));
  return `<div class="selection">
    ${lines.map((x, i) => `<div class="${i === 0 ? 'sel-main' : 'muted'}">${h.esc(x)}</div>`).join('')}
    ${sel.stage === 'final' ? finalTable(sel, h) : ''}
  </div>`;
}

/** The 決選 table: the 二階 cohort ranked, your row highlighted, a line under the team. */
export function finalTable(sel, { L }) {
  const f = (x) => (typeof x === 'number' ? x.toFixed(1) : '—');
  const rows = (sel.rows ?? []).map((x) => {
    const cls = [x.you ? 'you' : '', x.rank === sel.topK ? 'team-line' : ''].filter(Boolean).join(' ');
    return `<tr${cls ? ` class="${cls}"` : ''}><td class="num">${x.rank}</td><td>${x.you ? L('你', 'You') : L('營隊同學', 'Camper')}${x.rank <= sel.topK ? ' 🇹🇼' : ''}</td>
      <td class="num">${f(x.prelim)}</td><td class="num">${f(x.mockPct)}</td><td class="num">${f(x.daily)}</td>${sel.apio ? `<td class="num">${f(x.apioPct)}</td>` : ''}<td class="num">${f(x.stage2)}</td><td class="num"><strong>${f(x.final)}</strong></td></tr>`;
  });
  return `<table class="final-table">
    <tr><th class="num">#</th><th></th><th class="num">${L('複選', 'Stage 1')}</th><th class="num">${L('二階模擬競試', 'Stage-2 mocks')}</th><th class="num">${L('平時', 'Homework')}</th>${sel.apio ? '<th class="num">APIO</th>' : ''}<th class="num">${L('第二階段', 'Stage 2')}</th><th class="num">${L('決選', 'Final')}</th></tr>
    ${rows.join('')}
  </table>
  <p class="muted small">${L(
    `決選 = 複選 40% + 第二階段 60%；第二階段 = 模擬競試 ${sel.apio ? '75% + 平時 15% + APIO 10%' : '80% + 平時 20%（沒有 APIO 成績）'}。各項先換算成 100 分。前 ${sel.topK} 名入選國手；同分時滿分題數多者優先，再比四次模擬競試較穩定者。`,
    `Final = stage 1 40% + stage 2 60%; stage 2 = mocks ${sel.apio ? '75% + homework 15% + APIO 10%' : '80% + homework 20% (no APIO result)'}. Every part is scaled to 100 first. The top ${sel.topK} make the team; ties go to more full-score problems, then the steadier four mocks.`,
  )}</p>`;
}

function renderFinal(state, h) {
  const { L, tr, esc, langButton } = h;
  const s = state.pendingContest;
  const def = CONTESTS[s.contestId];
  const r = pendingResult(state);
  const sel = r.selection;
  const rankLabel = sel?.stage === 'prelim' ? L('複選第', 'Stage-1 rank ') : sel?.stage === 'stage2' ? L('模擬競試第', 'Mock rank ') : L('第', 'Rank ');
  const apioNote = def.id === 'apio' && finalPending(state, s.year)
    ? `<p class="review">📋 ${L('按「繼續」公布 TOI 決選結果：APIO 佔第二階段 10%。', 'Press Continue for the TOI final selection: APIO is 10% of stage 2.')}</p>`
    : '';
  const p = state.player;
  const won = !!(r.award || r.qualified);
  return `<div class="page">
    <header class="top"><h1>${tr(def)}　${L('成績揭曉', 'Results')}</h1><div class="row">${langButton()}</div></header>
    <div class="panel final reveal">
      <div class="podium">
        ${won ? picture(r.qualified === 'ioi' ? 'national_team' : 'award', p) : contestScene(def.id, { bg: p.backgroundId, mood: r.gap > 0 ? 'wa' : 'calm', left: 0 })}
        <div>
          <div class="final-score step1">${L('總分', 'Score')} <strong>${r.score}</strong> / ${r.maxScore}</div>
          <div class="final-score step2">${rankLabel}<strong>${r.rank}</strong>${L(` 名（共 ${r.fieldSize} 人）`, ` of ${r.fieldSize}`)}</div>
          <div class="step3">${r.award ? `<div class="gap good">${tr(r.award)}</div>` : ''}${gapLine(r, h)}
          <p>${sel ? L('模擬競試最高分', 'Top mock total') : L('最高分', 'Top')} ${r.topScore}，${L('中位數', 'median')} ${r.median}${r.cutoff !== null && !sel ? `，${L('晉級線', 'cutoff')} ${r.cutoff}` : ''}</p>
          <button class="primary" data-action="c:finish">${L('繼續', 'Continue')}${h.kbd ? h.kbd('↵') : ''}</button></div>
        </div>
      </div>
      <div class="step3">
      ${selectionBlock(sel, h)}
      ${apioNote}
      ${r.review ? `<p class="review">🔍 ${L('賽後檢討', 'Review')}：${esc(tr(r.review))}</p>` : ''}
      ${r.days.map((d, di) => `
        ${r.days.length > 1 ? `<h3>${roundLabel(def, di, L)}</h3>` : ''}
        ${problemTable(d, h, s.days[di]?.detail)}`).join('')}
      </div>
    </div></div>`;
}

/**
 * Shared per-round problem table (final and interim screens). detail (optional):
 * the round's progress, to show your topic guesses next to the true topics.
 */
function problemTable(d, { L, tr, esc }, detail = null) {
  const guesses = (i) => {
    const st = detail?.[i];
    if (!st) return null;
    if (!st.read || !st.belief?.length) return `<span class="muted">${L('沒讀', 'not read')}</span>`;
    const truth = new Set((d.problems[i].topics ?? []).map((t) => t.id).concat(d.problems[i].primary ?? []));
    return st.belief
      .slice(0, 3)
      .map((b) => {
        const hit = truth.has(b.id);
        return `<span class="${hit ? 'good' : 'bad'}">${hit ? '✓' : '✗'} ${esc(tr(TOPIC_BY_ID[b.id] ?? { zh: b.id, en: b.id }))} ${Math.round(b.conf * 100)}%</span>`;
      })
      .join(L('・', ' · '));
  };
  const showGuess = !!detail;
  return `<table>
    <tr><th>#</th><th>${L('題目', 'Problem')}</th><th>${L('主題', 'Topic')}</th>${showGuess ? `<th>${L('你的猜測', 'Your guess')}</th>` : ''}<th class="num">${L('難度', 'Difficulty')}</th><th class="num">${L('得分', 'Score')}</th></tr>
    ${d.problems.map((pr, i) => `<tr><td>${pr.label}</td><td>${esc(tr(pr.name))}</td><td class="topics">${esc(topicNames(pr, L, tr))}</td>${showGuess ? `<td class="guess-vs">${guesses(i) ?? ''}</td>` : ''}<td class="num">${pr.difficulty}</td><td class="num">${d.run.perProblem[i]}</td></tr>`).join('')}
  </table>`;
}

// Between rounds of a staged contest: this round, the running total and an
// estimated standing against the field's running totals.
function renderInterim(state, h) {
  const { L, tr, langButton } = h;
  const s = state.pendingContest;
  const def = CONTESTS[s.contestId];
  const st = roundStanding(s, def);
  const d = s.days[s.days.length - 1];
  const n = s.dayGap;
  return `<div class="page">
    <header class="top"><h1>${tr(def)}　${L(`第 ${st.round} 場結束`, `Round ${st.round} done`)}</h1><div class="row">${langButton()}</div></header>
    <div class="panel final interim">
      <div class="final-score">${L('這一場', 'This round')} <strong>${st.roundScore}</strong> · ${L('累計', 'Total')} <strong>${st.total}</strong> / ${st.maxSoFar}</div>
      <div class="gap">${L(`暫列第 ${st.rank} / ${st.fieldSize} 名左右`, `Roughly rank ${st.rank} / ${st.fieldSize} so far`)}</div>
      ${st.cutoff !== null ? `<p>${L(`目前晉級線約 ${st.cutoff} 分`, `Current cutoff about ${st.cutoff}`)}${st.total >= st.cutoff ? ` · <span class="good">${L('暫時在線上', 'above the line for now')}</span>` : ` · <span class="bad">${L(`還差約 ${st.cutoff - st.total} 分`, `about ${st.cutoff - st.total} short`)}</span>`}</p>` : ''}
      <p class="muted">${s.cohort?.stage === 'toi1'
        ? L(
          `排名只是估計：最後依複選成績排名（${st.rounds} 場模擬競試 80% + 平時成績 20%），前 ${def.qualifies?.topK ?? 12} 名進二階。平時成績看營隊這幾週的練習、動力和狀態。第 ${st.round + 1} 場在 ${n} 週後，這段期間照常過日子。`,
          `The standing is an estimate: the final ranking is the stage-1 score (${st.rounds} mocks 80% + homework & practice 20%), and the top ${def.qualifies?.topK ?? 12} go on. Homework counts your practice, motivation and condition in the camp weeks. Round ${st.round + 1} is in ${n} week${n === 1 ? '' : 's'}; life goes on until then.`,
        )
        : s.cohort?.stage === 'toi2'
          ? L(
            `排名只是模擬競試的估計。國手在 APIO 之後的決選決定：複選 40% + 第二階段 60%（模擬競試 75% + 平時 15% + APIO 10%）。第 ${st.round + 1} 場在 ${n} 週後。`,
            `The standing is a mock-only estimate. The team is picked after APIO: stage 1 40% + stage 2 60% (mocks 75% + homework 15% + APIO 10%). Round ${st.round + 1} is in ${n} week${n === 1 ? '' : 's'}.`,
          )
          : L(
            `排名只是估計：最後依 ${st.rounds} 場的總分排名。第 ${st.round + 1} 場在 ${n} 週後，這段期間照常過日子。`,
            `The standing is an estimate: the final ranking is on the total over ${st.rounds} rounds. Round ${st.round + 1} is in ${n} week${n === 1 ? '' : 's'}; life goes on until then.`,
          )}</p>
      <h3>${roundLabel(def, st.round - 1, L)}</h3>
      ${problemTable(d, h, d.detail)}
      <button class="primary" data-action="c:finish">${L('繼續', 'Continue')}${h.kbd ? h.kbd('↵') : ''}</button>
    </div></div>`;
}

// A day of a same-week multi-day contest (APIO, IOI…) just ended: that day's
// score and table (true topics revealed, as on the interim screen), the running
// total, and a 下一天 button. The next day starts only when it is pressed.
function renderDayEnd(state, h) {
  const { L, tr, langButton } = h;
  const s = state.pendingContest;
  const def = CONTESTS[s.contestId];
  const d = s.days[s.days.length - 1];
  const k = s.days.length; // days done
  const total = s.days.reduce((a, x) => a + x.run.score, 0);
  const maxSoFar = 100 * s.problemsByDay.slice(0, k).reduce((a, ps) => a + ps.length, 0);
  const prev = k > 1 ? s.days.map((x, i) => `${roundLabel(def, i, L)}: ${x.run.score}`).join(' · ') : '';
  return `<div class="page">
    <header class="top"><h1>${tr(def)}　${L(`${roundLabel(def, k - 1, L)} 結束`, `${roundLabel(def, k - 1, L)} done`)}</h1><div class="row">${langButton()}</div></header>
    <div class="panel final interim day-end">
      <div class="final-score">${L('今天', 'Today')} <strong>${d.run.score}</strong> · ${L('累計', 'Total')} <strong>${total}</strong> / ${maxSoFar}</div>
      ${prev ? `<p class="muted">${prev}</p>` : ''}
      <p class="muted">${L(
        `還有 ${s.nDays - k} 天。成績和排名在最後一天結束後公布。`,
        `${s.nDays - k} more day${s.nDays - k === 1 ? '' : 's'} to go. Scores and ranks come out after the last day.`,
      )}</p>
      <h3>${roundLabel(def, k - 1, L)}</h3>
      ${problemTable(d, h, d.detail)}
      <button class="primary" data-action="c:nextday">${L('下一天', 'Next day')}${h.kbd ? h.kbd('↵') : ''}</button>
    </div></div>`;
}

/** Handle a data-action starting with "c:". Returns true if it was a contest action. */
export function handleContestClick(state, action, L = (zh) => zh) {
  if (!action?.startsWith('c:') || !state?.pendingContest) return false;
  const s = state.pendingContest;
  const [, type, a, b] = action.split(':');
  const i = a === undefined ? undefined : Number(a);
  if (isTimeOver(s) && !['open', 'over', 'results'].includes(type)) return true; // the day is over: look, don't touch
  const before = { ...s, days: [...s.days] };
  if (type === 'results') over = null;
  else if (type === 'auto') autoPlayPendingContest(state);
  else if (type === 'over') page = null;
  else if (type === 'nextday') {
    if (s.dayOver) nextContestDay(state);
  }
  else if (type === 'finish') finishPendingContest(state);
  else if (type === 'end') {
    if (typeof confirm === 'function' && !confirm(L('確定要提早結束嗎？', 'End early?'))) return true;
    contestAction(state, { type: 'end' });
  } else if (!s.run && !isTimeOver(s)) return true;
  else if (type === 'open') {
    const shown = isTimeOver(s) ? over.view : s;
    if (!shown.run.problems[i]) return true;
    focusProblem(shown, i);
    page = dayKey(shown);
  } else if (type === 'sel') toggleSelection(s, i, Number(b));
  else if (type === 'read') contestAction(state, i === undefined ? { type: 'read' } : { type: 'read', problem: i });
  else if (type === 'attempt') {
    const v = problemView(s, i);
    const key = selKey(s, i); // before acting: the day may roll over
    const subtasks = v.status === 'idle' ? selectionFor(s, i, v) : undefined;
    if (subtasks && !subtasks.length) return true; // nothing ticked
    contestAction(state, subtasks ? { type, problem: i, subtasks } : { type, problem: i });
    selections.delete(key);
  } else contestAction(state, { type, problem: i });
  if (type !== 'end' && type !== 'auto' && type !== 'finish') keepIfOver(s, before);
  return true;
}
