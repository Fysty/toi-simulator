import type { GameState } from '../../../core/types.ts';
import { weekRange } from '../../calendarModel.ts';
import { Message } from '../../components/Message.tsx';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import { ui } from '../../store.ts';
import s from './Journal.module.css';

const WEEKS_SHOWN = 26;
/** Weeks with one of these get a star. */
const BIG = new Set(['burnout', 'cut', 'award', 'qualify', 'national_team', 'gsat', 'training_invite']);

/** The last half year, newest week first. */
export function Journal({ game }: { game: GameState }) {
  const { L } = useI18n();
  const weeks = game.log.slice(-WEEKS_SHOWN).reverse();
  return (
    <section class={cx('panel', s.journal)}>
      <h2>{L('週記', 'Journal')}</h2>
      <div class={s.pages}>
        {weeks.map((w, i) => (
          <article key={w.week} class={cx(s.week, i === 0 && s.latest, w.messages.some((m) => m.art && BIG.has(m.art)) && s.big)}>
            <div class={s.when}>{weekRange(w.week)}</div>
            {w.messages.map((m, k) => <Message key={k} message={m} isNew={i === 0 && k >= ui.newFrom} />)}
            {!w.messages.length && <div class="muted">{L('平凡的一週。', 'An uneventful week.')}</div>}
          </article>
        ))}
        {!weeks.length && (
          <p>{L('開學前的暑假。桌上只有一台電腦，和還沒寫過幾行的程式。先排好這週的計畫吧！', 'Summer before high school. A desk, a computer, and barely a line of code written. Plan your first week!')}</p>
        )}
      </div>
    </section>
  );
}
