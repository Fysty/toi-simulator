// Panels opened from the main screen: month calendar and rating graph;
// and the event card shown at big moments.
import { weekInfo } from '../../core/calendar.js';
import { CONTESTS, contestName } from '../../data/contests.js';
import { gapLine, selectionBlock } from '../contestView.js';
import { calendarEvents, dateOf, monthWeeks, monthOffset, MONTHS, DAY_NAMES } from '../calendarModel.js';
import { picture } from '../pixel/scenes.js';
import { ratingChart, titleOf } from '../rating.js';
import { lockText } from './main.js';

// ---------- calendar ----------
function calendar(state, h, ui) {
  const { L, tr, lang } = h;
  const offset = Math.max(0, Math.min(MONTHS - 1, ui.month ?? monthOffset(state.week)));
  const { y, m, weeks } = monthWeeks(offset);
  const events = calendarEvents(state);
  const rows = weeks.map((w) => {
    const list = events.filter((e) => e.week === w);
    const days = Array.from({ length: 7 }, (_, d) => {
      const x = dateOf(w, d);
      return `<div class="day ${x.m === m ? '' : 'other'} ${d > 4 ? 'weekend' : ''}" style="grid-column:${d + 1}">${x.d === 1 ? `${x.m}/${x.d}` : x.d}</div>`;
    }).join('');
    const bars = list
      .map((e, i) => {
        const r = e.result;
        const res = r ? ` <b>${L(`第 ${r.rank} 名`, `#${r.rank}`)}${r.award ? ` ${tr(r.award)}` : ''}</b>` : '';
        return `<div class="ev ${e.kind} ${e.eligible ? '' : 'locked'}" style="grid-column:${e.from + 1}/${e.to + 2};grid-row:${i + 2}">${tr(e.name)}${res}${e.eligible ? '' : ` <small>${lockText(e, L)}</small>`}</div>`;
      })
      .join('');
    return `<div class="cal-week ${w === state.week ? 'now' : ''} ${w < state.week ? 'past' : ''} ${weekInfo(w).vacation ? 'vac' : ''}">${days}${bars}</div>`;
  });
  const title = L(`${y} 年 ${m} 月`, `${new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en', { month: 'long', timeZone: 'UTC' })} ${y}`);
  const key = [['exam', '考試', 'Exam'], ['apcs', 'APCS', 'APCS'], ['contest', '比賽', 'Contest'], ['camp', '營隊', 'Camp'], ['flavor', '節日', 'Holiday']];
  return `<div class="cal-nav"><button data-action="month:-1" ${offset === 0 ? 'disabled' : ''} aria-label="${L('上個月', 'Previous month')}">‹</button><h3>${title}</h3>
      <button data-action="month:1" ${offset === MONTHS - 1 ? 'disabled' : ''} aria-label="${L('下個月', 'Next month')}">›</button><button data-action="month:0">${L('回到本週', 'This week')}</button>
      <span class="legend">${key.map(([k, zh, en]) => `<span><i class="dot ${k}"></i>${L(zh, en)}</span>`).join('')}</span></div>
    <div class="cal"><div class="cal-head">${DAY_NAMES[lang].map((d) => `<div>${d}</div>`).join('')}</div>${rows.join('')}</div>
    <p class="muted small">${L('虛線框：目前還沒有資格的比賽。淺色底：放假。', 'Dashed: contests you have not qualified for. Tinted weeks: school break.')}</p>`;
}

// ---------- rating ----------
function rating(state, h) {
  const p = state.player;
  const title = p.rating === null ? null : titleOf(p.rating);
  return `${title ? `<h3><strong class="${title.cls}">${p.rating} ${title.name}</strong></h3>` : ''}${ratingChart(p.ratingHistory ?? [], h)}`;
}

// Every contest played, one line each (ending screen).
export function resultsTable(state, { L, tr }) {
  return `<table>
    <tr><th>${L('比賽', 'Contest')}</th><th>${L('年級', 'Grade')}</th><th class="num">${L('分數', 'Score')}</th><th class="num">${L('排名', 'Rank')}</th><th>${L('結果', 'Result')}</th></tr>
    ${state.results.map((r) => `<tr><td>${tr(contestName(r.contestId))}</td><td>${10 + r.year}</td>
      <td class="num">${r.score}/${r.maxScore}</td><td class="num">${r.rank}/${r.fieldSize}</td>
      <td>${r.award ? tr(r.award) : ''}${r.qualified ? ` ${L('晉級', 'to')} ${tr(CONTESTS[r.qualified])}` : ''}</td></tr>`).join('')}
  </table>`;
}

const DRAWERS = {
  calendar: { zh: '月曆', en: 'Calendar', body: calendar },
  rating: { zh: 'Rating', en: 'Rating', body: rating },
};
export const isDrawer = (id) => Object.hasOwn(DRAWERS, id);

export function renderDrawer(state, h, ui) {
  const d = DRAWERS[ui.drawer];
  if (!d) return '';
  const name = h.tr(d);
  return `<div class="backdrop" data-action="close"></div>
    <div class="drawer panel ${ui.drawer}" role="dialog" aria-label="${name}">
      <div class="drawer-head"><h2>${name}</h2><button data-action="close">${h.L('關閉', 'Close')}${h.kbd('Esc')}</button></div>
      <div class="drawer-body" data-scroll="drawer">${d.body(state, h, ui)}</div></div>`;
}

// ---------- event cards ----------
const CARDS = {
  toi_final: ['📋 TOI 決選', '📋 TOI Final Selection'],
  burnout: ['燃燒殆盡', 'Burned out'],
  cut: ['名單上沒有你', 'Not on the list'],
  national_team: ['國手！', 'You made the national team!'],
  training_invite: ['培訓班的邀請', 'An invitation'],
  gsat: ['學測放榜', 'GSAT results'],
  rank_up: ['升上新稱號', 'New title'],
};
export const isCard = (art) => Object.hasOwn(CARDS, art);
export function renderCard(card, state, h) {
  const { L, tr, esc } = h;
  const name = L(...CARDS[card.art]);
  const final = card.art === 'toi_final' && state.results.findLast((r) => r.contestId === 'toiFinal');
  if (final) {
    return `<div class="backdrop" data-action="card"></div>
    <div class="moment wide panel" role="dialog" aria-label="${esc(name)}"><h2>${name}</h2>${gapLine(final, h)}${selectionBlock(final.selection, h)}
      <button class="primary" data-action="card">${L('繼續', 'Continue')}${h.kbd('↵')}</button></div>`;
  }
  const text = tr(card).replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '');
  return `<div class="backdrop" data-action="card"></div>
    <div class="moment panel" role="dialog" aria-label="${esc(name)}">${picture(card.art, state.player)}
      <h2>${name}</h2><p>${esc(text)}</p><button class="primary" data-action="card">${L('繼續', 'Continue')}${h.kbd('↵')}</button></div>`;
}
