import type { GameState } from '../../../core/types.ts';
import { dateOf, DAY_NAMES, schoolBreaks, type CalendarEvent } from '../../calendarModel.ts';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import s from './ComingUp.module.css';
import { Lock } from './Timetable.tsx';

const WEEKS_AHEAD = 14;

/** The next events and school breaks. week: the one on the header; before a contest game.week is already the next one. */
export function ComingUp({ game, events, week }: { game: GameState; events: CalendarEvent[]; week: number }) {
  const { L, tr, lang } = useI18n();
  const next = events.filter((e) => e.week >= game.week && e.week < game.week + WEEKS_AHEAD && e.kind !== 'flavor').slice(0, 4);
  const when = (eventWeek: number, on: number) => {
    const n = eventWeek - week;
    const day = DAY_NAMES[lang][on];
    if (n === 0) return L(`本週${day}`, `This ${day}`);
    return n === 1 ? L(`下週${day}`, `Next ${day}`) : L(`${n} 週後`, `${n} weeks`);
  };
  const date = (w: number, day: number) => {
    const { m, d } = dateOf(w, day);
    return `${m}/${d}`;
  };
  const breaks = schoolBreaks(week);
  const left = breaks.now ? breaks.now.to - week + 1 : 0; // counting this week
  return (
    <section class={cx('panel', s.soon)}>
      <h2>{L('接下來', 'Coming up')}</h2>
      <ul class="plain">
        {next.map((e, i) => (
          <li key={i} class={cx(e.week === week && s.now, !e.eligible && 'muted')}>
            <i class={cx(s.dot, s[e.kind])} /><span>{when(e.week, e.on)}</span><b>{tr(e.name)}</b><Lock event={e} />
          </li>
        ))}
        {!next.length && <li class="muted">{L('近期沒有大事。', 'Nothing big coming up.')}</li>}
      </ul>
      <ul class={cx('plain', s.breaks)}>
        {breaks.now && (
          <li>
            <i class={cx(s.dot, s.rest)} /><span>{left === 1 ? L('最後一週', 'Last week') : L(`剩 ${left} 週`, `${left} wk left`)}</span>
            <b>{tr(breaks.now)}</b><small>{L('到', 'until')} {date(breaks.now.to, 6)}</small>
          </li>
        )}
        {breaks.next && (
          <li>
            <i class={cx(s.dot, s.rest)} /><span>{when(breaks.next.from, 0)}</span>
            <b>{tr(breaks.next)}</b><small>{date(breaks.next.from, 0)} – {date(breaks.next.to, 6)}</small>
          </li>
        )}
      </ul>
    </section>
  );
}
