// How the character takes what just happened in a contest: from the verdicts on
// the page, nothing hidden.
import type { Run, RunEvent } from '../../core/types.ts';
import type { ClipId } from '../pixel/clips.ts';

const SUBMITTED = new Set<RunEvent['kind']>(['ac', 'wa', 'tle', 'hack']);
/** The judge's answer among the latest events, if anything was submitted. */
export const verdictIn = (events: RunEvent[]) => events.findLast((e) => SUBMITTED.has(e.kind));

/** events: the ones the last action added to `run`. */
export function reactionTo(run: Run, events: RunEvent[]): ClipId | null {
  const e = verdictIn(events);
  switch (e?.kind) {
    case 'ac':
      return run.progress[e.problem!].solved.every(Boolean) ? 'cheer' : 'fist';
    case 'wa':
      return 'wa';
    case 'tle':
      return 'tle';
    case 'hack':
      return e.points ? 'smirk' : 'whistle';
  }
  const last = events.findLast((x) => x.kind !== 'event' && x.kind !== 'wait')?.kind;
  switch (last) {
    case 'stuck':
    case 'debugfail':
    case 'optfail':
      return 'stuck';
    case 'read':
      return 'flip';
    case 'rest':
      return 'drink';
    case 'test':
      return 'type';
    case 'timeout':
    case 'blocked':
      return 'fret';
    default:
      return null;
  }
}
