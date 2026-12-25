import type { GameState } from '../../../core/types.ts';
import { isTimeOver, shownSession } from '../../contest/state.ts';
import { ui } from '../../store.ts';
import { Doors } from './Doors.tsx';
import { Live } from './Live.tsx';
import { DayEnd, Final, Interim } from './Results.tsx';

/** The contest that was entered, whatever stage it is at. */
export function Contest({ game }: { game: GameState }) {
  const session = game.pendingContest!;
  const live = shownSession(ui.contest, session);
  if (live) return <><Live game={game} session={live} ended={isTimeOver(ui.contest, session)} />{ui.opening && <Doors session={live} />}</>;
  if (session.awaitingRound) return <Interim session={session} />;
  return session.dayOver ? <DayEnd session={session} /> : <Final game={game} session={session} />;
}
