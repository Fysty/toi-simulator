// The main screen: you (left), this week's plan (middle), what is coming and the
// journal (right).
import { weekInfo } from '../../../core/calendar.ts';
import { makeUpThisWeek } from '../../../core/game.ts';
import type { GameState } from '../../../core/types.ts';
import { calendarEvents, shownWeek, weekRange } from '../../calendarModel.ts';
import { Button, HistoryButton, Toggles } from '../../components/controls.tsx';
import { EventCard, RatingDrawer, RoadmapDrawer } from '../../components/Overlays.tsx';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import { ui } from '../../store.ts';
import { Banner } from './Banner.tsx';
import { ComingUp } from './ComingUp.tsx';
import { Journal } from './Journal.tsx';
import { Planner } from './Planner.tsx';
import s from './Week.module.css';
import { You } from './You.tsx';

export function Week({ game }: { game: GameState }) {
  const { L } = useI18n();
  const waiting = !!(game.pendingContest || game.ending);
  const week = shownWeek(game);
  const info = weekInfo(week);
  const events = calendarEvents(game);
  return (
    <>
      <div class={cx(s.screen, ui.anim && ui.cards[0]?.art === 'burnout' && s.drained)}>
        <header class="top">
          <div class={s.who}>
            <h1>{game.player.name}</h1>
            <span class={s.date}>{L(`高${'一二三'[info.grade - 10]}`, `Grade ${info.grade}`)}　{weekRange(week)}</span>
            {info.vacation && <span class="tag">{L('放假中', 'On break')}</span>}
            {makeUpThisWeek({ week, player: game.player }) && <span class="tag">{L('重補修', 'Make-up classes')}</span>}
            <span class="muted small">{L(`第 ${week + 1} / 156 週`, `Week ${week + 1} of 156`)}</span>
          </div>
          <nav class="row"><Button command={{ type: 'drawer', drawer: 'roadmap' }} hint="R">🗺️ {L('路線圖', 'Roadmap')}</Button><HistoryButton /><Toggles /><Button command={{ type: 'reset' }}>{L('重新開始', 'New game')}</Button></nav>
        </header>
        <main class={s.desk}>
          <You game={game} week={week} events={events} />
          {waiting ? <Banner game={game} class={cx('panel', s.plan)} /> : <Planner game={game} events={events} class={cx('panel', s.plan)} />}
          <div class={s.side}><ComingUp game={game} events={events} week={week} /><Journal game={game} /></div>
        </main>
      </div>
      {ui.drawer === 'rating' && <RatingDrawer game={game} />}
      {ui.drawer === 'roadmap' && <RoadmapDrawer game={game} />}
      {ui.cards.length > 0 && <EventCard card={ui.cards[0]} game={game} />}
    </>
  );
}
