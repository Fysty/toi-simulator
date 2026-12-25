// The 📜 紀錄 screen: the whole run so far, grouped by term, from state.log /
// state.results (see core/history.js). Opened from the week and ending screens.
import { weekInfo } from '../../core/calendar.ts';
import { historyByTerm, statSeries, termOf, formatDelta, planText, contestLine, avgSkill } from '../../core/history.ts';
import { TOPICS } from '../../data/topics.ts';
import { CONTESTS, contestName } from '../../data/contests.ts';
import { formatEvent, roundLabel, selectionBlock, topicNames } from '../contestView.js';

export function renderHistory(state, { L, tr, esc, kbd, lang, langButton }) {
  // APCS, 學測, awards and qualifications: what the run adds up to so far.
  function renderSummary() {
    const p = state.player;
    const quals = p.qualifications.map((q) => {
      const [id, y] = q.split('@');
      return `<span class="tag">${tr(CONTESTS[id])}（${L(`高${'一二三'[y]}`, `G${10 + Number(y)}`)}）</span>`;
    });
    return `<div class="panel summary">
      <p>APCS：${p.apcs ? L(`觀念 ${p.apcs.conceptLevel} 級、實作 ${p.apcs.implLevel} 級`, `concept ${p.apcs.conceptLevel}, implementation ${p.apcs.implLevel}`) : L('還沒考', 'not taken')}${p.gsat !== null ? `　${L('學測', 'GSAT')}：${p.gsat} / 60` : ''}</p>
      ${p.awards.length || quals.length ? `<p>${p.awards.map((a) => `<span class="tag award">${tr(a)}</span>`).join('')}${quals.join('')}</p>` : ''}
    </div>`;
  }

  function screen() {
    const p = state.player;
    const terms = historyByTerm(state);
    const lastTerm = terms.at(-1)?.term.key;
    return `<div class="page history">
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
      ${renderSummary()}
      ${terms.length ? renderTrend(terms) : ''}
      ${terms.length
        ? terms.map((t) => `<details class="panel term"${t.term.key === lastTerm ? ' open' : ''}>
            <summary><h2>${tr(t.term.label)} <span class="muted small">${L(`${t.weeks.length} 週`, `${t.weeks.length} wk`)}${termContests(t)}</span></h2></summary>
            ${t.weeks.map(renderHistoryWeek).join('')}
          </details>`).join('')
        : `<div class="panel"><p class="muted">${L('還沒有紀錄。先過完第一週吧！', 'Nothing recorded yet. Play your first week!')}</p></div>`}
    </div>`;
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

  return screen();
}
