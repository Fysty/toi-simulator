// Minimal DOM UI. All game rules live in src/core; this file only renders
// state and turns clicks into advanceWeek() calls.
import {
  newGame,
  advanceWeek,
  slotsFor,
  upcomingEvents,
  loadSave,
  isContestEntered,
  enterPendingContest,
  endingShown,
  seeEnding,
} from '../core/game.js';
import { ACTIVITIES, isAvailable } from '../core/activities.js';
import { weekInfo } from '../core/calendar.js';
import { TOPICS } from '../data/topics.js';
import { BACKGROUNDS } from '../data/backgrounds.js';
import { CONTESTS, contestName } from '../data/contests.js';
import {
  renderContestView,
  handleContestClick,
  contestKey,
  formatEvent,
  gapLine,
  roundLabel,
  topicNames,
  selectionBlock,
} from './contestView.js';
import {
  historyByTerm,
  statSeries,
  termOf,
  formatDelta,
  planText,
  contestLine,
  avgSkill,
  exportText,
  exportJson,
} from '../core/history.js';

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

const app = document.getElementById('app');
let lang = localStorage.getItem(LANG_KEY) ?? 'zh';
let state = loadGame();
let prefs = loadPrefs();
let plan = []; // this week's plan as shown (unavailable picks fall back to rest)
let focus = prefs.focus;
let selectedBg = prefs.bg ?? 'ordinary';
let showHelp = false;
let showHistory = false; // the 📜 紀錄 screen (UI-only, never saved)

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

function render() {
  renderHelp();
  if (!state) return renderStart();
  // A contest the player hasn't gone into yet, and a game that just ended,
  // stay on the week screen (with this week's log) until a button is pressed.
  if (state.pendingContest && isContestEntered(state.pendingContest)) {
    showHistory = false;
    app.innerHTML = renderContestView(state, { L, tr, esc, langButton, kbd });
    return;
  }
  if (showHistory) return renderHistory();
  if (endingShown(state)) return renderEnding();
  renderGame();
}

const kbd = (k) => `<kbd>${k}</kbd>`;
const historyButton = () => `<button data-action="history">📜 ${L('紀錄', 'History')}${kbd('H')}</button>`;

// The language toggle plus the shortcut-help toggle, in every header.
function langButton() {
  return `<button data-action="lang">${lang === 'zh' ? 'English' : '中文'}${kbd('L')}</button><button data-action="help" title="${esc(L('快捷鍵', 'Keyboard shortcuts'))}">${kbd('?')}</button>`;
}

// ---------- start screen ----------
function renderStart() {
  app.innerHTML = `
    <header class="top">
      <h1>${L('TOI 模擬器：資訊選手之路', 'TOI Sim: Road to IOI')}</h1>
      <div class="row">${langButton()}</div>
    </header>
    <div class="panel">
      <p>${L(
        '你是一個剛升上高一的台灣學生。接下來三年，你要在課業、生活和程式競賽之間取捨——區賽、全國賽、TOI 選訓營，最後也許能站上 IOI 的舞台。',
        'You are a Taiwanese student starting 10th grade. Over three years you will juggle school, life, and competitive programming: regional and national contests, the TOI selection camps, and maybe the IOI itself.',
      )}</p>
      <div class="row">
        <label>${L('名字', 'Name')} <input id="name" value="${esc(prefs.name ?? L('小明', 'Ming'))}" maxlength="16" /></label>
        <label>${L('種子（可留空）', 'Seed (optional)')} <input id="seed" inputmode="numeric" size="12" /></label>
      </div>
      <h2 style="margin-top:14px">${L('你的背景', 'Your background')}</h2>
      <div class="bg-cards">
        ${BACKGROUNDS.map(
          (b) => `<div class="bg-card ${b.id === selectedBg ? 'selected' : ''}" data-bg="${b.id}">
            <strong>${tr(b)}</strong><p>${tr(b.desc)}</p></div>`,
        ).join('')}
      </div>
      <button class="primary" data-action="start">${L('開始高中生活', 'Start high school')}${kbd('↵')}</button>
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
  // Show the remembered plan; an activity not open this week shows (and plays)
  // as rest, but the remembered choice is kept for later weeks and runs.
  plan = wantedPlan(n).map((id) => (isAvailable(p, id) ? id : 'rest'));

  const quals = p.qualifications.map((q) => {
    const [id, y] = q.split('@');
    return `<span class="tag">${tr(CONTESTS[id])} (${L(`高${'一二三'[y]}`, `G${10 + Number(y)}`)})</span>`;
  });
  const upcoming = upcomingEvents(state, 12);
  const planHtml = () => `
        <div class="panel">
          <h2>${L('本週計畫', 'This week’s plan')} <span class="muted">（${n} ${L('個時段', 'slots')}${info.vacation ? L('，放假中', ', on break') : ''}）</span></h2>
          ${p.flags.burnout > 0 ? `<p class="bad">${L('你燃燒殆盡了，這週只能休息。', 'You are burned out; this week is rest only.')}</p>` : ''}
          <p class="muted small key-hint">${L(
            `按 ${kbd('1')}–${kbd(n)} 選時段，${kbd('←')} ${kbd('→')} 切換活動，${kbd('↵')} 過完這週`,
            `Press ${kbd('1')}–${kbd(n)} to pick a slot, ${kbd('←')} ${kbd('→')} to cycle its activity, ${kbd('↵')} to play the week`,
          )}</p>
          <div class="slots">
            ${plan.map((id, i) => `<div class="slot">
              <label>${L(`時段 ${i + 1}`, `Slot ${i + 1}`)}${kbd(i + 1)}</label>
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
            <button class="primary" data-action="next">${L('過完這週 →', 'Play week →')}${kbd('↵')}</button>
          </div>
        </div>`;

  app.innerHTML = `
    <header class="top">
      <div>
        <h1>${esc(p.name)} · ${tr(info.label)}</h1>
        <span class="muted">${L('第', 'Week ')}${state.week + 1}${L(' / 156 週', ' of 156')}</span>
      </div>
      <div class="row">${historyButton()}${langButton()}<button data-action="reset">${L('重新開始', 'New game')}</button></div>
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
        ${renderPlanOrBanner(planHtml)}
        ${renderLastContest()}
        ${renderLastFinal()}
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

// Instead of the plan: a contest waiting to be entered, or the game's end,
// each behind its own primary button, so this week's log can be read first.
function renderPlanOrBanner(planHtml) {
  const s = state.pendingContest;
  if (s) {
    const def = CONTESTS[s.contestId];
    const round = s.staged && s.nDays > 1 ? L(`${roundLabel(def, s.day, L)}`, ` · ${roundLabel(def, s.day, L)}`) : '';
    return `<div class="panel banner contest-banner">
      <h2>🏁 ${L(`${tr(def)}${round}開始了`, `The ${tr(def)}${round} begins`)}</h2>
      <p class="muted">${L('先看看這週發生了什麼事，準備好就進場。', 'Look over what happened this week, then go in when you are ready.')}</p>
      <button class="primary" data-action="enter">${L('進入比賽', 'Enter the contest')} →${kbd('↵')}</button>
    </div>`;
  }
  if (state.ending) {
    return `<div class="panel banner ending-banner">
      <h2>🎓 ${L('高中三年結束了', 'High school is over')}</h2>
      <p class="muted">${L('最後一週的週記在下面。', 'The last week’s journal is below.')}</p>
      <button class="primary" data-action="ending">${L('看結局', 'See the ending')} →${kbd('↵')}</button>
    </div>`;
  }
  return planHtml();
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

// The TOI 決選 announced last week (a results entry, not a contest).
function renderLastFinal() {
  const r = (state.results ?? []).find((x) => x.contestId === 'toiFinal' && x.week === state.week - 1);
  if (!r?.selection) return '';
  return `<div class="panel">
    <h2>📋 ${tr(contestName('toiFinal'))}</h2>
    ${gapLine(r, { L, tr })}
    ${selectionBlock(r.selection, { L, tr, esc })}
  </div>`;
}

function renderLastContest() {
  const r = state.lastContest;
  if (!r || r.week !== state.week - 1) return '';
  const def = CONTESTS[r.contestId];
  const sel = r.selection;
  return `<div class="panel">
    <h2>🏁 ${tr(def)}</h2>
    <p>${L('總分', 'Score')} <strong>${r.score}</strong> / ${r.maxScore} ·
       ${sel?.stage === 'prelim' ? L('複選排名', 'Stage-1 rank') : L('排名', 'Rank')} <strong>${r.rank}</strong> / ${r.fieldSize} ·
       ${L('最高分', 'Top')} ${r.topScore} · ${L('中位數', 'Median')} ${r.median}
       ${r.cutoff !== null && !sel ? ` · ${L('晉級線', 'Cutoff')} ${r.cutoff}` : ''}</p>
    ${gapLine(r, { L, tr })}
    ${selectionBlock(sel, { L, tr, esc })}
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
    <header class="top"><h1>${L('結局', 'Ending')}：${tr(e)}</h1><div class="row">${historyButton()}${langButton()}</div></header>
    <div class="panel">
      <p>${tr(e.desc)}</p>
      <h2>${L('三年的成績', 'Three years in review')}</h2>
      <table>
        <tr><th>${L('比賽', 'Contest')}</th><th>${L('年級', 'Grade')}</th><th class="num">${L('分數', 'Score')}</th><th class="num">${L('排名', 'Rank')}</th><th>${L('結果', 'Result')}</th></tr>
        ${state.results.map((r) => `<tr><td>${tr(contestName(r.contestId))}</td><td>${10 + r.year}</td>
          <td class="num">${r.score}/${r.maxScore}</td><td class="num">${r.rank}/${r.fieldSize}</td>
          <td>${r.award ? tr(r.award) : ''} ${r.qualified ? `→ ${tr(CONTESTS[r.qualified])}` : ''}</td></tr>`).join('')}
      </table>
      <p>APCS：${p.apcs ? `${p.apcs.conceptLevel} / ${p.apcs.implLevel}` : '—'} · ${L('學測', 'GSAT')}：${p.gsat ?? '—'} · Rating：${p.rating ?? '—'}</p>
      <button class="primary" data-action="reset">${L('再玩一次', 'Play again')}${kbd('↵')}</button>
    </div>`;
}

// ---------- history (📜 紀錄) ----------
// The whole run so far, grouped by term, from state.log / state.results (see
// core/history.js). Opened from the week and ending screens; UI-only.
function renderHistory() {
  const p = state.player;
  const terms = historyByTerm(state);
  const lastTerm = terms.at(-1)?.term.key;
  app.innerHTML = `
    <header class="top">
      <div>
        <h1>📜 ${L('紀錄', 'History')} · ${esc(p.name)}</h1>
        <span class="muted">${L(`${state.log.length} 週 · ${state.results.length} 場比賽`, `${state.log.length} week${state.log.length === 1 ? '' : 's'} · ${state.results.length} contest${state.results.length === 1 ? '' : 's'}`)}</span>
      </div>
      <div class="row">
        <button data-action="dl-text">⬇ ${L('下載紀錄（文字）', 'Download (text)')}</button>
        <button data-action="dl-json">⬇ ${L('下載紀錄（JSON）', 'Download (JSON)')}</button>
        ${langButton()}
        <button class="primary" data-action="history-back">← ${L('返回', 'Back')}${kbd('Esc')}</button>
      </div>
    </header>
    ${terms.length ? renderTrend(terms) : ''}
    ${terms.length
      ? terms.map((t) => `<details class="panel term"${t.term.key === lastTerm ? ' open' : ''}>
          <summary><h2>${tr(t.term.label)} <span class="muted small">${L(`${t.weeks.length} 週`, `${t.weeks.length} wk`)}${termContests(t)}</span></h2></summary>
          ${t.weeks.map(renderHistoryWeek).join('')}
        </details>`).join('')
      : `<div class="panel"><p class="muted">${L('還沒有紀錄。先過完第一週吧！', 'Nothing recorded yet. Play your first week!')}</p></div>`}`;
}

function termContests(t) {
  const n = t.weeks.reduce((a, w) => a + w.contests.length, 0);
  return n ? L(` · ${n} 場比賽`, ` · ${n} contest${n === 1 ? '' : 's'}`) : '';
}

function renderHistoryWeek(w) {
  const e = w.entry;
  const deltas = formatDelta(w.deltas, lang);
  const focusTopic = e.focus ? TOPICS.find((t) => t.id === e.focus) : null;
  const cls = ['hweek', w.contests.length ? 'has-contest' : ''].filter(Boolean).join(' ');
  return `<details class="${cls}">
    <summary><span class="when">${tr(e.label)}</span>${w.contests.map((r) => ` <span class="contest">${r.contestId === 'toiFinal' ? '📋' : '🏁'} ${esc(tr(contestName(r.contestId)))} ${r.score}/${r.maxScore}</span>`).join('')}${deltas ? ` <span class="muted small">${esc(deltas)}</span>` : ''}</summary>
    <div class="hbody">
      ${e.plan?.length ? `<div class="small">${L('計畫', 'Plan')}：${esc(planText(e.plan, lang))}${focusTopic ? ` · ${L('專注', 'focus')} ${esc(tr(focusTopic))}` : ''}</div>` : ''}
      ${e.messages.length ? e.messages.map((m) => `<div class="${m.tone}">${esc(tr(m))}</div>`).join('') : `<div class="muted">${L('平凡的一週。', 'An uneventful week.')}</div>`}
      ${w.contests.map(renderHistoryContest).join('')}
    </div>
  </details>`;
}

function renderHistoryContest(r) {
  const def = contestName(r.contestId);
  const days = r.days ?? [];
  return `<div class="hcontest">
    <div><strong>${r.contestId === 'toiFinal' ? '📋' : '🏁'} ${esc(contestLine(r, lang))}</strong></div>
    ${selectionBlock(r.selection, { L, tr, esc })}
    ${r.dayEvent ? `<div class="muted">📢 ${esc(tr(r.dayEvent))}</div>` : ''}
    ${r.review ? `<div class="review">🔍 ${L('賽後檢討', 'Review')}：${esc(tr(r.review))}</div>` : ''}
    ${days.length ? `<details><summary>${L('題目與評測紀錄', 'Problems and verdicts')}</summary>
      ${days.map((d, di) => `
        ${days.length > 1 ? `<h3>${roundLabel(def, di, L)}${r.weeks ? ` <span class="muted small">${tr(weekInfo(r.weeks[di]).label)}</span>` : ''} · ${d.score}</h3>` : ''}
        <table>
          <tr><th>#</th><th>${L('題目', 'Problem')}</th><th>${L('主題', 'Topic')}</th><th class="num">${L('難度', 'Difficulty')}</th><th>${L('子任務', 'Subtasks')}</th><th class="num">${L('得分', 'Score')}</th></tr>
          ${d.problems.map((pr, i) => `<tr><td>${esc(pr.label)}</td><td>${esc(tr(pr.name))}</td><td class="topics">${esc(topicNames(pr, L, tr))}</td>
            <td class="num">${pr.difficulty}</td><td class="muted">${pr.subtasks.join(' + ')}</td><td class="num">${d.perProblem[i]}</td></tr>`).join('')}
        </table>
        <div class="timeline">${d.events.map((ev) => {
          const { text, cls } = formatEvent(ev, d.problems, L, tr);
          return `<div class="${cls}">${esc(text)}</div>`;
        }).join('') || `<div class="muted">${L('整場都沒有進展⋯⋯', 'No progress the whole contest...')}</div>`}</div>`).join('')}
    </details>` : ''}
  </div>`;
}

// Average skill and stress (0–100) and rating over the run as inline SVG lines,
// term boundaries and contest weeks marked; then a row per term.
function renderTrend(terms) {
  const ser = statSeries(state);
  const n = ser.weeks.length;
  if (!n) return '';
  const W = 600;
  const H = 120;
  const x = (i) => (n === 1 ? W / 2 : (i / (n - 1)) * W);
  const line = (vals, max, cls) => {
    const segs = [];
    let cur = [];
    vals.forEach((v, i) => {
      if (Number.isFinite(v)) cur.push(`${x(i).toFixed(1)},${(H - (Math.max(0, Math.min(max, v)) / max) * H).toFixed(1)}`);
      else if (cur.length) segs.push(cur), (cur = []);
    });
    if (cur.length) segs.push(cur);
    return segs.map((pts) => (pts.length === 1 ? `${pts[0]} ${pts[0]}` : pts.join(' '))).map((pts) => `<polyline class="${cls}" points="${pts}" />`).join('');
  };
  const ratings = ser.rating.filter(Number.isFinite);
  const rMax = ratings.length ? Math.max(1000, Math.ceil(Math.max(...ratings) / 500) * 500) : 1000;
  const marks = [];
  ser.weeks.forEach((wk, i) => {
    if (i > 0 && termOf(wk).key !== termOf(ser.weeks[i - 1]).key) marks.push(`<line class="term-line" x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="0" y2="${H}" />`);
  });
  const idx = new Map(ser.weeks.map((wk, i) => [wk, i]));
  for (const r of state.results) {
    const i = idx.get(r.week);
    if (i !== undefined) marks.push(`<line class="contest-line" x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="0" y2="${H}" />`);
  }
  const last = (vals) => [...vals].reverse().find(Number.isFinite);
  const fmt = (v) => (Number.isFinite(v) ? Math.round(v) : '—');
  return `<div class="panel trend">
    <h2>${L('三年走勢', 'Over time')}</h2>
    <div class="legend small">
      <span class="k skill">${L('平均能力', 'Avg. skill')} ${fmt(last(ser.avgSkill))}</span>
      <span class="k stress">${L('壓力', 'Stress')} ${fmt(last(ser.stress))}</span>
      ${ratings.length ? `<span class="k rating">Rating ${fmt(last(ser.rating))} <span class="muted">(${L('右軸', 'right axis')} 0–${rMax})</span></span>` : ''}
      <span class="k contest-k">${L('比賽', 'Contests')}</span>
    </div>
    <svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(L('平均能力、壓力與 Rating 的變化', 'Average skill, stress and rating over time'))}">
      ${marks.join('')}
      ${line(ser.stress, 100, 'stress')}
      ${line(ser.avgSkill, 100, 'skill')}
      ${ratings.length ? line(ser.rating, rMax, 'rating') : ''}
    </svg>
    <table class="term-table">
      <tr><th>${L('學期', 'Term')}</th><th class="num">${L('平均能力', 'Avg. skill')}</th><th class="num">${L('壓力', 'Stress')}</th><th class="num">${L('成績', 'Grades')}</th><th class="num">Rating</th><th class="num">${L('比賽', 'Contests')}</th></tr>
      ${terms.map((t) => `<tr><td>${tr(t.term.label)}</td><td class="num">${t.end ? fmt(avgSkill(t.end)) : '—'}</td><td class="num">${t.end ? fmt(t.end.stress) : '—'}</td>
        <td class="num">${t.end ? fmt(t.end.grades) : '—'}</td><td class="num">${t.end?.rating ?? '—'}</td><td class="num">${t.weeks.reduce((a, w) => a + w.contests.length, 0)}</td></tr>`).join('')}
    </table>
    <p class="muted small">${L('表中是每學期最後一週的狀態。', 'Each row shows the last week of the term.')}</p>
  </div>`;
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
      ${row(['H'], L('📜 紀錄：回顧整輪遊戲（結局畫面也可以）', '📜 History: look back over the run (also on the ending screen)'))}
      ${row(['Esc'], L('從紀錄返回', 'Back from the history'))}
      ${row(['←', '→'], L('（選好時段後）換上一個 / 下一個活動', '(on a slot) previous / next activity'))}
      <tr><th colspan="2">${L('比賽中', 'During a contest')}</th></tr>
      ${row(['A', '…', 'K'], L('選題（用題號）', 'Pick a problem by its label'))}
      ${row(['R'], L('讀這一題', 'Read it'))}
      ${row(['1', '…', '9'], L('勾選 / 取消第 N 個子題', 'Tick / untick subtask N'))}
      ${row(['↵', 'W'], L('寫選好的子題（或除錯、壓常）', 'Write the ticked subtasks (or debug / optimize)'))}
      ${row(['T'], L('對拍', 'Stress-test'))}
      ${row(['O'], L('壓常 / 除錯重交', 'Optimize / debug & resubmit'))}
      ${row(['⇧H'], L('唬爛', 'Hack it'))}
      ${row(['⇧R'], L('讀完剩下的題目', 'Read the rest'))}
      ${row(['⇧B'], L('休息、喝飲料', 'Break & a drink'))}
      ${row(['Esc'], L('取消選題', 'Unpick the problem'))}
    </table>
    <p class="muted small">${L('提早交卷和自動打完請用滑鼠點。', 'Ending early and auto-play are mouse-only.')}</p>
  </div>`;
}

// ---------- events ----------
function dispatch(action) {
  if (action === 'lang') {
    lang = lang === 'zh' ? 'en' : 'zh';
    localStorage.setItem(LANG_KEY, lang);
    render();
  } else if (action === 'help') {
    showHelp = !showHelp;
    renderHelp();
  } else if (action === 'history') {
    // From the week and ending screens only (not inside a contest).
    if (!state || (state.pendingContest && isContestEntered(state.pendingContest))) return;
    showHistory = !showHistory;
    render();
    window.scrollTo({ top: 0 });
  } else if (action === 'history-back') {
    showHistory = false;
    render();
    window.scrollTo({ top: 0 });
  } else if (action === 'dl-text') {
    if (state) download(`toi-sim-${state.seed}-${lang}.txt`, exportText(state, lang), 'text/plain;charset=utf-8');
  } else if (action === 'dl-json') {
    if (state) download(`toi-sim-${state.seed}.json`, exportJson(state), 'application/json');
  } else if (action === 'start') {
    const name = document.getElementById('name').value.trim() || L('小明', 'Ming');
    const seedText = document.getElementById('seed').value.trim();
    state = newGame({ name, backgroundId: selectedBg, seed: seedText ? Number(seedText) : undefined });
    prefs.name = name;
    prefs.bg = selectedBg;
    savePrefs();
    saveGame();
    render();
  } else if (action === 'enter') {
    if (state?.pendingContest) enterPendingContest(state);
    saveGame();
    render();
    window.scrollTo({ top: 0 });
  } else if (action === 'ending') {
    if (state?.ending) seeEnding(state);
    saveGame();
    render();
    window.scrollTo({ top: 0 });
  } else if (handleContestClick(state, action, L)) {
    saveGame();
    render();
  } else if (action === 'next') {
    if (state.pendingContest || state.ending) return render();
    advanceWeek(state, { plan, focus }, { interactiveContests: true });
    saveGame();
    render();
    window.scrollTo({ top: 0 });
  } else if (action === 'reset') {
    if (state && !state.ending && !confirm(L('確定要放棄目前的進度嗎？', 'Abandon the current run?'))) return;
    localStorage.removeItem(SAVE_KEY);
    state = null;
    showHistory = false;
    render();
  }
}

app.addEventListener('click', (ev) => {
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

function focusSlot(i) {
  app.querySelector?.(`select[data-slot="${i}"]`)?.focus?.();
}

app.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.slot !== undefined) {
    const i = Number(el.dataset.slot);
    rememberSlot(slotsFor(state), i, el.value);
    render();
    focusSlot(i); // keep keyboard (arrow-key) editing on the same slot
  } else if (el.dataset.action === 'focus') {
    if (TOPICS.some((t) => t.id === el.value)) {
      focus = prefs.focus = el.value;
      savePrefs();
    }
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

// Step slot i to the previous / next activity open this week.
function cycleSlot(i, d) {
  const ids = Object.keys(ACTIVITIES).filter((id) => isAvailable(state.player, id));
  const at = ids.indexOf(plan[i]);
  const id = ids[(at + d + ids.length) % ids.length];
  rememberSlot(slotsFor(state), i, id);
  render();
  focusSlot(i);
}

// What a key means on the current screen: an action string, 'render' (a
// UI-only change such as the focused problem), a function, or null.
function screenKey(ev, target, inSelect) {
  const { key } = ev;
  if (!state) return key === 'Enter' ? 'start' : null;
  if (showHistory) return key === 'Escape' || key === 'h' || key === 'H' ? 'history-back' : null;
  const s = state.pendingContest;
  if (s) {
    if (!isContestEntered(s)) return key === 'Enter' ? 'enter' : key === 'h' || key === 'H' ? 'history' : null;
    if (s.dayOver) return key === 'Enter' ? 'c:nextday' : null;
    if (s.awaitingRound || s.finished) return key === 'Enter' ? 'c:finish' : null;
    return contestKey(state, key, ev.shiftKey);
  }
  if (key === 'h' || key === 'H') return 'history'; // not in a live contest: letters pick problems there
  if (state.ending) return key === 'Enter' ? (endingShown(state) ? 'reset' : 'ending') : null;
  if (key === 'Enter') return 'next';
  const n = slotsFor(state);
  if (/^[1-9]$/.test(key) && Number(key) <= n) return () => focusSlot(Number(key) - 1);
  if (inSelect && target.dataset?.slot !== undefined && (key === 'ArrowLeft' || key === 'ArrowRight')) {
    const i = Number(target.dataset.slot);
    return () => cycleSlot(i, key === 'ArrowRight' ? 1 : -1);
  }
  return null;
}

function onKey(ev) {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing) return;
  const { key } = ev;
  if (ev.repeat && key !== 'ArrowLeft' && key !== 'ArrowRight') return; // one week / one action per press
  const target = ev.target ?? {};
  const tag = String(target.tagName ?? '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable) return;
  if (tag === 'BUTTON' && (key === 'Enter' || key === ' ')) return; // the browser clicks it already
  const inSelect = tag === 'SELECT';
  let act;
  if (key === '?') act = 'help';
  else if (key === 'Escape' && showHelp) act = 'help';
  else if (!inSelect && (key === 'l' || key === 'L')) act = 'lang';
  else act = screenKey(ev, target, inSelect);
  if (!act) return;
  ev.preventDefault?.();
  if (typeof act === 'function') return act();
  if (act === 'render') {
    render();
    app.querySelector?.('tr.focus')?.scrollIntoView?.({ block: 'nearest' });
    return;
  }
  if (act === 'help' || act === 'lang' || enabledButton(act)) dispatch(act);
}

document.addEventListener('keydown', onKey);

render();
