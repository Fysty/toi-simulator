// The contests of a school year as a flow chart, with what each one takes.
import { weekInfo } from '../../core/calendar.ts';
import { APIO_MEDAL_PLACES } from '../../core/selection.ts';
import type { GameState, Text } from '../../core/types.ts';
import { PRELIM_APCS_LEVEL } from '../../data/contests.ts';
import { apcsDates, shortName, shownWeek } from '../calendarModel.ts';
import { cx } from '../cx.ts';
import { useI18n } from '../i18n.ts';
import { roadmap, type ConditionState, type Stop, type StopStatus } from '../roadmap.ts';
import s from './Roadmap.module.css';

const STATUS: Record<StopStatus, Text> = {
  live: { zh: '進行中', en: 'Going on' },
  done: { zh: '已完成', en: 'Done' },
  skipped: { zh: '免考', en: 'Exempt' },
  ready: { zh: '可以參加', en: 'Qualified' },
  locked: { zh: '還沒達成', en: 'Not yet' },
  closed: { zh: '今年無緣', en: 'Not this year' },
};
const MARK: Record<ConditionState, [mark: string, zh: string, en: string]> = {
  met: ['✓', '已達成', 'met'],
  open: ['○', '還沒達成', 'not yet'],
  failed: ['✕', '今年沒機會了', 'not this year'],
};
const date = ({ m, d }: { m: number; d: number }) => `${m}/${d}`;

/** status: also show how far the player is (not in the opening, where nothing has happened yet). */
export function Roadmap({ game, status = false }: { game: GameState; status?: boolean }) {
  const { L } = useI18n();
  const week = shownWeek(game);
  const { apcs } = game.player;
  return (
    <ol class={s.road}>
      {roadmap(game).map((stop) => <StopCard key={stop.id} stop={stop} status={status} week={week} />)}
      <li class={s.apcs}>
        <h3>{L('APCS 檢測', 'APCS exam')}</h3>
        <span class={s.when}>{apcsDates(weekInfo(week).year).map((d) => date(d.day)).join(L('、', ', '))}</span>
        <p>{L(`一年三次，全部的人都會考。實作 ${PRELIM_APCS_LEVEL} 級以上就能參加 TOI 初選。`, `Three times a year, for everyone. Implementation level ${PRELIM_APCS_LEVEL}+ gets you into the TOI prelim.`)}</p>
        {status && <p>{L('目前實作：', 'Your level: ')}<strong>{apcs ? L(`${apcs.implLevel} 級`, String(apcs.implLevel)) : L('還沒考', 'not taken yet')}</strong></p>}
      </li>
    </ol>
  );
}

function StopCard({ stop: { id, conditions, status: at, result, dates }, status, week }: { stop: Stop; status: boolean; week: number }) {
  const { L, tr } = useI18n();
  const [from, to] = [date(dates.from), date(dates.to)];
  const left = dates.week - week;
  const several = conditions.length > 1;
  return (
    <li class={cx(s.stop, status && s[at])} data-stop={id} data-status={status ? at : undefined}>
      <div class={s.head}>
        <h3>{tr(shortName(id))}</h3>
        {status && <span class={s.badge}>{tr(STATUS[at])}</span>}
      </div>
      <span class={s.when}>
        {from === to ? from : `${from} – ${to}`}
        {status && left > 0 && <small> {L(`還有 ${left} 週`, `in ${left} week${left === 1 ? '' : 's'}`)}</small>}
      </span>
      {several && <small class="muted">{L('達成其中一項：', 'Any one of:')}</small>}
      <ul>
        {conditions.map((c) => (
          <li key={c.en} class={status ? s[c.state] : undefined}>
            {status ? <span class={s.mark} role="img" aria-label={L(MARK[c.state][1], MARK[c.state][2])}>{MARK[c.state][0]}</span> : <span class={s.mark} aria-hidden="true">・</span>}
            {tr(c)}
          </li>
        ))}
      </ul>
      {id === 'apio' && <p>{L(
        `臺灣隊內前 ${APIO_MEDAL_PLACES} 名（含同分）才有得牌資格。所有人的分數都計入決選。`,
        `Only Taiwan’s top ${APIO_MEDAL_PLACES} (including ties) are eligible for medals. All scores count toward selection.`,
      )}</p>}
      {status && result && (
        <p class={s.result}>
          {L(`第 ${result.rank} / ${result.fieldSize} 名`, `Rank ${result.rank} / ${result.fieldSize}`)}
          {result.apioTeamRank !== undefined && L(`・隊內第 ${result.apioTeamRank} 名`, ` · #${result.apioTeamRank} in Taiwan`)}
          {result.award && `・${tr(result.award)}`}
          {result.qualified && L('・晉級！', ' · advanced!')}
        </p>
      )}
    </li>
  );
}
