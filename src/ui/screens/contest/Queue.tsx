import { CONTESTS } from '../../../data/contests.ts';
import type { GameState, Session } from '../../../core/types.ts';
import { Paths } from '../../components/Pixel.tsx';
import { roundLabel } from '../../contest/labels.ts';
import { useI18n } from '../../i18n.ts';
import { lookOf } from '../../pixel/look.ts';
import { queueScene, WALK } from '../../pixel/queue.ts';
import { withRegion } from '../../region.ts';
import s from './Queue.module.css';

/** Everybody queues for the computer room, and in you go. Only there while ui.entering. */
export function Queue({ session, game }: { session: Session; game: GameState }) {
  const { L, tr } = useI18n();
  const def = CONTESTS[session.contestId];
  const { w, h, back, people, front } = queueScene(def.id, lookOf(game.player));
  return (
    <div class={s.queue} aria-hidden="true" style={{ '--walk': `${WALK}px` }}>
      <svg viewBox={`0 0 ${w} ${h}`} shape-rendering="crispEdges" preserveAspectRatio="xMidYMid slice">
        <Paths of={back} />
        <g class={s.walk}>
          {people.map((p, i) => (
            <g key={i} transform={`translate(${p.x} ${p.y})`}>
              <g class={s.step} style={{ '--i': String(i % 3) }}>
                <Paths of={p.picture} />
                {p.you && <path class={s.you} d="M22 0h7v1h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1z" />}
              </g>
            </g>
          ))}
        </g>
        <Paths of={front} />
        <text x="155" y="19.6" text-anchor="middle">{L('電腦教室', 'Computer Room')}</text>
      </svg>
      <div class={s.name}>
        <strong>{tr(withRegion(def, def.id, game, true))}</strong>
        {session.nDays > 1 && <span>{roundLabel(def, session.day, L)}</span>}
      </div>
    </div>
  );
}
