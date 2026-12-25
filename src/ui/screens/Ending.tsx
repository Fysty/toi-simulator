import type { GameState } from '../../core/types.ts';
import { CONTESTS, contestName } from '../../data/contests.ts';
import { weekRange } from '../calendarModel.ts';
import { HistoryButton, Page, PrimaryButton, Toggles } from '../components/controls.tsx';
import { Message } from '../components/Message.tsx';
import { Scene } from '../components/Pixel.tsx';
import { RatingChart } from '../components/RatingGraph.tsx';
import { cx } from '../cx.ts';
import { useI18n } from '../i18n.ts';
import { withRegion } from '../region.ts';
import { picture } from '../pixel/scenes.ts';
import s from './Ending.module.css';

const MOMENTS = new Set(['burnout', 'cut', 'award', 'qualify', 'national_team', 'gsat', 'training_invite', 'comeback', 'lounge']);

export function Ending({ game }: { game: GameState }) {
  const { L, tr } = useI18n();
  const p = game.player;
  const ending = game.ending!;
  const moments = game.log.flatMap((w) => w.messages.filter((m) => m.art && MOMENTS.has(m.art)).map((m) => ({ week: w.week, m })));
  return (
    <Page title={<h1>{L('結局', 'Ending')}：{tr(ending)}</h1>} actions={<><HistoryButton /><Toggles /></>}>
      <div class={cx('panel', s.ending)}>
        <div class={s.top}>
          <Scene picture={picture('graduation', p, L('畢業照', 'Graduation photo'))} />
          <div>
            <h2>{p.name}</h2>
            <p class={s.text}>{tr(ending.desc)}</p>
            <p>APCS：{p.apcs ? `${p.apcs.conceptLevel} / ${p.apcs.implLevel}` : '—'}　{L('學測', 'GSAT')}：{p.gsat ?? '—'}　Rating：{p.rating ?? '—'}</p>
            <PrimaryButton command={{ type: 'reset' }}>{L('再玩一次', 'Play again')}</PrimaryButton>
          </div>
        </div>
        {p.awards.length > 0 && (
          <>
            <h2>{L('獎狀牆', 'Awards')}</h2>
            <div class={s.wall}>
              {p.awards.map((a, i) => (
                <div key={i} class={cx(s.certificate, s[a.tier])}>
                  <b>{tr(a)}</b><span>{tr(withRegion(CONTESTS[a.contestId], a.contestId, game, true))}</span><span>{L(`高${'一二三'[a.year]}`, `Grade ${10 + a.year}`)}</span>
                </div>
              ))}
            </div>
          </>
        )}
        {moments.length > 0 && (
          <>
            <h2>{L('重要時刻', 'Moments')}</h2>
            <ol class={s.moments}>
              {moments.map(({ week, m }, i) => <li key={i}><span class={s.when}>{weekRange(week)}</span><Message message={m} /></li>)}
            </ol>
          </>
        )}
        {!!p.ratingHistory?.length && <><h2>Rating</h2><RatingChart history={p.ratingHistory} /></>}
        <h2>{L('三年的成績', 'Three years in review')}</h2>
        <Results game={game} />
      </div>
    </Page>
  );
}

/** Every contest played, one line each. */
function Results({ game }: { game: GameState }) {
  const { L, tr } = useI18n();
  return (
    <table>
      <thead>
        <tr><th>{L('比賽', 'Contest')}</th><th>{L('年級', 'Grade')}</th><th class="num">{L('分數', 'Score')}</th><th class="num">{L('排名', 'Rank')}</th><th>{L('結果', 'Result')}</th></tr>
      </thead>
      <tbody>
        {game.results.map((r, i) => (
          <tr key={i}>
            <td>{tr(withRegion(contestName(r.contestId), r.contestId, game, true))}</td>
            <td>{10 + r.year}</td>
            <td class="num">{r.score}/{r.maxScore}</td>
            <td class="num">{r.rank}/{r.fieldSize}</td>
            <td>{tr(r.award)}{r.qualified && ` ${L('晉級', 'to')} ${tr(CONTESTS[r.qualified])}`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
