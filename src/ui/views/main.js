// The main screen: you (left), this week's timetable (middle), what is coming
// and the journal (right). Rendering only; actions go through app.js dispatch().
import { slotsFor } from '../../core/game.js';
import { CONTESTS } from '../../data/contests.js';
import { roundLabel } from '../contestView.js';
import { ACTIVITIES, isAvailable } from '../../core/activities.js';
import { weekInfo } from '../../core/calendar.js';
import { TOPICS } from '../../data/topics.js';
import {
  calendarEvents, schoolBreaks, timedBlocks, routineBlocks, decorBlocks, slotTimes, dateOf, weekRange, DAY_START, DAY_END, DAY_NAMES,
} from '../calendarModel.js';
import { icon, artIcon } from '../pixel/icons.js';
import { roomScene, contestScene, picture, moodOf } from '../pixel/scenes.js';
import { sparkline, titleOf } from '../rating.js';

// Colour group of each activity: coding, contests, school, rest.
const GROUP = {
  judge: 'code', book: 'code', upsolve: 'code', stresstest: 'code', club: 'code', training: 'code',
  virtual: 'contest', study: 'school', cram: 'school', project: 'school', rest: 'rest', games: 'rest', sports: 'rest',
};
export const groupOf = (id) => GROUP[id] ?? 'code';

export function statRow(label, value, { warn = false, delta = 0, upIsBad = false } = {}) {
  const pct = Math.max(0, Math.min(100, value));
  const d = Math.round(delta);
  const tag = d ? `<em class="${d > 0 !== upIsBad ? 'good' : 'bad'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</em>` : '<em></em>';
  return `<div class="stat"><span>${label}</span><span class="bar ${warn ? 'warn' : ''}"><i style="width:${pct}%"></i></span>
    <span class="num">${Math.round(value)}</span>${tag}</div>`;
}

const MOOD = {
  normal: ['普通的一天', 'An ordinary day'],
  happy: ['狀態很好！', 'Feeling great!'],
  tired: ['好累⋯⋯', 'So tired...'],
  worried: ['壓力好大', 'Under pressure'],
  burnout: ['燃燒殆盡', 'Burned out'],
};

// Always visible: 9 topics (click to focus) and the two contest skills.
function skillList(now, h, delta, focus) {
  const { L, tr } = h;
  const topic = (t) => `<button class="skill ${t.id === focus ? 'on' : ''}" title="${tr(t)}" data-action="focus:${t.id}" aria-pressed="${t.id === focus}">${statRow(tr(t), now.skills[t.id], { delta: delta.skills?.[t.id] })}</button>`;
  const craft = (label, value, d) => `<div class="skill">${statRow(label, value, { delta: d })}</div>`;
  return `<div class="skills"><h2>${L('能力', 'Skills')} <small>${L('點主題換專注', 'click a topic to focus')} <span class="key-hint">${h.kbd('⇧↑')}${h.kbd('⇧↓')}</span></small></h2>
    ${TOPICS.map(topic).join('')}
    <hr>${craft(L('手速', 'Speed'), now.speed, delta.speed)}${craft(L('除錯', 'Debugging'), now.debug, delta.debug)}</div>`;
}

function youPanel(state, h, { now, delta, focus }) {
  const { L } = h;
  const p = state.player;
  const last = state.log.at(-1);
  const art = last?.messages.some((m) => m.art === 'typhoon') ? 'typhoon' : null;
  const mood = L(...MOOD[moodOf(p)]);
  const hist = p.ratingHistory ?? [];
  const title = p.rating === null ? null : titleOf(p.rating);
  return `<section class="you panel">
    <div class="room">${roomScene(p, { month: weekInfo(last ? last.week : 0).month, art, label: h.esc(mood) })}<span class="mood">${mood}</span></div>
    ${statRow(L('體力', 'Energy'), now.energy, { warn: p.energy < 25, delta: delta.energy })}
    ${statRow(L('壓力', 'Stress'), now.stress, { warn: p.stress > 75, delta: delta.stress, upIsBad: true })}
    ${statRow(L('動力', 'Motivation'), now.motivation, { delta: delta.motivation })}
    ${statRow(L('在校成績', 'Grades'), now.grades, { warn: p.grades < 60, delta: delta.grades })}
    ${skillList(now, h, delta, focus)}
    <div class="apcs-line">APCS ${p.apcs
      ? `<span>${L('觀念', 'Concept')} <strong>${p.apcs.conceptLevel}</strong></span><span>${L('實作', 'Implementation')} <strong>${p.apcs.implLevel}</strong></span>`
      : `<small>${L('還沒考', 'Not taken yet')}</small>`}</div>
    <button class="rating-box" data-action="drawer:rating">
      <span>Rating <strong class="${title?.cls ?? ''}">${p.rating ?? '—'}</strong><small>${title ? title.name : L('還沒打過線上比賽', 'No online contest yet')}</small>${h.kbd('G')}</span>
      ${sparkline(hist)}
    </button>
  </section>`;
}

const pos = (b) => {
  const span = DAY_END - DAY_START;
  return `--d:${b.day};top:${(((b.from - DAY_START) / span) * 100).toFixed(2)}%;height:${(((b.to - b.from) / span) * 100).toFixed(2)}%`;
};
const clock = (x) => `${Math.floor(x)}:${x % 1 ? '30' : '00'}`;

function timetable(state, h, week, times, plan, slot) {
  const { L, tr, lang } = h;
  const days = DAY_NAMES[lang].map((name, d) => {
    const { m, d: dd } = dateOf(state.week, d);
    return `<div class="tt-day ${d > 4 ? 'weekend' : ''}">${name}<b>${m}/${dd}</b></div>`;
  });
  const allDay = week.filter((e) => !e.hours);
  const bars = allDay
    .map((e, i) => `<div class="ev ${e.kind} ${e.eligible ? '' : 'locked'}" style="grid-column:${e.from + 1}/${e.to + 2};grid-row:${i + 1}">${tr(e.campName)}${e.eligible ? '' : ` <small>${lockText(e, L)}</small>`}</div>`)
    .join('');
  const static_ = [...routineBlocks(state.week, week), ...decorBlocks(state, week)]
    .map((b) => `<div class="blk ${b.kind}" style="${pos(b)}"><span>${tr(b.name)}</span></div>`)
    .join('');
  const timed = timedBlocks(week)
    .map(({ event: e, name, ...at }) => `<div class="blk event ${e.kind} ${e.eligible ? '' : 'locked'}" style="${pos(at)}">
      <span>${icon(e.kind === 'apcs' ? 'exam' : 'contest')}${tr(name)}${e.eligible ? '' : `<small>${lockText(e, L)}</small>`}</span></div>`)
    .join('');
  const slots = times
    .map((t, i) => `<button class="blk slot ${groupOf(plan[i])} ${i === slot ? 'on' : ''}" data-action="slot:${i}" data-act="${plan[i]}" aria-pressed="${i === slot}" style="${pos(t)};--i:${i}" title="${L(`時段 ${i + 1}`, `Slot ${i + 1}`)} ${clock(t.from)}–${clock(t.to)}">
      ${icon(plan[i])}<span>${tr(ACTIVITIES[plan[i]])}</span><kbd>${i + 1}</kbd></button>`)
    .join('');
  const hours = [8, 10, 12, 14, 16, 18, 20, 22]
    .map((x) => `<span style="top:${(((x - DAY_START) / (DAY_END - DAY_START)) * 100).toFixed(2)}%">${x}</span>`)
    .join('');
  return `<div class="tt">
    <div class="tt-head"><div></div>${days.join('')}</div>
    ${bars ? `<div class="tt-all">${bars}</div>` : ''}
    <div class="tt-body"><div class="tt-hours">${hours}</div><div class="tt-grid">${static_}${timed}${slots}</div></div>
  </div>`;
}

const lockText = (e, L) => (e.skipped ? L('免考', 'exempt') : L('尚無資格', 'not qualified'));

function planner(state, h, events, ui) {
  const { L, tr, kbd } = h;
  const p = state.player;
  const { plan, slot, focus } = ui;
  const cur = ACTIVITIES[plan[slot]];
  const week = events.filter((e) => e.week === state.week);
  const times = slotTimes(state, week);
  // The same slots as on the timetable, in one row right above the activities.
  const row = times
    .map((t, i) => `<button class="pslot slot ${groupOf(plan[i])} ${i === slot ? 'on' : ''}" data-action="slot:${i}" aria-pressed="${i === slot}" style="--i:${i}">
      <span class="ps-when">${kbd(i + 1)} ${L('週', '')}${DAY_NAMES[h.lang][t.day]} ${clock(t.from)}</span>${icon(plan[i])}<span>${tr(ACTIVITIES[plan[i]])}</span></button>`)
    .join('');
  const palette = Object.entries(ACTIVITIES)
    .filter(([id]) => isAvailable(p, id))
    .map(([id, a]) => `<button class="act ${groupOf(id)} ${id === plan[slot] ? 'on' : ''}" data-action="pick:${id}" aria-pressed="${id === plan[slot]}" title="${h.esc(tr(a.desc))}">${icon(id)}<span>${tr(a)}</span></button>`)
    .join('');
  return `<section class="plan panel ${ui.timetable ? 'show-tt' : ''}">
    <button class="tt-toggle" data-action="timetable" aria-expanded="${ui.timetable}">${ui.timetable ? L('收起時間表', 'Hide the timetable') : L('看時間表', 'Show the timetable')}</button>
    ${timetable(state, h, week, times, plan, slot)}
    ${p.flags.burnout > 0 ? `<p class="bad burn">${L('你燃燒殆盡了，這週不管排什麼都只能休息。', 'You are burned out: whatever you plan, this week is rest.')}</p>` : ''}
    <div class="picker">
      <div class="slot-row" style="--n:${times.length}">${row}</div>
      <div class="palette">${palette}</div>
      <p class="pick-desc"><strong>${tr(cur)}</strong>　${tr(cur.desc)}</p>
    </div>
    <div class="plan-foot">
      <label>${L('專注主題', 'Focus topic')} <select data-action="focus">
        ${TOPICS.map((t) => `<option value="${t.id}" ${t.id === focus ? 'selected' : ''}>${tr(t)}</option>`).join('')}
      </select></label>
      <span class="muted small key-hint">${L(`${kbd('1')}–${kbd(slotsFor(state))} 選時段　${kbd('←')}${kbd('↑')}${kbd('↓')}${kbd('→')} 換活動`, `${kbd('1')}–${kbd(slotsFor(state))} slot  ${kbd('←')}${kbd('↑')}${kbd('↓')}${kbd('→')} activity`)}</span>
      <button class="primary" data-action="next">${L('過完這週', 'Play the week')}${kbd('↵')}</button>
    </div>
  </section>`;
}

// Instead of the plan: a contest waiting to be entered, or the game's end, each
// behind its own button, so this week's journal can be read first.
function banner(state, h) {
  const { L, tr, kbd } = h;
  const p = state.player;
  const s = state.pendingContest;
  if (!s) {
    return `<section class="plan panel banner">${picture('graduation', p)}
      <h2>${L('高中三年結束了', 'High school is over')}</h2>
      <p>${L('最後一週的事都寫在週記裡。', 'The last week is in the journal.')}</p>
      <button class="primary" data-action="ending">${L('看結局', 'See the ending')}${kbd('↵')}</button></section>`;
  }
  const def = CONTESTS[s.contestId];
  const round = s.staged && s.nDays > 1 ? L(roundLabel(def, s.day, L), `, ${roundLabel(def, s.day, L)}`) : '';
  return `<section class="plan panel banner">${contestScene(s.contestId, { bg: p.backgroundId, mood: p.stress > 70 ? 'worried' : 'calm' })}
    <h2>${L(`${tr(def)}${round}開始了`, `The ${tr(def)}${round} begins`)}</h2>
    <p>${L('先看看週記，這週發生了什麼事。準備好就進場。', 'Look over the journal first, then go in when you are ready.')}</p>
    <button class="primary" data-action="enter">${L('進入比賽', 'Enter the contest')}${kbd('↵')}</button></section>`;
}

// `week` is the week on the header; before a contest state.week is already the next one.
function comingUp(state, h, events, week) {
  const { L, tr, lang } = h;
  const next = events.filter((e) => e.week >= state.week && e.week < state.week + 14 && e.kind !== 'flavor').slice(0, 4);
  const when = (e) => {
    const n = e.week - week;
    const day = DAY_NAMES[lang][e.on];
    if (n === 0) return L(`本週${day}`, `This ${day}`);
    return n === 1 ? L(`下週${day}`, `Next ${day}`) : L(`${n} 週後`, `${n} weeks`);
  };
  const { now, next: later } = schoolBreaks(week);
  const md = (w, day) => { const x = dateOf(w, day); return `${x.m}/${x.d}`; };
  const left = now && now.to - week + 1; // counting this week
  const breaks = [
    now && [left === 1 ? L('最後一週', 'Last week') : L(`剩 ${left} 週`, `${left} wk left`), now, L(`到 ${md(now.to, 6)}`, `until ${md(now.to, 6)}`)],
    later && [when({ week: later.from, on: 0 }), later, `${md(later.from, 0)} – ${md(later.to, 6)}`],
  ].filter(Boolean);
  return `<section class="soon panel"><h2>${L('接下來', 'Coming up')}</h2><ul class="plain">
    ${next.map((e) => `<li class="${e.week === week ? 'now' : ''} ${e.eligible ? '' : 'muted'}"><i class="dot ${e.kind}"></i><span>${when(e)}</span><b>${tr(e.name)}</b>${e.eligible ? '' : `<small>${lockText(e, L)}</small>`}</li>`).join('') || `<li class="muted">${L('近期沒有大事。', 'Nothing big coming up.')}</li>`}
  </ul><ul class="plain breaks">
    ${breaks.map(([time, b, dates]) => `<li><i class="dot rest"></i><span>${time}</span><b>${tr(b)}</b><small>${dates}</small></li>`).join('')}
  </ul></section>`;
}

// ---------- journal ----------
const BIG = new Set(['burnout', 'cut', 'award', 'qualify', 'national_team', 'gsat', 'training_invite']);
export function message(m, { tr, esc }, isNew = false) {
  const id = artIcon(m.art);
  // The picture replaces the emoji the text starts with.
  const text = id ? tr(m).replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '') : tr(m);
  return `<div class="msg ${m.tone} ${isNew ? 'new' : ''}">${id ? icon(id) : ''}<span>${esc(text)}</span></div>`;
}
// Messages of the latest week from number `newFrom` on are written in as you watch.
function journal(state, h, newFrom) {
  const { L } = h;
  const weeks = state.log.slice(-26).reverse();
  const body = weeks
    .map((w, i) => `<article class="log-week ${i === 0 ? 'latest' : ''} ${w.messages.some((m) => BIG.has(m.art)) ? 'big' : ''}"><div class="when">${weekRange(w.week)}</div>
      ${w.messages.map((m, k) => message(m, h, i === 0 && k >= newFrom)).join('') || `<div class="muted">${L('平凡的一週。', 'An uneventful week.')}</div>`}</article>`)
    .join('');
  return `<section class="journal panel"><h2>${L('週記', 'Journal')}</h2><div class="pages" data-scroll="journal">
    ${body || `<p>${L('開學前的暑假。桌上只有一台電腦，和還沒寫過幾行的程式。先排好這週的計畫吧！', 'Summer before high school. A desk, a computer, and barely a line of code written. Plan your first week!')}</p>`}
  </div></section>`;
}

export function renderMain(state, h, ui) {
  const { L, esc } = h;
  const p = state.player;
  // Before a contest or the ending, the date is still the week that just played.
  const waiting = !!(state.pendingContest || state.ending);
  const week = waiting ? state.week - 1 : state.week;
  const info = weekInfo(week);
  const events = calendarEvents(state);
  const grade = L(`高${'一二三'[info.grade - 10]}`, `Grade ${info.grade}`);
  return `<div class="main-screen ${waiting ? 'waiting' : ''}">
    <header class="top">
      <div class="who"><h1>${esc(p.name)}</h1><span class="date">${grade}　${weekRange(week)}</span>
        ${info.vacation ? `<span class="tag">${L('放假中', 'On break')}</span>` : ''}
        <span class="muted small">${L(`第 ${week + 1} / 156 週`, `Week ${week + 1} of 156`)}</span></div>
      <nav class="row">
        ${h.historyButton()}${h.langButton()}<button data-action="reset">${L('重新開始', 'New game')}</button>
      </nav>
    </header>
    <main class="desk">
      ${youPanel(state, h, ui)}
      ${waiting ? banner(state, h) : planner(state, h, events, ui)}
      <div class="side">${comingUp(state, h, events, week)}${journal(state, h, ui.newFrom)}</div>
    </main>
  </div>`;
}
