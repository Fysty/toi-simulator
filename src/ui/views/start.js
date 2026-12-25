// Start screen and ending: the first and last pictures of the story.
import { BACKGROUNDS } from '../../data/backgrounds.ts';
import { CONTESTS } from '../../data/contests.ts';
import { titleScene, portrait, picture } from '../pixel/scenes.js';
import { weekRange } from '../calendarModel.js';
import { ratingChart } from '../rating.js';
import { message } from './main.js';
import { resultsTable } from './drawers.js';

export function renderStart(h, { name, bg }) {
  const { L, tr, esc, kbd } = h;
  return `<div class="page">
    <header class="top"><h1>${L('TOI 模擬器：資訊選手之路', 'TOI Sim: Road to IOI')}</h1><div class="row">${h.langButton()}</div></header>
    <div class="panel start">
      ${titleScene(L('黃昏的學校，頂樓的電腦教室還亮著', 'A school at dusk; the computer room upstairs is still lit'))}
      <p>${L(
        '你是一個剛升上高一的台灣學生。接下來三年，你要在課業、生活和程式競賽之間取捨——區賽、全國賽、TOI 選訓營，最後也許能站上 IOI 的舞台。',
        'You are a Taiwanese student starting 10th grade. Over three years you will juggle school, life, and competitive programming: regional and national contests, the TOI selection camps, and maybe the IOI itself.',
      )}</p>
      <div class="row">
        <label>${L('名字', 'Name')} <input id="name" value="${esc(name ?? L('小明', 'Ming'))}" maxlength="16" /></label>
        <label>${L('種子（可留空）', 'Seed (optional)')} <input id="seed" inputmode="numeric" size="12" /></label>
      </div>
      <h2>${L('你的背景', 'Your background')}</h2>
      <div class="bg-cards">
        ${BACKGROUNDS.map((b) => `<button class="bg-card ${b.id === bg ? 'selected' : ''}" data-bg="${b.id}" aria-pressed="${b.id === bg}">
          ${portrait(b.id, b.id === bg ? 'happy' : 'normal')}<span><strong>${tr(b)}</strong><span class="bg-desc">${tr(b.desc)}</span></span></button>`).join('')}
      </div>
      <button class="primary" data-action="start">${L('開始高中生活', 'Start high school')}${kbd('↵')}</button>
    </div></div>`;
}

const MOMENTS = new Set(['burnout', 'cut', 'award', 'qualify', 'national_team', 'gsat', 'training_invite', 'comeback', 'lounge']);

export function renderEnding(state, h) {
  const { L, tr, esc } = h;
  const p = state.player;
  const e = state.ending;
  const moments = state.log.flatMap((w) => w.messages.filter((m) => MOMENTS.has(m.art)).map((m) => ({ w: w.week, m })));
  return `<div class="page">
    <header class="top"><h1>${L('結局', 'Ending')}：${tr(e)}</h1><div class="row">${h.historyButton()}${h.langButton()}</div></header>
    <div class="panel ending">
      <div class="ending-top">${picture('graduation', p, L('畢業照', 'Graduation photo'))}
        <div><h2>${esc(p.name)}</h2><p class="ending-text">${tr(e.desc)}</p>
        <p>APCS：${p.apcs ? `${p.apcs.conceptLevel} / ${p.apcs.implLevel}` : '—'}　${L('學測', 'GSAT')}：${p.gsat ?? '—'}　Rating：${p.rating ?? '—'}</p>
        <button class="primary" data-action="reset">${L('再玩一次', 'Play again')}${h.kbd('↵')}</button></div></div>
      ${p.awards.length ? `<h2>${L('獎狀牆', 'Awards')}</h2><div class="wall">${p.awards.map((a) => `<div class="cert ${a.tier}"><b>${tr(a)}</b><span>${tr(CONTESTS[a.contestId])}</span><span>${L(`高${'一二三'[a.year]}`, `Grade ${10 + a.year}`)}</span></div>`).join('')}</div>` : ''}
      ${moments.length ? `<h2>${L('重要時刻', 'Moments')}</h2><ol class="moments">${moments.map(({ w, m }) => `<li><span class="when">${weekRange(w)}</span>${message(m, h)}</li>`).join('')}</ol>` : ''}
      ${(p.ratingHistory ?? []).length ? `<h2>Rating</h2>${ratingChart(p.ratingHistory, h)}` : ''}
      <h2>${L('三年的成績', 'Three years in review')}</h2>${resultsTable(state, h)}
    </div></div>`;
}
