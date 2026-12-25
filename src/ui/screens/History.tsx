// The 📜 紀錄 screen: the whole run so far, grouped by term, from game.log and
// game.results (see core/history.ts). Opened from the week and ending screens.
import type { ComponentChildren } from 'preact';
import { weekInfo } from '../../core/calendar.ts';
import {
  avgSkill, contestLine, formatDelta, formatEvent, historyByTerm, planText, statSeries, termOf, topicNames, type HistoryTerm, type HistoryWeek,
} from '../../core/history.ts';
import type { ContestId, GameState, HistoryDay, ResultEntry } from '../../core/types.ts';
import { CONTESTS, contestName } from '../../data/contests.ts';
import { TOPIC_BY_ID } from '../../data/topics.ts';
import { Button, Page, Toggles } from '../components/controls.tsx';
import { SelectionBlock } from '../components/Selection.tsx';
import { roundLabel } from '../contest/labels.ts';
import { cx } from '../cx.ts';
import { useI18n } from '../i18n.ts';
import s from './History.module.css';

const contestMark = (r: ResultEntry) => (r.contestId === 'toiFinal' ? '📋' : '🏁');
const contestCount = (t: HistoryTerm) => t.weeks.reduce((n, w) => n + w.contests.length, 0);
const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

export function History({ game }: { game: GameState }) {
  const { L, tr } = useI18n();
  const terms = historyByTerm(game);
  const title = (
    <div>
      <h1>📜 {L('紀錄', 'History')} · {game.player.name}</h1>
      <span class="muted">{L(`${game.log.length} 週 · ${game.results.length} 場比賽`, `${plural(game.log.length, 'week')} · ${plural(game.results.length, 'contest')}`)}</span>
    </div>
  );
  const actions = (
    <>
      <Button command={{ type: 'download', format: 'text' }}>⬇ {L('下載紀錄（文字）', 'Download (text)')}</Button>
      <Button command={{ type: 'download', format: 'json' }}>⬇ {L('下載紀錄（JSON）', 'Download (JSON)')}</Button>
      <Toggles />
      <Button command={{ type: 'historyBack' }} class="primary" hint="Esc">← {L('返回', 'Back')}</Button>
    </>
  );
  return (
    <Page title={title} actions={actions} class={s.history}>
      <Summary game={game} />
      {terms.length > 0 && <Trend game={game} terms={terms} />}
      {terms.map((t, i) => (
        <details key={t.term.key} class={cx('panel', s.term)} open={i === terms.length - 1}>
          <summary>
            <h2>
              {tr(t.term.label)}{' '}
              <span class="muted small">{L(`${t.weeks.length} 週`, `${t.weeks.length} wk`)}{contestCount(t) > 0 && L(` · ${contestCount(t)} 場比賽`, ` · ${plural(contestCount(t), 'contest')}`)}</span>
            </h2>
          </summary>
          {t.weeks.map((w) => <Week key={w.entry.week} week={w} game={game} />)}
        </details>
      ))}
      {!terms.length && <div class="panel"><p class="muted">{L('還沒有紀錄。先過完第一週吧！', 'Nothing recorded yet. Play your first week!')}</p></div>}
    </Page>
  );
}

/** APCS, 學測, awards and qualifications: what the run adds up to so far. */
function Summary({ game }: { game: GameState }) {
  const { L, tr } = useI18n();
  const p = game.player;
  return (
    <div class={cx('panel', s.summary)}>
      <p>
        APCS：{p.apcs
          ? L(`觀念 ${p.apcs.conceptLevel} 級、實作 ${p.apcs.implLevel} 級`, `concept ${p.apcs.conceptLevel}, implementation ${p.apcs.implLevel}`)
          : L('還沒考', 'not taken')}
        {p.gsat !== null && `　${L('學測', 'GSAT')}：${p.gsat} / 60`}
      </p>
      {(p.awards.length > 0 || p.qualifications.length > 0) && (
        <p>
          {p.awards.map((a, i) => <span key={i} class="tag">{tr(a)}</span>)}
          {p.qualifications.map((q) => {
            const [id, year] = q.split('@');
            return <span key={q} class="tag">{tr(CONTESTS[id as ContestId])}（{L(`高${'一二三'[Number(year)]}`, `G${10 + Number(year)}`)}）</span>;
          })}
        </p>
      )}
    </div>
  );
}

// ---------- weeks ----------
function Week({ week: { entry: e, deltas, contests }, game }: { week: HistoryWeek; game: GameState }) {
  const { L, tr, lang } = useI18n();
  const focus = e.focus && TOPIC_BY_ID[e.focus]; // also 'impl' in weeks from when 實作 was a topic
  const changes = formatDelta(deltas, lang);
  return (
    <details class={cx(s.week, contests.length > 0 && s.withContest)}>
      <summary>
        <span class="muted">{tr(e.label)}</span>
        {contests.map((r, i) => <span key={i} class="contest"> {contestMark(r)} {tr(contestName(r.contestId))} {r.score}/{r.maxScore}</span>)}
        {changes && <span class="muted small"> {changes}</span>}
      </summary>
      <div class={s.body}>
        {!!e.plan?.length && <div class="small">{L('計畫', 'Plan')}：{planText(e.plan, lang)}{focus && ` · ${L('專注', 'focus')} ${tr(focus)}`}</div>}
        {e.messages.map((m, i) => <div key={i} class={m.tone}>{tr(m)}</div>)}
        {!e.messages.length && <div class="muted">{L('平凡的一週。', 'An uneventful week.')}</div>}
        {contests.map((r, i) => <Contest key={i} result={r} game={game} />)}
      </div>
    </details>
  );
}

function Contest({ result: r, game }: { result: ResultEntry; game: GameState }) {
  const { L, tr, lang } = useI18n();
  const { days = [] } = r;
  return (
    <div class={s.contest}>
      <div><strong>{contestMark(r)} {contestLine(r, lang, game)}</strong></div>
      <SelectionBlock selection={r.selection} />
      {r.dayEvent && <div class="muted">📢 {tr(r.dayEvent)}</div>}
      {r.review && <div class="review">{`🔍 ${L('賽後檢討', 'Review')}：${tr(r.review)}`}</div>}
      {days.length > 0 && (
        <details>
          <summary>{L('題目與評測紀錄', 'Problems and verdicts')}</summary>
          {days.map((d, i) => (
            <div key={i}>
              {days.length > 1 && (
                <h3>
                  {roundLabel(contestName(r.contestId), i, L)}
                  {r.weeks && <span class="muted small"> {tr(weekInfo(r.weeks[i]).label)}</span>} · {d.score}
                </h3>
              )}
              <Day day={d} />
            </div>
          ))}
        </details>
      )}
    </div>
  );
}

function Day({ day: d }: { day: HistoryDay }) {
  const { L, tr } = useI18n();
  return (
    <>
      <table>
        <thead>
          <tr><th>#</th><th>{L('題目', 'Problem')}</th><th>{L('主題', 'Topic')}</th><th class="num">{L('難度', 'Difficulty')}</th><th>{L('子任務', 'Subtasks')}</th><th class="num">{L('得分', 'Score')}</th></tr>
        </thead>
        <tbody>
          {d.problems.map((pr, i) => (
            <tr key={i}>
              <td>{pr.label}</td><td>{tr(pr.name)}</td><td>{topicNames(pr, L, tr)}</td>
              <td class="num">{pr.difficulty}</td><td class="muted">{pr.subtasks.join(' + ')}</td><td class="num">{d.perProblem[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div class="timeline">
        {d.events.map((ev, i) => {
          const { text, cls } = formatEvent(ev, d.problems, L, tr);
          return <div key={i} class={cls}>{text}</div>;
        })}
        {!d.events.length && <div class="muted">{L('整場都沒有進展⋯⋯', 'No progress the whole contest...')}</div>}
      </div>
    </>
  );
}

// ---------- the trend ----------
const W = 600;
const H = 120;
type Series = (number | null)[];

const latest = (vals: Series) => vals.findLast((v) => v !== null) ?? null;
const whole = (v: number | null) => (v === null ? '—' : Math.round(v));

/** Cut a series at the unknown weeks: the runs of known ones, as polyline points. */
function lines(vals: Series, max: number, x: (i: number) => string) {
  const runs: string[][] = [[]];
  vals.forEach((v, i) => {
    if (v === null) runs.push([]);
    else runs.at(-1)!.push(`${x(i)},${(H - (Math.max(0, Math.min(max, v)) / max) * H).toFixed(1)}`);
  });
  return runs.filter((r) => r.length).map((r) => (r.length === 1 ? `${r[0]} ${r[0]}` : r.join(' ')));
}

/**
 * Average skill and stress (0–100) and rating over the run, with term boundaries
 * and contest weeks marked; then a row per term.
 */
function Trend({ game, terms }: { game: GameState; terms: HistoryTerm[] }) {
  const { L, tr } = useI18n();
  const series = statSeries(game);
  const { weeks } = series;
  const x = (i: number) => (weeks.length === 1 ? W / 2 : (i / (weeks.length - 1)) * W).toFixed(1);
  const ratings = series.rating.filter((v) => v !== null);
  const top = Math.max(1000, Math.ceil(Math.max(0, ...ratings) / 500) * 500);
  const termStarts = weeks.map((_, i) => i).filter((i) => i > 0 && termOf(weeks[i]).key !== termOf(weeks[i - 1]).key);
  const contestWeeks = game.results.map((r) => weeks.indexOf(r.week)).filter((i) => i >= 0);
  const mark = (i: number, k: number, cls: string) => <line key={`${cls}${k}`} class={cls} x1={x(i)} x2={x(i)} y1="0" y2={H} />;
  const line = (vals: Series, max: number, cls: string) => lines(vals, max, x).map((points, k) => <polyline key={`${cls}${k}`} class={cls} points={points} />);
  const legend = (cls: string, text: ComponentChildren) => <span class={cx(s.key, cls)}>{text}</span>;
  return (
    <div class="panel">
      <h2>{L('三年走勢', 'Over time')}</h2>
      <div class={cx('small', s.legend)}>
        {legend(s.skill, <>{L('平均能力', 'Avg. skill')} {whole(latest(series.avgSkill))}</>)}
        {legend(s.stress, <>{L('壓力', 'Stress')} {whole(latest(series.stress))}</>)}
        {ratings.length > 0 && legend(s.rating, <>Rating {whole(latest(series.rating))} <span class="muted">({L('右軸', 'right axis')} 0–{top})</span></>)}
        {legend('muted', L('比賽', 'Contests'))}
      </div>
      <svg class={s.chart} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={L('平均能力、壓力與 Rating 的變化', 'Average skill, stress and rating over time')}>
        {termStarts.map((i, k) => mark(i, k, s.termLine))}
        {contestWeeks.map((i, k) => mark(i, k, s.contestLine))}
        {line(series.stress, 100, s.stress)}
        {line(series.avgSkill, 100, s.skill)}
        {line(series.rating, top, s.rating)}
      </svg>
      <table>
        <thead>
          <tr><th>{L('學期', 'Term')}</th><th class="num">{L('平均能力', 'Avg. skill')}</th><th class="num">{L('壓力', 'Stress')}</th><th class="num">{L('成績', 'Grades')}</th><th class="num">Rating</th><th class="num">{L('比賽', 'Contests')}</th></tr>
        </thead>
        <tbody>
          {terms.map((t) => (
            <tr key={t.term.key}>
              <td>{tr(t.term.label)}</td>
              {[avgSkill(t.end), t.end?.stress, t.end?.grades, t.end?.rating].map((v, i) => <td key={i} class="num">{whole(v ?? null)}</td>)}
              <td class="num">{contestCount(t)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="muted small">{L('表中是每學期最後一週的狀態。', 'Each row shows the last week of the term.')}</p>
    </div>
  );
}
