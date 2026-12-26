// You: the room, the numbers, the skills and the rating.
import { weekInfo } from '../../../core/calendar.ts';
import { STRESS_LEARN_FROM } from '../../../core/learning.ts';
import type { GameState, Stats } from '../../../core/types.ts';
import { SCHEDULE } from '../../../data/schedule.ts';
import { TOPICS } from '../../../data/topics.ts';
import { calendarEvents, placeOf, shownWeek, type CalendarEvent } from '../../calendarModel.ts';
import { Button, Kbd } from '../../components/controls.tsx';
import { Count } from '../../components/Count.tsx';
import { StatRow } from '../../components/Meter.tsx';
import { Scene, Still } from '../../components/Pixel.tsx';
import { Sparkline } from '../../components/RatingGraph.tsx';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import { moodOf, type Mood } from '../../pixel/actor.ts';
import { roomScene } from '../../pixel/rooms.ts';
import { titleOf } from '../../rating.ts';
import { homeRegion } from '../../region.ts';
import { shownStats, type StatDelta } from '../../stats.ts';
import { ui } from '../../store.ts';
import s from './You.module.css';

const NEW_YEAR = SCHEDULE.find((e) => e.id === 'lunar_new_year')!.week;
const MOOD: Record<Mood, [zh: string, en: string]> = {
  normal: ['普通的一天', 'An ordinary day'],
  happy: ['狀態很好！', 'Feeling great!'],
  tired: ['好累⋯⋯', 'So tired...'],
  worried: ['壓力好大', 'Under pressure'],
  burnout: ['燃燒殆盡', 'Burned out'],
};

function roomOf(game: GameState, week: number, events: CalendarEvent[], label = '') {
  const last = game.log.at(-1);
  return roomScene(game.player, {
    place: placeOf(game, week, events),
    week,
    month: weekInfo(week).month,
    typhoon: last?.messages.some((m) => m.art === 'typhoon'),
    newYear: weekInfo(week).weekOfYear === NEW_YEAR,
    plan: last?.plan,
    label,
    newAward: game === ui.game && ui.award && !ui.cards.length,
  });
}

/** week: the one on the header. */
export function You({ game, week, events }: { game: GameState; week: number; events: CalendarEvent[] }) {
  const { L } = useI18n();
  const p = game.player;
  const last = game.log.at(-1);
  // What last week changed (saves from before the history have no snapshot).
  const before = game.log.length > 1 ? game.log.at(-2)!.stats : last ? game.startStats : null;
  const { now, delta } = shownStats(p, before);
  // 公假 costs 好感 as soon as it is asked for: then the rows show that instead of last week.
  const asked = game.leave?.week === game.week;
  const favour = (asked ? shownStats(p, last ? last.stats : game.startStats).delta : delta).favour;
  const mood = L(...MOOD[moodOf(p)]);
  return (
    <section class={cx('panel', s.you, ui.news && !ui.cards.length && 'news')}>
      <div class={s.room}>
        <Scene picture={roomOf(game, week, events, mood)} act={ui.act} class={ui.leaving && !ui.cards.length ? s.incoming : undefined} />
        {ui.leaving && <div class={cx(s.page, !ui.cards.length && s.sliding)} aria-hidden="true"><Still picture={roomOf(ui.leaving, shownWeek(ui.leaving), calendarEvents(ui.leaving))} /></div>}
        <span class={s.mood}>{mood}</span>
      </div>
      <StatRow label={L('體力', 'Energy')} value={now.energy} warn={p.energy < 25} delta={delta.energy} />
      <StatRow label={L('壓力', 'Stress')} value={now.stress} warn={p.stress > STRESS_LEARN_FROM} delta={delta.stress} upIsBad />
      <StatRow label={L('動力', 'Motivation')} value={now.motivation} delta={delta.motivation} />
      <StatRow label={L('在校成績', 'Grades')} value={now.grades} warn={p.grades < 60} delta={delta.grades} />
      {/* The keys: asking makes new rows, so they move even if last week's animation was on them.
          好感 gates 公假. How the parents take results stays hidden: the player finds out. */}
      <StatRow key={`teacher${asked}`} label={L('老師好感', 'Teachers')} value={p.favour.teacher} delta={favour?.teacher} news={ui.asked} />
      <StatRow key={`parents${asked}`} label={L('家長好感', 'Parents')} value={p.favour.parents} delta={favour?.parents} news={ui.asked} />
      <Skills now={now} delta={delta} />
      {p.experience && <div class={s.experience}>{L('比賽經驗', 'Contest experience')} <strong>{p.experience.days}</strong> {L('天', p.experience.days === 1 ? 'day' : 'days')}</div>}
      <div class={s.apcs}>
        APCS{' '}
        {p.apcs ? (
          <>
            <span>{L('觀念', 'Concept')} <strong>{p.apcs.conceptLevel}</strong></span>
            <span>{L('實作', 'Implementation')} <strong>{p.apcs.implLevel}</strong></span>
          </>
        ) : <small>{L('還沒考', 'Not taken yet')}</small>}
      </div>
      <Home game={game} />
      <RatingBox game={game} />
    </section>
  );
}

/** Whether the last change went past 20, 40, 60 or 80. */
const reached = (value: number, delta = 0) => delta > 0 && [20, 40, 60, 80].some((m) => Math.round(value) >= m && Math.round(value) - delta < m);

/** Always visible: the topics (click to focus) and the general skills 實作, speed and debugging. */
function Skills({ now, delta }: { now: Stats; delta: StatDelta }) {
  const { L, tr } = useI18n();
  return (
    <div class={s.skills}>
      <h2>{L('能力', 'Skills')} <small>{L('點主題換專注', 'click a topic to focus')} <span class="key-hint"><Kbd>⇧↑</Kbd><Kbd>⇧↓</Kbd></span></small></h2>
      {TOPICS.map((t) => {
        const on = t.id === ui.prefs.focus;
        return (
          <Button key={t.id} command={{ type: 'focus', topic: t.id }} class={cx(s.skill, on && s.on, reached(now.skills[t.id], delta.skills?.[t.id]) && s.reached)} title={tr(t)} aria-pressed={on}>
            <StatRow label={tr(t)} value={now.skills[t.id]} delta={delta.skills?.[t.id]} />
          </Button>
        );
      })}
      <hr />
      <div class={cx(s.skill, reached(now.impl, delta.impl) && s.reached)}><StatRow label={L('實作', 'Implementation')} value={now.impl} delta={delta.impl} /></div>
      <div class={cx(s.skill, reached(now.speed, delta.speed) && s.reached)}><StatRow label={L('手速', 'Speed')} value={now.speed} delta={delta.speed} /></div>
      <div class={cx(s.skill, reached(now.debug, delta.debug) && s.reached)}><StatRow label={L('除錯', 'Debugging')} value={now.debug} delta={delta.debug} /></div>
    </div>
  );
}

/** Where the 區賽 is taken, and how many of that region go on to the 全國賽. */
function Home({ game }: { game: GameState }) {
  const { L, tr } = useI18n();
  const r = homeRegion(game);
  if (!r) return null;
  return (
    <div class={s.home} title={L(`區賽在${r.zh}比，前 ${r.quota} 名晉級全國賽`, `You take the regional in ${r.en}; its top ${r.quota} go to the NHSPC`)}>
      {L('家鄉', 'Home')} <strong>{tr(r)}</strong>
      <small>{L(`全國賽名額 ${r.quota}`, `${r.quota} national place${r.quota === 1 ? '' : 's'}`)}</small>
    </div>
  );
}

function RatingBox({ game }: { game: GameState }) {
  const { L } = useI18n();
  const { rating, ratingHistory = [] } = game.player;
  const title = rating === null ? null : titleOf(rating);
  // The contests of the week that just ended (there can be several).
  const week = game.log.at(-1)?.week;
  const added = ratingHistory.filter((x) => x.week === week).length;
  const before = added ? ratingHistory.at(-1 - added)?.rating : undefined;
  const change = rating !== null && before !== undefined ? rating - before : 0;
  const news = ui.news && !ui.cards.length;
  return (
    <Button command={{ type: 'drawer', drawer: 'rating' }} class={s.rating}>
      <span>Rating <strong class={title?.cls}>{rating === null ? '—' : <Count value={rating} from={news ? before : undefined} ms={350} />}</strong>{change !== 0 && <em class={change > 0 ? 'good' : 'bad'}>{change > 0 ? '+' : '−'}{Math.abs(change)}</em>}<small>{title?.name ?? L('還沒打過線上比賽', 'No online contest yet')}</small><Kbd>G</Kbd></span>
      <Sparkline history={ratingHistory} added={added} />
    </Button>
  );
}
