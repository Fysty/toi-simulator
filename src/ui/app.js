// Minimal DOM UI. All game rules live in src/core; this file only renders
// state and turns clicks into advanceWeek() calls.
import { newGame, advanceWeek, slotsFor, upcomingEvents, SAVE_VERSION } from '../core/game.js';
import { ACTIVITIES, isAvailable } from '../core/activities.js';
import { weekInfo } from '../core/calendar.js';
import { TOPICS } from '../data/topics.js';
import { BACKGROUNDS } from '../data/backgrounds.js';
import { CONTESTS } from '../data/contests.js';
import { renderContestView, handleContestClick, formatEvent, gapLine, roundLabel, topicNames } from './contestView.js';

const SAVE_KEY = 'toi-sim-save';
const LANG_KEY = 'toi-sim-lang';
const DEFAULT_PLAN = ['judge', 'judge', 'virtual', 'rest', 'book', 'rest'];

const app = document.getElementById('app');
let lang = localStorage.getItem(LANG_KEY) ?? 'zh';
let state = loadGame();
let plan = [];
let focus = 'impl';
let selectedBg = 'ordinary';

const tr = (o) => (o == null ? '' : typeof o === 'string' ? o : (o[lang] ?? o.zh));
const L = (zh, en) => (lang === 'zh' ? zh : en);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    return s && s.version === SAVE_VERSION ? s : null;
  } catch {
    return null;
  }
}
const saveGame = () => localStorage.setItem(SAVE_KEY, JSON.stringify(state));

function render() {
  if (!state) return renderStart();
  if (state.pendingContest) {
    app.innerHTML = renderContestView(state, { L, tr, esc, langButton });
    return;
  }
  if (state.ending) return renderEnding();
  renderGame();
}

function langButton() {
  return `<button data-action="lang">${lang === 'zh' ? 'English' : '中文'}</button>`;
}

// ---------- start screen ----------
function renderStart() {
  app.innerHTML = `
    <header class="top">
      <h1>${L('TOI 模擬器：資訊選手之路', 'TOI Sim: Road to IOI')}</h1>
      ${langButton()}
    </header>
    <div class="panel">
      <p>${L(
        '你是一個剛升上高一的台灣學生。接下來三年，你要在課業、生活和程式競賽之間取捨——區賽、全國賽、TOI 選訓營，最後也許能站上 IOI 的舞台。',
        'You are a Taiwanese student starting 10th grade. Over three years you will juggle school, life, and competitive programming: regional and national contests, the TOI selection camps, and maybe the IOI itself.',
      )}</p>
      <div class="row">
        <label>${L('名字', 'Name')} <input id="name" value="${esc(L('小明', 'Ming'))}" maxlength="16" /></label>
        <label>${L('種子（可留空）', 'Seed (optional)')} <input id="seed" inputmode="numeric" size="12" /></label>
      </div>
      <h2 style="margin-top:14px">${L('你的背景', 'Your background')}</h2>
      <div class="bg-cards">
        ${BACKGROUNDS.map(
          (b) => `<div class="bg-card ${b.id === selectedBg ? 'selected' : ''}" data-bg="${b.id}">
            <strong>${tr(b)}</strong><p>${tr(b.desc)}</p></div>`,
        ).join('')}
      </div>
      <button class="primary" data-action="start">${L('開始高中生活', 'Start high school')}</button>
    </div>`;
}

// ---------- main screen ----------
function statRow(label, value, max = 100, warn = false) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return `<div class="stat"><span>${label}</span>
    <span class="bar ${warn ? 'warn' : ''}"><i style="width:${pct}%"></i></span>
    <span class="num">${Math.round(value)}</span></div>`;
}

function renderGame() {
  const p = state.player;
  const info = weekInfo(state.week);
  const n = slotsFor(state);
  if (plan.length !== n) plan = DEFAULT_PLAN.slice(0, n);
  plan = plan.map((id) => (isAvailable(p, id) ? id : 'rest'));

  const quals = p.qualifications.map((q) => {
    const [id, y] = q.split('@');
    return `<span class="tag">${tr(CONTESTS[id])} (${L(`高${'一二三'[y]}`, `G${10 + Number(y)}`)})</span>`;
  });
  const upcoming = upcomingEvents(state, 12);

  app.innerHTML = `
    <header class="top">
      <div>
        <h1>${esc(p.name)} · ${tr(info.label)}</h1>
        <span class="muted">${L('第', 'Week ')}${state.week + 1}${L(' / 156 週', ' of 156')}</span>
      </div>
      <div class="row">${langButton()}<button data-action="reset">${L('重新開始', 'New game')}</button></div>
    </header>
    <div class="grid">
      <aside>
        <div class="panel">
          <h2>${L('狀態', 'Status')}</h2>
          ${statRow(L('體力', 'Energy'), p.energy, 100, p.energy < 25)}
          ${statRow(L('壓力', 'Stress'), p.stress, 100, p.stress > 75)}
          ${statRow(L('動力', 'Motivation'), p.motivation)}
          ${statRow(L('在校成績', 'Grades'), p.grades, 100, p.grades < 60)}
          ${statRow(L('手速', 'Speed'), p.speed)}
          ${statRow(L('除錯', 'Debugging'), p.debug)}
          <div class="stat"><span>Rating</span><span></span><span class="num">${p.rating ?? '—'}</span></div>
        </div>
        <div class="panel">
          <h2>${L('演算法能力', 'Algorithm skills')}</h2>
          ${TOPICS.map((t) => statRow(tr(t), p.skills[t.id])).join('')}
        </div>
        <div class="panel">
          <h2>${L('紀錄', 'Record')}</h2>
          <div>APCS：${p.apcs ? L(`觀念 ${p.apcs.conceptLevel} / 實作 ${p.apcs.implLevel}`, `concept ${p.apcs.conceptLevel} / impl ${p.apcs.implLevel}`) : '—'}</div>
          ${p.gsat !== null ? `<div>${L('學測', 'GSAT')}：${p.gsat} / 60</div>` : ''}
          <div>${p.awards.map((a) => `<span class="tag">🏅 ${tr(a)}</span>`).join('')}</div>
          <div>${quals.join('')}</div>
        </div>
      </aside>
      <main>
        <div class="panel">
          <h2>${L('本週計畫', 'This week’s plan')} <span class="muted">（${n} ${L('個時段', 'slots')}${info.vacation ? L('，放假中', ', on break') : ''}）</span></h2>
          ${p.flags.burnout > 0 ? `<p class="bad">${L('你燃燒殆盡了，這週只能休息。', 'You are burned out; this week is rest only.')}</p>` : ''}
          <div class="slots">
            ${plan.map((id, i) => `<div class="slot">
              <label>${L(`時段 ${i + 1}`, `Slot ${i + 1}`)}</label>
              <select data-slot="${i}">
                ${Object.entries(ACTIVITIES)
                  .filter(([aid]) => isAvailable(p, aid))
                  .map(([aid, a]) => `<option value="${aid}" ${aid === id ? 'selected' : ''}>${tr(a)}</option>`)
                  .join('')}
              </select>
              <div class="desc">${tr(ACTIVITIES[id].desc)}</div>
            </div>`).join('')}
          </div>
          <div class="row">
            <label>${L('專注主題', 'Focus topic')}
              <select data-action="focus">
                ${TOPICS.map((t) => `<option value="${t.id}" ${t.id === focus ? 'selected' : ''}>${tr(t)}</option>`).join('')}
              </select>
            </label>
            <button class="primary" data-action="next">${L('過完這週 →', 'Play week →')}</button>
          </div>
        </div>
        ${renderLastContest()}
        <div class="panel">
          <h2>${L('近期行事曆', 'Coming up')}</h2>
          <ul class="plain">
            ${upcoming.length
              ? upcoming.map((u) => `<li>${u.inWeeks === 0 ? L('<strong>本週</strong>', '<strong>This week</strong>') : L(`${u.inWeeks} 週後`, `in ${u.inWeeks} wk`)}
                  · ${tr(u.name)} ${u.ev.type === 'contest' && !u.eligible ? `<span class="muted">${L('（尚無資格）', '(not qualified)')}</span>` : ''}</li>`).join('')
              : `<li class="muted">${L('近期沒有大事。', 'Nothing big coming up.')}</li>`}
          </ul>
        </div>
        <div class="panel">
          <h2>${L('週記', 'Journal')}</h2>
          ${renderLog()}
        </div>
      </main>
    </div>`;
}

function renderLog() {
  const recent = state.log.slice(-8).reverse();
  if (!recent.length) return `<p class="muted">${L('開學前的暑假。先排好這週的計畫吧！', 'Summer before school. Plan your first week!')}</p>`;
  return recent
    .map((w) => `<div class="log-week"><div class="when">${tr(w.label)}</div>
      ${w.messages.length ? w.messages.map((m) => `<div class="${m.tone}">${esc(tr(m))}</div>`).join('') : `<div class="muted">${L('平凡的一週。', 'An uneventful week.')}</div>`}
    </div>`)
    .join('');
}

function renderLastContest() {
  const r = state.lastContest;
  if (!r || r.week !== state.week - 1) return '';
  const def = CONTESTS[r.contestId];
  return `<div class="panel">
    <h2>🏁 ${tr(def)}</h2>
    <p>${L('總分', 'Score')} <strong>${r.score}</strong> / ${r.maxScore} ·
       ${L('排名', 'Rank')} <strong>${r.rank}</strong> / ${r.fieldSize} ·
       ${L('最高分', 'Top')} ${r.topScore} · ${L('中位數', 'Median')} ${r.median}
       ${r.cutoff !== null ? ` · ${L('晉級線', 'Cutoff')} ${r.cutoff}` : ''}</p>
    ${gapLine(r, { L, tr })}
    ${r.review ? `<p class="review">🔍 ${L('賽後檢討', 'Review')}：${esc(tr(r.review))}</p>` : ''}
    ${r.days.map((d, di) => `
      ${r.days.length > 1 ? `<h3>${roundLabel(def, di, L)}</h3>` : ''}
      <table>
        <tr><th>#</th><th>${L('題目', 'Problem')}</th><th>${L('主題', 'Topic')}</th><th>${L('子任務', 'Subtasks')}</th><th class="num">${L('得分', 'Score')}</th></tr>
        ${d.problems.map((pr, i) => `<tr><td>${esc(pr.label)}</td><td>${esc(tr(pr.name))}</td><td class="topics">${esc(topicNames(pr, L, tr))}</td>
          <td class="muted">${pr.subtasks.join(' + ')}</td><td class="num">${d.run.perProblem[i]}</td></tr>`).join('')}
      </table>
      <div class="timeline">${d.run.events.map((e) => {
        const { text, cls } = formatEvent(e, d.problems, L, tr);
        return `<div class="${cls}">${esc(text)}</div>`;
      }).join('') || `<div class="muted">${L('整場都沒有進展⋯⋯', 'No progress the whole contest...')}</div>`}</div>`).join('')}
  </div>`;
}

function renderEnding() {
  const p = state.player;
  const e = state.ending;
  app.innerHTML = `
    <header class="top"><h1>${L('結局', 'Ending')}：${tr(e)}</h1>${langButton()}</header>
    <div class="panel">
      <p>${tr(e.desc)}</p>
      <h2>${L('三年的成績', 'Three years in review')}</h2>
      <table>
        <tr><th>${L('比賽', 'Contest')}</th><th>${L('年級', 'Grade')}</th><th class="num">${L('分數', 'Score')}</th><th class="num">${L('排名', 'Rank')}</th><th>${L('結果', 'Result')}</th></tr>
        ${state.results.map((r) => `<tr><td>${tr(CONTESTS[r.contestId])}</td><td>${10 + r.year}</td>
          <td class="num">${r.score}/${r.maxScore}</td><td class="num">${r.rank}/${r.fieldSize}</td>
          <td>${r.award ? tr(r.award) : ''} ${r.qualified ? `→ ${tr(CONTESTS[r.qualified])}` : ''}</td></tr>`).join('')}
      </table>
      <p>APCS：${p.apcs ? `${p.apcs.conceptLevel} / ${p.apcs.implLevel}` : '—'} · ${L('學測', 'GSAT')}：${p.gsat ?? '—'} · Rating：${p.rating ?? '—'}</p>
      <button class="primary" data-action="reset">${L('再玩一次', 'Play again')}</button>
    </div>`;
}

// ---------- events ----------
app.addEventListener('click', (ev) => {
  const bgCard = ev.target.closest('[data-bg]');
  if (bgCard) {
    selectedBg = bgCard.dataset.bg;
    return render();
  }
  const action = ev.target.closest('[data-action]')?.dataset.action;
  if (action === 'lang') {
    lang = lang === 'zh' ? 'en' : 'zh';
    localStorage.setItem(LANG_KEY, lang);
    render();
  } else if (action === 'start') {
    const name = document.getElementById('name').value.trim() || L('小明', 'Ming');
    const seedText = document.getElementById('seed').value.trim();
    state = newGame({ name, backgroundId: selectedBg, seed: seedText ? Number(seedText) : undefined });
    plan = [];
    saveGame();
    render();
  } else if (handleContestClick(state, action, L)) {
    saveGame();
    render();
  } else if (action === 'next') {
    if (state.pendingContest) return render();
    advanceWeek(state, { plan, focus }, { interactiveContests: true });
    saveGame();
    render();
    window.scrollTo({ top: 0 });
  } else if (action === 'reset') {
    if (state && !state.ending && !confirm(L('確定要放棄目前的進度嗎？', 'Abandon the current run?'))) return;
    localStorage.removeItem(SAVE_KEY);
    state = null;
    render();
  }
});

app.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.slot !== undefined) {
    plan[Number(el.dataset.slot)] = el.value;
    render();
  } else if (el.dataset.action === 'focus') {
    focus = el.value;
  }
});

render();
