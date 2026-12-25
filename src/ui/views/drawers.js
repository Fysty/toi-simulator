// The rating graph, opened from the main screen, and the event card shown at big moments.
import { CONTESTS, contestName } from '../../data/contests.ts';
import { gapLine, selectionBlock } from '../contestView.js';
import { picture } from '../pixel/scenes.js';
import { ratingChart, titleOf } from '../rating.js';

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
      <div class="drawer-body" data-scroll="drawer">${d.body(state, h)}</div></div>`;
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
