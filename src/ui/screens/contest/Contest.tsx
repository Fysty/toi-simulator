import type { GameState } from '../../../core/types.ts';
import { isTimeOver, shownSession } from '../../contest/state.ts';
import { ui } from '../../store.ts';
import { Live } from './Live.tsx';
import { Queue } from './Queue.tsx';
import { DayEnd, Final, Interim } from './Results.tsx';

/** The contest that was entered, whatever stage it is at. */
export function Contest({ game }: { game: GameState }) {
  const session = game.pendingContest!;
  const live = shownSession(ui.contest, session);
  if (live) return <><Live game={game} session={live} ended={isTimeOver(ui.contest, session)} />{ui.entering && <Queue session={live} player={game.player} />}</>;
  if (session.awaitingRound) return <Interim session={session} />;
  return session.dayOver ? <DayEnd session={session} /> : <Final game={game} session={session} />;
}
