// Interactive contest screen. Rendering only: rules live in core/contestSession.js
// and are reached through the game.js wrappers.
import { TOPIC_BY_ID } from '../data/topics.js';
import { CONTESTS } from '../data/contests.js';
import { canAct, perceivedInfo, estimatedDifficulty, currentScore, finalizeContest, roundStanding, roundGap, FINAL_WINDOW } from '../core/contestSession.js';
import { contestAction, autoPlayPendingContest, finishPendingContest } from '../core/game.js';

/**
 * Label of round/day i (0-based): 第 N 場 / Round N for contests whose rounds are
 * weeks apart (dayGap > 0), Day N for same-week multi-day contests (IOI, APIO…).
 */
export const roundLabel = (def, i, L) => (roundGap(def ?? {}) > 0 ? L(`第 ${i + 1} 場`, `Round ${i + 1}`) : `Day ${i + 1}`);

/**
 * Every topic of a problem, highest weight first: 「動態規劃・圖論」 / "DP · Graphs".
 * Works on full and compact problems (and old saves that only have `primary`).
 */
export function topicNames(pr, L, tr) {
  const ids = pr.topics?.length ? pr.topics.map((t) => t.id) : [pr.primary];
  return ids.map((id) => tr(TOPIC_BY_ID[id] ?? { zh: id, en: id })).join(L('・', ' · '));
}

export const fmtClock = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/**
 * One verdict-log line. problems: the day's problems (full or compact).
 * @returns {{text: string, cls: string}}
 */
export function formatEvent(e, problems, L, tr) {
  const pr = e.problem !== undefined ? problems[e.problem] : null;
  const where = pr ? ` ${pr.label}${e.subtask !== undefined ? L(` 子任務 ${e.subtask + 1}`, ` subtask ${e.subtask + 1}`) : ''}` : '';
  const pts = e.points !== undefined ? ` (+${e.points})` : '';
  const kinds = {
    ac: [`✅ AC${where}${pts}`, 'good'],
    wa: [`❌ WA${where}${e.reason ? ` — ${tr(e.reason)}` : ''}`, 'bad'],
    tle: [`⏱ ${e.mle ? 'MLE' : 'TLE'}${where} — ${L('想法對了，但太慢 / 太肥', 'right idea, too slow / too big')}`, 'bad'],
    stuck: [`🤔${where} ${L('想不出來，卡住了', 'no idea, stuck')}`, 'muted'],
    gaveup: [`🏳️${where} ${L('放棄', 'gave up')}`, 'bad'],
    debugfail: [`🐛${where} ${L('找不到 bug⋯⋯', "can't find the bug...")}`, 'bad'],
    optfail: [`🐢${where} ${L('壓常失敗，還是太慢', 'optimization failed, still too slow')}`, 'bad'],
    test: [`🔁${where} ${L('對拍完成', 'stress-tested')}`, 'muted'],
    hack: [`🎲${where} ${L('唬爛', 'heuristic hack')}${pts}`, e.points ? 'good' : 'muted'],
    read: [`📖 ${L('把所有題目讀過一遍', 'read every problem')}`, 'muted'],
    rest: [`🧋 ${L('休息一下、喝口飲料', 'took a break and a drink')}`, 'muted'],
    wait: [`⏳${where} ${L(`上傳間隔限制，等了 ${e.minutes} 分鐘`, `submission interval: waited ${e.minutes} min`)}`, 'muted'],
    blocked: [`⛔${where} ${L('上傳間隔限制，來不及交了！', 'submission interval: no time left to submit!')}`, 'bad'],
    timeout: [`⌛${where} ${L('時間到了，沒寫完', "time's up before you finished")}`, 'bad'],
    end: [`🏁 ${L('提早結束', 'ended early')}`, 'muted'],
    event: [`📢 ${tr(e)}`, 'contest'],
  };
  const [text, cls] = kinds[e.kind] ?? [`${e.kind}${where}`, 'muted'];
  return { text: `${fmtClock(e.t)} ${text}`, cls };
}

function statusOf(st, pr, L) {
  if (st.next >= pr.subtasks.length) return [L('滿分', 'Full'), 'good'];
  if (st.hacked) return [L(`唬爛 +${st.hack}`, `Hacked +${st.hack}`), 'muted'];
  if (st.stuck) return [L('卡住', 'Stuck'), 'muted'];
  if (st.status === 'wa') return ['WA', 'bad'];
  if (st.status === 'tle') return ['TLE', 'bad'];
  if (st.next > 0) return [L('部分分', 'Partial'), ''];
  return [L('未開始', 'Not started'), 'muted'];
}

// Your gut feeling about an attempt, from the (noisy) perceived chance.
const feel = (p, L) =>
  p >= 0.85 ? L('穩', 'easy') : p >= 0.55 ? L('應該可以', 'likely') : p >= 0.25 ? L('有機會', 'maybe') : p >= 0.08 ? L('很難', 'hard') : L('沒頭緒', 'no clue');

const btn = (action, label, enabled, cls = '') =>
  `<button data-action="${action}" ${enabled ? '' : 'disabled'} class="${cls}">${label}</button>`;

export function renderContestView(state, h) {
  const s = state.pendingContest;
  if (s.awaitingRound) return renderInterim(state, h);
  return s.finished ? renderFinal(state, h) : renderLive(state, h);
}

function renderLive(state, { L, tr, esc, langButton }) {
  const s = state.pendingContest;
  const def = CONTESTS[s.contestId];
  const run = s.run;
  const left = run.duration - run.t;
  const final = left <= FINAL_WINDOW;
  const score = currentScore(s);
  const prev = s.days.map((d, i) => `${roundLabel(def, i, L)}: ${d.run.score}`).join(' · ');
  const rows = run.problems.map((pr, i) => {
    const st = run.progress[i];
    const [status, scls] = statusOf(st, pr, L);
    const info = perceivedInfo(s, i);
    const est = Math.round(perceivedDifficulty(s, i));
    const subs = pr.subtasks
      .map((sub, j) => `<span class="sub ${j < st.next ? 'done' : j === st.next && !st.stuck ? 'cur' : ''}">${sub.points}</span>`)
      .join('');
    let main = '';
    if (info?.kind === 'attempt') {
      main = btn(`c:attempt:${i}`, `${L('寫下一個子任務', 'Next subtask')} <small>~${Math.round(info.minutes)}′ · ${feel(info.p, L)}</small>`, canAct(run, { type: 'attempt', problem: i }), 'primary');
    } else if (info?.kind === 'debug') {
      main = btn(`c:attempt:${i}`, `${L('除錯重交', 'Debug & resubmit')} <small>~${Math.round(info.minutes)}′</small>`, canAct(run, { type: 'attempt', problem: i }), 'primary');
    } else if (info?.kind === 'optimize') {
      main = btn(`c:optimize:${i}`, `${L('壓常', 'Optimize')} <small>~${Math.round(info.minutes)}′</small>`, canAct(run, { type: 'optimize', problem: i }), 'primary');
    }
    const test = btn(`c:test:${i}`, L('對拍', 'Stress-test'), canAct(run, { type: 'test', problem: i }));
    const hack = btn(`c:hack:${i}`, L('唬爛', 'Hack it'), canAct(run, { type: 'hack', problem: i }));
    return `<tr>
      <td><strong>${pr.label}</strong></td>
      <td>${esc(tr(pr.name))}<div class="muted small topics">${esc(topicNames(pr, L, tr))}</div></td>
      <td class="num">≈${est}${run.readAll ? '' : '<span class="muted">?</span>'}</td>
      <td>${subs}${st.tested ? ` <span class="tag">${L('已對拍', 'tested')}</span>` : ''}</td>
      <td class="${scls}">${status}</td>
      <td class="num"><strong>${st.score}</strong></td>
      <td class="c-actions">${main}${test}${hack}</td>
    </tr>`;
  });
  const log = run.events
    .slice()
    .reverse()
    .map((e) => {
      const { text, cls } = formatEvent(e, run.problems, L, tr);
      return `<div class="${cls}">${esc(text)}</div>`;
    })
    .join('');
  const moreDays = s.day + 1 < s.nDays;
  return `
    <header class="top">
      <div>
        <h1>🏁 ${tr(def)}</h1>
        <span class="muted">${s.nDays > 1 ? `${roundLabel(def, s.day, L)} / ${s.nDays}` : ''}${prev ? ` · ${prev}` : ''}</span>
      </div>
      <div class="row">${langButton()}</div>
    </header>
    <div class="panel contest-bar">
      <div class="clock ${final ? 'final' : ''}">⏱ ${fmtClock(run.t)} <span class="muted">/ ${fmtClock(run.duration)}</span></div>
      <div>${L('剩餘', 'Left')} <strong>${Math.max(0, Math.round(left))}</strong> ${L('分鐘', 'min')}${final ? ` <span class="bad">${L('（最後 15 分鐘：上傳間隔變長！）', '(final 15 min: longer submission interval!)')}</span>` : ''}</div>
      <div>${L('目前總分', 'Score')} <strong class="live-score">${score}</strong> / ${s.maxScore}</div>
      <div>${L('緊張度', 'Nerves')} <span class="bar ${run.me.stress > 70 ? 'warn' : ''}" style="display:inline-block;width:90px"><i style="width:${Math.round(run.me.stress)}%"></i></span> ${Math.round(run.me.stress)}</div>
    </div>
    <div class="panel">
      <table class="problems">
        <tr><th>#</th><th>${L('題目', 'Problem')}</th><th class="num">${L('估計難度', 'Est. diff.')}</th><th>${L('子任務', 'Subtasks')}</th><th>${L('狀態', 'Status')}</th><th class="num">${L('得分', 'Score')}</th><th></th></tr>
        ${rows.join('')}
      </table>
      <p class="muted small">${L(
        '難度是你讀題後的估計，可能看錯。按鈕上的感覺只是直覺。對拍可以大幅降低下一次 WA 的機會；TLE 要靠壓常；卡住的題目可以唬爛拿一點部分分。',
        'Difficulty is your own estimate and may be wrong; the feeling on each button is just your gut. Stress-testing sharply lowers the next WA chance; TLE needs optimizing; a stuck problem can be hacked for a few partial points.',
      )}</p>
      <div class="row">
        ${btn('c:read', `📖 ${L('先把所有題目讀完', 'Read all problems')} <small>~${4 + 2 * run.problems.length}′</small>`, canAct(run, { type: 'read' }))}
        ${btn('c:rest', `🧋 ${L('休息、喝飲料', 'Break & a drink')} <small>~8′</small>`, canAct(run, { type: 'rest' }))}
        ${btn('c:end', `🏳️ ${moreDays ? (roundGap(def) > 0 ? L('結束這一場', 'End this round') : L('結束今天', 'End this day')) : L('提早交卷', 'End contest early')}`, true)}
        ${btn('c:auto', `🤖 ${L('自動打完這場', 'Auto-play this contest')}`, true)}
      </div>
    </div>
    <div class="panel">
      <h2>${L('評測紀錄', 'Verdicts')}</h2>
      <div class="timeline">${log || `<div class="muted">${L('比賽開始！先決定要從哪一題下手。', 'The contest begins! Pick where to start.')}</div>`}</div>
    </div>`;
}

// Rounded perceived difficulty (kept separate so the table cell never shows NaN).
function perceivedDifficulty(s, i) {
  const v = estimatedDifficulty(s, i);
  return Number.isFinite(v) ? v : s.run.problems[i].difficulty;
}

/** The big "差 N 分晉級" line, shared with the game screen. */
export function gapLine(r, { L, tr }) {
  if (r.qualified) {
    const next = CONTESTS[r.qualified];
    return `<div class="gap good">🎉 ${L(`晉級！取得「${tr(next)}」資格`, `Advanced to ${tr(next)}!`)}</div>`;
  }
  if (r.gap != null && r.gap > 0) {
    return `<div class="gap bad">${L(`差 ${r.gap} 分晉級`, `${r.gap} point${r.gap === 1 ? '' : 's'} short of advancing`)}</div>
      <div class="muted">${L(`晉級線 ${r.cutoff} 分，你拿了 ${r.score} 分`, `Cutoff ${r.cutoff}, you scored ${r.score}`)}</div>`;
  }
  return '';
}

function renderFinal(state, h) {
  const { L, tr, esc, langButton } = h;
  const s = state.pendingContest;
  const def = CONTESTS[s.contestId];
  const r = finalizeContest(s, def);
  return `
    <header class="top"><h1>🏁 ${tr(def)} · ${L('成績揭曉', 'Results')}</h1><div class="row">${langButton()}</div></header>
    <div class="panel final">
      <div class="final-score"><strong>${r.score}</strong> / ${r.maxScore} · ${L('第', 'Rank ')}<strong>${r.rank}</strong>${L(` / ${r.fieldSize} 名`, ` / ${r.fieldSize}`)}</div>
      ${gapLine(r, h)}
      ${r.award ? `<div class="gap good">🏅 ${tr(r.award)}</div>` : ''}
      <p>${L('最高分', 'Top')} ${r.topScore} · ${L('中位數', 'Median')} ${r.median}${r.cutoff !== null ? ` · ${L('晉級線', 'Cutoff')} ${r.cutoff}` : ''}</p>
      ${r.review ? `<p class="review">🔍 ${L('賽後檢討', 'Review')}：${esc(tr(r.review))}</p>` : ''}
      ${r.days.map((d, di) => `
        ${r.days.length > 1 ? `<h3>${roundLabel(def, di, L)}</h3>` : ''}
        ${problemTable(d, h)}`).join('')}
      <button class="primary" data-action="c:finish">${L('繼續', 'Continue')} →</button>
    </div>`;
}

/** Shared per-round problem table (final and interim screens). */
function problemTable(d, { L, tr, esc }) {
  return `<table>
    <tr><th>#</th><th>${L('題目', 'Problem')}</th><th>${L('主題', 'Topic')}</th><th class="num">${L('難度', 'Difficulty')}</th><th class="num">${L('得分', 'Score')}</th></tr>
    ${d.problems.map((pr, i) => `<tr><td>${pr.label}</td><td>${esc(tr(pr.name))}</td><td class="topics">${esc(topicNames(pr, L, tr))}</td><td class="num">${pr.difficulty}</td><td class="num">${d.run.perProblem[i]}</td></tr>`).join('')}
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
  return `
    <header class="top"><h1>🏁 ${tr(def)} · ${L(`第 ${st.round} 場結束`, `Round ${st.round} done`)}</h1><div class="row">${langButton()}</div></header>
    <div class="panel final interim">
      <div class="final-score">${L('這一場', 'This round')} <strong>${st.roundScore}</strong> · ${L('累計', 'Total')} <strong>${st.total}</strong> / ${st.maxSoFar}</div>
      <div class="gap">${L(`暫列第 ${st.rank} / ${st.fieldSize} 名左右`, `Roughly rank ${st.rank} / ${st.fieldSize} so far`)}</div>
      ${st.cutoff !== null ? `<p>${L(`目前晉級線約 ${st.cutoff} 分`, `Current cutoff about ${st.cutoff}`)}${st.total >= st.cutoff ? ` · <span class="good">${L('暫時在線上', 'above the line for now')}</span>` : ` · <span class="bad">${L(`還差約 ${st.cutoff - st.total} 分`, `about ${st.cutoff - st.total} short`)}</span>`}</p>` : ''}
      <p class="muted">${L(
        `排名只是估計：最後依 ${st.rounds} 場的總分排名。第 ${st.round + 1} 場在 ${n} 週後，這段期間照常過日子。`,
        `The standing is an estimate: the final ranking is on the total over ${st.rounds} rounds. Round ${st.round + 1} is in ${n} week${n === 1 ? '' : 's'}; life goes on until then.`,
      )}</p>
      <h3>${roundLabel(def, st.round - 1, L)}</h3>
      ${problemTable(d, h)}
      <button class="primary" data-action="c:finish">${L('繼續', 'Continue')} →</button>
    </div>`;
}

/** Handle a data-action starting with "c:". Returns true if it was a contest action. */
export function handleContestClick(state, action, L = (zh) => zh) {
  if (!action?.startsWith('c:') || !state?.pendingContest) return false;
  const [, type, arg] = action.split(':');
  if (type === 'auto') autoPlayPendingContest(state);
  else if (type === 'finish') finishPendingContest(state);
  else if (type === 'end') {
    if (typeof confirm === 'function' && !confirm(L('確定要提早結束嗎？', 'End early?'))) return true;
    contestAction(state, { type: 'end' });
  } else contestAction(state, { type, problem: arg === undefined ? undefined : Number(arg) });
  return true;
}
