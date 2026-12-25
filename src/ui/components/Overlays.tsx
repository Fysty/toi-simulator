// What covers the week screen: the rating drawer and the event cards.
import type { GameState, Message } from '../../core/types.ts';
import { CARDS } from '../cards.ts';
import type { Command } from '../commands.ts';
import { dispatch } from '../commands.ts';
import { cx } from '../cx.ts';
import { useI18n } from '../i18n.ts';
import { picture } from '../pixel/scenes.ts';
import { titleOf } from '../rating.ts';
import { Button, PrimaryButton } from './controls.tsx';
import { withoutEmoji } from './Message.tsx';
import s from './Overlays.module.css';
import { Scene } from './Pixel.tsx';
import { RatingChart } from './RatingGraph.tsx';
import { GapLine, SelectionBlock } from './Selection.tsx';

const Backdrop = ({ command }: { command: Command }) => <div class={s.backdrop} onClick={() => dispatch(command)} />;

export function RatingDrawer({ game }: { game: GameState }) {
  const { L } = useI18n();
  const { rating, ratingHistory = [] } = game.player;
  const title = rating === null ? null : titleOf(rating);
  return (
    <>
      <Backdrop command={{ type: 'close' }} />
      <div class={cx(s.drawer, 'panel')} role="dialog" aria-label="Rating">
        <div class={s.head}><h2>Rating</h2><Button command={{ type: 'close' }} hint="Esc">{L('關閉', 'Close')}</Button></div>
        <div class={s.body}>
          {title && <h3><strong class={title.cls}>{rating} {title.name}</strong></h3>}
          <RatingChart history={ratingHistory} />
        </div>
      </div>
    </>
  );
}

/** A big moment, one card at a time. The 決選 shows its table instead of a picture. */
export function EventCard({ card, game }: { card: Message; game: GameState }) {
  const { L, tr } = useI18n();
  const name = tr(CARDS[card.art!]);
  const final = card.art === 'toi_final' ? game.results.findLast((r) => r.contestId === 'toiFinal') : undefined;
  const next = <PrimaryButton command={{ type: 'card' }}>{L('繼續', 'Continue')}</PrimaryButton>;
  return (
    <>
      <Backdrop command={{ type: 'card' }} />
      <div class={cx(s.moment, final && s.wide, 'panel')} role="dialog" aria-label={name}>
        {final ? (
          <><h2>{name}</h2><GapLine result={final} /><SelectionBlock selection={final.selection} />{next}</>
        ) : (
          <><Scene picture={picture(card.art!, game.player)} /><h2>{name}</h2><p>{withoutEmoji(tr(card))}</p>{next}</>
        )}
      </div>
    </>
  );
}
