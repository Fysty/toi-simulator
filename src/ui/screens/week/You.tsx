// You: the room, the numbers, the skills and the rating.
import { weekInfo } from '../../../core/calendar.ts';
import type { GameState, Stats } from '../../../core/types.ts';
import { TOPICS } from '../../../data/topics.ts';
import { Button, Kbd } from '../../components/controls.tsx';
import { StatRow } from '../../components/Meter.tsx';
import { Scene } from '../../components/Pixel.tsx';
import { Sparkline } from '../../components/RatingGraph.tsx';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import { moodOf, roomScene, type Mood } from '../../pixel/scenes.ts';
import { titleOf } from '../../rating.ts';
import { shownStats, type StatDelta } from '../../stats.ts';
import { ui } from '../../store.ts';
import s from './You.module.css';

const MOOD: Record<Mood, [zh: string, en: string]> = {
  normal: ['普通的一天', 'An ordinary day'],
  happy: ['狀態很好！', 'Feeling great!'],
  tired: ['好累⋯⋯', 'So tired...'],
  worried: ['壓力好大', 'Under pressure'],
  burnout: ['燃燒殆盡', 'Burned out'],
};

export function You({ game }: { game: GameState }) {
  const { L } = useI18n();
  const p = game.player;
  const last = game.log.at(-1);
  // What last week changed (saves from before the history have no snapshot).
  const before = game.log.length > 1 ? game.log.at(-2)!.stats : last ? game.startStats : null;
  const { now, delta } = shownStats(p, before);
  const art = last?.messages.some((m) => m.art === 'typhoon') ? 'typhoon' : null;
  const mood = L(...MOOD[moodOf(p)]);
  return (
    <section class={cx('panel', s.you)}>
      <div class={s.room}>
        <Scene picture={roomScene(p, { month: weekInfo(last?.week ?? 0).month, art, label: mood })} />
        <span class={s.mood}>{mood}</span>
      </div>
      <StatRow label={L('體力', 'Energy')} value={now.energy} warn={p.energy < 25} delta={delta.energy} />
      <StatRow label={L('壓力', 'Stress')} value={now.stress} warn={p.stress > 75} delta={delta.stress} upIsBad />
      <StatRow label={L('動力', 'Motivation')} value={now.motivation} delta={delta.motivation} />
      <StatRow label={L('在校成績', 'Grades')} value={now.grades} warn={p.grades < 60} delta={delta.grades} />
      <Skills now={now} delta={delta} />
      <div class={s.apcs}>
        APCS{' '}
        {p.apcs ? (
          <>
            <span>{L('觀念', 'Concept')} <strong>{p.apcs.conceptLevel}</strong></span>
            <span>{L('實作', 'Implementation')} <strong>{p.apcs.implLevel}</strong></span>
          </>
        ) : <small>{L('還沒考', 'Not taken yet')}</small>}
      </div>
      <RatingBox game={game} />
    </section>
  );
}

/** Always visible: 9 topics (click to focus) and the two contest skills. */
function Skills({ now, delta }: { now: Stats; delta: StatDelta }) {
  const { L, tr } = useI18n();
  return (
    <div class={s.skills}>
      <h2>{L('能力', 'Skills')} <small>{L('點主題換專注', 'click a topic to focus')} <span class="key-hint"><Kbd>⇧↑</Kbd><Kbd>⇧↓</Kbd></span></small></h2>
      {TOPICS.map((t) => {
        const on = t.id === ui.prefs.focus;
        return (
          <Button key={t.id} command={{ type: 'focus', topic: t.id }} class={cx(s.skill, on && s.on)} title={tr(t)} aria-pressed={on}>
            <StatRow label={tr(t)} value={now.skills[t.id]} delta={delta.skills?.[t.id]} />
          </Button>
        );
      })}
      <hr />
      <div class={s.skill}><StatRow label={L('手速', 'Speed')} value={now.speed} delta={delta.speed} /></div>
      <div class={s.skill}><StatRow label={L('除錯', 'Debugging')} value={now.debug} delta={delta.debug} /></div>
    </div>
  );
}

function RatingBox({ game }: { game: GameState }) {
  const { L } = useI18n();
  const { rating, ratingHistory = [] } = game.player;
  const title = rating === null ? null : titleOf(rating);
  return (
    <Button command={{ type: 'drawer', drawer: 'rating' }} class={s.rating}>
      <span>Rating <strong class={title?.cls}>{rating ?? '—'}</strong><small>{title?.name ?? L('還沒打過線上比賽', 'No online contest yet')}</small><Kbd>G</Kbd></span>
      <Sparkline history={ratingHistory} />
    </Button>
  );
}
