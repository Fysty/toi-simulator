// After a contest day: the day break, the break between rounds, and the results.
import { Fragment } from 'preact';
import { questionReview } from '../../../core/contest/debrief.ts';
import { roundStanding } from '../../../core/contestSession.ts';
import { pendingResult } from '../../../core/game.ts';
import { apioTeamLine, topicNames } from '../../../core/history.ts';
import { WEIGHTS } from '../../../core/selection.ts';
import type { CompactProblem, FinalizedResult, GameState, Progress, RunSummary, Session } from '../../../core/types.ts';
import { CONTESTS } from '../../../data/contests.ts';
import { TOPIC_BY_ID } from '../../../data/topics.ts';
import { Count } from '../../components/Count.tsx';
import { Page, PrimaryButton } from '../../components/controls.tsx';
import { Scene } from '../../components/Pixel.tsx';
import { GapLine, SelectionBlock } from '../../components/Selection.tsx';
import { roundLabel } from '../../contest/labels.ts';
import { placeAt, scoreBar, type ScoreBar } from '../../contest/standing.ts';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import { ui } from '../../store.ts';
import { withRegion } from '../../region.ts';
import { lookOf } from '../../pixel/look.ts';
import { contestScene, picture } from '../../pixel/scenes.ts';
import { Debrief } from './Debrief.tsx';
import s from './Results.module.css';

const FINISH = { type: 'contest', act: 'finish' } as const;

/** Your topic guesses next to the true topics. */
function Guesses({ progress, problem }: { progress: Progress; problem: CompactProblem }) {
  const { L, tr } = useI18n();
  if (!progress.read || !progress.belief.length) return <span class="muted">{L('沒讀', 'not read')}</span>;
  const truth = new Set([...(problem.topics ?? []).map((t) => t.id), problem.primary]);
  return (
    <>
      {progress.belief.slice(0, 3).map((b, k) => {
        const hit = truth.has(b.id);
        return <Fragment key={b.id}>{k > 0 && L('・', ' · ')}<span class={hit ? 'good' : 'bad'}>{hit ? '✓' : '✗'} {tr(TOPIC_BY_ID[b.id])} {Math.round(b.conf * 100)}%</span></Fragment>;
      })}
    </>
  );
}

/** The problems of a finished day. detail: how it went, to show the guesses. */
function ProblemTable({ day, detail }: { day: { problems: CompactProblem[]; run: RunSummary }; detail?: Progress[] }) {
  const { L, tr } = useI18n();
  return (
    <table class={s.reviewTable}>
      <thead>
        <tr><th>#</th><th>{L('題目', 'Problem')}</th><th>{L('主題', 'Topic')}</th>{detail && <th>{L('你的猜測', 'Your guess')}</th>}<th class="num">{L('難度', 'Difficulty')}</th><th class="num">{L('得分', 'Score')}</th></tr>
      </thead>
      <tbody>
        {day.problems.map((pr, i) => (
          <tr key={i}>
            <td>{pr.label}</td>
            <td>
              {tr(pr.name)}
              {detail?.[i] && <small class={s.decision}>{tr(questionReview({ ...day, detail }, i))}</small>}
            </td>
            <td>{topicNames(pr, L, tr)}</td>
            {detail && <td class="small">{detail[i] && <Guesses progress={detail[i]} problem={pr} />}</td>}
            <td class="num">{pr.difficulty}</td><td class="num">{day.run.perProblem[i]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const at = (percent: number) => `${Math.max(0, Math.min(100, percent)).toFixed(1)}%`;

/** The score first; the lines only come in when the place is out. */
function ScoreRow({ bar }: { bar: ScoreBar }) {
  const { L } = useI18n();
  const name = { cutoff: L('晉級線', 'cutoff'), gold: L('金牌', 'gold'), silver: L('銀牌', 'silver'), bronze: L('銅牌', 'bronze') };
  return (
    <div class={cx(s.row, s.scoreRow, s.step1)}>
      <span>{bar.weighted ? L('複選成績', 'Stage-1 score') : L('得分', 'Score')}</span>
      <div class={s.track}>
        <i style={{ width: at((bar.score / bar.max) * 100) }} />
        {bar.lines.map(({ kind, score }) => <b key={kind} data-line={kind} class={cx(s.line, kind !== 'cutoff' && s[kind], s.step3)} style={{ left: at((score / bar.max) * 100) }}><small>{name[kind]} {score}</small></b>)}
      </div>
    </div>
  );
}

/** The place: from the last one to yours. */
function PlaceRow({ result: r }: { result: FinalizedResult }) {
  const { L } = useI18n();
  return (
    <div class={cx(s.row, s.placeRow, s.step2)}>
      <span>{L('排名', 'Place')}</span>
      <div class={s.track}>
        <b class={s.me} style={{ left: at(placeAt(r)) }} />
        <small>{L(`第 ${r.fieldSize} 名`, `#${r.fieldSize}`)}</small><small>{L('第 1 名', '#1')}</small>
      </div>
    </div>
  );
}

const PAPER = ['#cf4b42', '#f0be4a', '#3f8f68', '#3d78b8', '#a779c4'];
/** It rains once, for getting through; an award alone can come with 「差 N 分晉級」. */
const Confetti = () => (
  <div class={s.confetti} aria-hidden="true">
    {Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: PAPER[i % 5], '--late': `${(i * 53) % 700}ms`, '--drift': `${((i * 29) % 80) - 40}px` }} />)}
  </div>
);

/** The final results of a contest. */
export function Final({ game, session }: { game: GameState; session: Session }) {
  const { L, tr } = useI18n();
  const def = CONTESTS[session.contestId];
  const r = pendingResult(game);
  if (!r) return null;
  const p = game.player;
  const sel = r.selection;
  const rankLabel = sel?.stage === 'prelim' ? L('複選第', 'Stage-1 rank ') : sel?.stage === 'stage2' ? L('模擬競試第', 'Mock rank ') : L('第', 'Rank ');
  const scene = r.award || r.qualified
    ? picture(r.qualified === 'ioi' ? 'national_team' : 'award', p)
    : contestScene(def.id, { look: lookOf(p), mood: (r.gap ?? 0) > 0 ? 'wa' : 'calm', left: 0 });
  return (
    <Page title={<h1>{tr(withRegion(def, def.id, game, true))}　{L('成績揭曉', 'Results')}</h1>}>
      <div class={cx('panel', s.reveal)}>
        {ui.anim && r.qualified && <Confetti />}
        <div class={s.podium}>
          <Scene picture={scene} class={s.step3} />
          <div>
            <div class={cx(s.score, s.step1)}>{L('總分', 'Score')} <strong>{r.score}</strong> / {r.maxScore}</div>
            <ScoreRow bar={scoreBar(def, r, session.npcTotals)} />
            <div class={cx(s.score, s.step2)}>{rankLabel}<strong><Count value={r.rank} from={ui.anim && ui.fresh ? r.fieldSize : undefined} ms={700} delay={900} /></strong>{L(` 名（共 ${r.fieldSize} 人）`, ` of ${r.fieldSize}`)}</div>
            <PlaceRow result={r} />
            <div class={s.step3}>
              {r.award && <div class="gap good">{tr(r.award)}</div>}
              <GapLine result={r} />
              <p>
                {sel ? L('模擬競試最高分', 'Top mock total') : L('最高分', 'Top')} {r.topScore}，{L('中位數', 'median')} {r.median}
                {r.cutoff !== null && !sel && `，${L('晉級線', 'cutoff')} ${r.cutoff}`}
              </p>
              <PrimaryButton command={FINISH}>{ui.preview && !ui.preview.weeklyPlan ? L('重開本場', 'Replay') : L('繼續', 'Continue')}</PrimaryButton>
            </div>
          </div>
        </div>
        <div class={s.step3}>
          <SelectionBlock selection={sel} />
          {r.apioTeamRank !== undefined && (
            <p class="review">📋 {tr(apioTeamLine(r.apioTeamRank))} {L(
              `APIO 佔第二階段 ${WEIGHTS.stage2.apio * 100}%。按「繼續」公布 TOI 決選結果。`,
              `APIO is ${WEIGHTS.stage2.apio * 100}% of stage 2. Press Continue for the TOI final selection.`,
            )}</p>
          )}
          {r.review && <p class="review">{`🔍 ${L('賽後檢討', 'Review')}：${tr(r.review)}`}</p>}
          <Debrief session={session} />
          {r.days.map((d, i) => (
            <div key={i}>
              {r.days.length > 1 && <h3>{roundLabel(def, i, L)}</h3>}
              <ProblemTable day={d} detail={session.days[i]?.detail} />
            </div>
          ))}
        </div>
      </div>
    </Page>
  );
}

/**
 * Between rounds of a staged contest: this round, the running total and an
 * estimated standing against the field's running totals.
 */
export function Interim({ session }: { session: Session }) {
  const { L, tr } = useI18n();
  const def = CONTESTS[session.contestId];
  const st = roundStanding(session, def);
  const day = session.days.at(-1)!;
  const topK = def.qualifies?.topK ?? 12;
  const n = session.dayGap ?? 0;
  const next = L(`第 ${st.round + 1} 場在 ${n} 週後`, `Round ${st.round + 1} is in ${n} week${n === 1 ? '' : 's'}`);
  const stage = session.cohort?.stage;
  const note = stage === 'toi1'
    ? L(
      `排名只是估計：最後依複選成績排名（${st.rounds} 場模擬競試 80% + 平時成績 20%），前 ${topK} 名進二階。平時成績看營隊這幾週的練習、動力和狀態。${next}，這段期間照常過日子。`,
      `The standing is an estimate: the final ranking is the stage-1 score (${st.rounds} mocks 80% + homework & practice 20%), and the top ${topK} go on. Homework counts your practice, motivation and condition in the camp weeks. ${next}; life goes on until then.`,
    )
    : stage === 'toi2'
      ? L(
        `排名只是模擬競試的估計。國手在 APIO 之後的決選決定：複選 40% + 第二階段 60%（模擬競試 75% + 平時 15% + APIO 10%）。${next}。`,
        `The standing is a mock-only estimate. The team is picked after APIO: stage 1 40% + stage 2 60% (mocks 75% + homework 15% + APIO 10%). ${next}.`,
      )
      : L(
        `排名只是估計：最後依 ${st.rounds} 場的總分排名。${next}，這段期間照常過日子。`,
        `The standing is an estimate: the final ranking is on the total over ${st.rounds} rounds. ${next}; life goes on until then.`,
      );
  return (
    <Page title={<h1>{tr(def)}　{L(`第 ${st.round} 場結束`, `Round ${st.round} done`)}</h1>}>
      <div class={cx('panel', s.interim)}>
        <div class={s.score}>{L('這一場', 'This round')} <strong>{st.roundScore}</strong> · {L('累計', 'Total')} <strong>{st.total}</strong> / {st.maxSoFar}</div>
        <div class="gap">{L(`暫列第 ${st.rank} / ${st.fieldSize} 名左右`, `Roughly rank ${st.rank} / ${st.fieldSize} so far`)}</div>
        {st.cutoff !== null && (
          <p>
            {L(`目前晉級線約 ${st.cutoff} 分`, `Current cutoff about ${st.cutoff}`)} ·{' '}
            {st.total >= st.cutoff
              ? <span class="good">{L('暫時在線上', 'above the line for now')}</span>
              : <span class="bad">{L(`還差約 ${st.cutoff - st.total} 分`, `about ${st.cutoff - st.total} short`)}</span>}
          </p>
        )}
        <p class="muted">{note}</p>
        <Debrief session={session} />
        <h3>{roundLabel(def, st.round - 1, L)}</h3>
        <ProblemTable day={day} detail={day.detail} />
        <PrimaryButton command={FINISH}>{L('繼續', 'Continue')}</PrimaryButton>
      </div>
    </Page>
  );
}

/**
 * A day of a same-week multi-day contest (APIO, IOI…) just ended. The next one
 * starts only when the button is pressed.
 */
export function DayEnd({ session }: { session: Session }) {
  const { L, tr } = useI18n();
  const def = CONTESTS[session.contestId];
  const { days } = session;
  const day = days.at(-1)!;
  const total = days.reduce((a, x) => a + x.run.score, 0);
  const max = 100 * days.reduce((a, x) => a + x.problems.length, 0);
  const label = roundLabel(def, days.length - 1, L);
  const left = session.nDays - days.length;
  return (
    <Page title={<h1>{tr(def)}　{L(`${label} 結束`, `${label} done`)}</h1>}>
      <div class={cx('panel', s.interim)}>
        <div class={s.score}>{L('今天', 'Today')} <strong>{day.run.score}</strong> · {L('累計', 'Total')} <strong>{total}</strong> / {max}</div>
        {days.length > 1 && <p class="muted">{days.map((x, i) => `${roundLabel(def, i, L)}: ${x.run.score}`).join(' · ')}</p>}
        <p class="muted">
          {L(`還有 ${left} 天。成績和排名在最後一天結束後公布。`, `${left} more day${left === 1 ? '' : 's'} to go. Scores and ranks come out after the last day.`)}
        </p>
        <h3>{label}</h3>
        <ProblemTable day={day} detail={day.detail} />
        <PrimaryButton command={{ type: 'contest', act: 'nextDay' }}>{L('下一天', 'Next day')}</PrimaryButton>
      </div>
    </Page>
  );
}
