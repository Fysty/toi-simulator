// Instead of the plan: a contest waiting to be entered, or the game's end, each
// behind its own button, so this week's journal can be read first.
import type { GameState } from '../../../core/types.ts';
import { CONTESTS } from '../../../data/contests.ts';
import { PrimaryButton } from '../../components/controls.tsx';
import { Scene } from '../../components/Pixel.tsx';
import { roundLabel } from '../../contest/labels.ts';
import { cx } from '../../cx.ts';
import { withRegion } from '../../region.ts';
import { useI18n } from '../../i18n.ts';
import { lookOf } from '../../pixel/look.ts';
import { contestScene, picture } from '../../pixel/scenes.ts';
import s from './Banner.module.css';

export function Banner({ game, class: cls }: { game: GameState; class: string }) {
  const { L, tr } = useI18n();
  const p = game.player;
  const session = game.pendingContest;
  if (!session) {
    return (
      <section class={cx(cls, s.banner)}>
        <Scene picture={picture('graduation', p)} />
        <h2>{L('高中三年結束了', 'High school is over')}</h2>
        <p>{L('最後一週的事都寫在週記裡。', 'The last week is in the journal.')}</p>
        <PrimaryButton command={{ type: 'ending' }}>{L('看結局', 'See the ending')}</PrimaryButton>
      </section>
    );
  }
  const def = CONTESTS[session.contestId];
  const name = tr(withRegion(def, def.id, game, true));
  const label = roundLabel(def, session.day, L);
  const round = session.staged && session.nDays > 1 ? L(label, `, ${label}`) : '';
  return (
    <section class={cx(cls, s.banner)}>
      <Scene picture={contestScene(session.contestId, { look: lookOf(p), mood: p.stress > 70 ? 'worried' : 'calm' })} />
      <h2>{L(`${name}${round}開始了`, `The ${name}${round} begins`)}</h2>
      <p>{L('先看看週記，這週發生了什麼事。準備好就進場。', 'Look over the journal first, then go in when you are ready.')}</p>
      <PrimaryButton command={{ type: 'enter' }}>{L('進入比賽', 'Enter the contest')}</PrimaryButton>
    </section>
  );
}
