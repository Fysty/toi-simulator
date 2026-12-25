// The week as a timetable: a picture; the row of slots below it is for choosing.
import { ACTIVITIES } from '../../../core/activities.ts';
import type { GameState } from '../../../core/types.ts';
import {
  dateOf, DAY_END, DAY_NAMES, DAY_START, decorBlocks, routineBlocks, timedBlocks, type CalendarEvent, type TimeSlot,
} from '../../calendarModel.ts';
import { Kbd } from '../../components/controls.tsx';
import { Icon } from '../../components/Pixel.tsx';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import { ui } from '../../store.ts';
import { clock, SlotButton, type SlotProps } from './Slot.tsx';
import colours from './Slot.module.css';
import s from './Timetable.module.css';

const HOURS = [8, 10, 12, 14, 16, 18, 20, 22];
const percent = (hours: number) => `${((hours / (DAY_END - DAY_START)) * 100).toFixed(2)}%`;
const place = (b: TimeSlot) => ({ '--d': String(b.day), top: percent(b.from - DAY_START), height: percent(b.to - b.from) });

/** Why an event is not for you. */
export function Lock({ event }: { event: CalendarEvent }) {
  const { L } = useI18n();
  if (event.eligible) return null;
  return <small>{event.skipped ? L('免考', 'exempt') : L('尚無資格', 'not qualified')}</small>;
}

export function Timetable({ game, events, times, plan, slot }: SlotProps & { game: GameState; events: CalendarEvent[] }) {
  const { L, tr, lang } = useI18n();
  const allDay = events.filter((e) => !e.hours);
  return (
    <div class={s.table}>
      <div class={s.days}>
        {DAY_NAMES[lang].map((name, d) => {
          const date = dateOf(game.week, d);
          return <div key={d} class={cx(s.day, d > 4 && s.weekend)}>{name}<b>{date.m}/{date.d}</b></div>;
        })}
      </div>
      {allDay.length > 0 && (
        <div class={s.allDay}>
          {allDay.map((e, i) => (
            <div key={i} class={cx(s.bar, s[e.kind], !e.eligible && s.locked)} style={{ gridColumn: `${e.from + 1}/${e.to + 2}`, gridRow: String(i + 1) }}>
              {tr(e.campName)} <Lock event={e} />
            </div>
          ))}
        </div>
      )}
      <div class={s.body}>
        <div class={s.hours}>{HOURS.map((x) => <span key={x} style={{ top: percent(x - DAY_START) }}>{x}</span>)}</div>
        <div class={s.grid}>
          {[...routineBlocks(game.week, events), ...decorBlocks(game, events)].map((b, i) => (
            <div key={`fixed${i}`} class={cx(s.block, s.fixed, s[b.kind])} style={place(b)}><span>{tr(b.name)}</span></div>
          ))}
          {timedBlocks(events).map(({ event: e, name, ...at }, i) => (
            <div key={`event${i}`} class={cx(s.block, s.event, s[e.kind], !e.eligible && s.locked)} style={place(at)}>
              <span><Icon id={e.kind === 'apcs' ? 'exam' : 'contest'} />{tr(name)}<Lock event={e} /></span>
            </div>
          ))}
          {times.map((t, i) => (
            <SlotButton
              key={i} index={i} activity={plan[i]} on={i === slot} class={cx(s.block, s.slot, i === slot && s.on, ui.gained.includes(i) && colours.gained)} style={place(t)}
              title={`${L(`時段 ${i + 1}`, `Slot ${i + 1}`)} ${clock(t.from)}–${clock(t.to)}`}
            >
              <Icon id={plan[i]} /><span>{tr(ACTIVITIES[plan[i]])}</span><Kbd>{i + 1}</Kbd>
            </SlotButton>
          ))}
        </div>
      </div>
    </div>
  );
}
