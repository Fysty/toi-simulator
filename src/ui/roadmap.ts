// The road to the IOI in one school year: when each contest is, what it takes to
// get in, and how far the player is. Pure functions, no DOM. The rules decide who
// gets in (data/contests.ts, core/selection.ts); this only explains them.
import { weekInfo } from '../core/calendar.ts';
import { hasQual } from '../core/player.ts';
import { TEAM_SIZE, WEIGHTS } from '../core/selection.ts';
import type { ContestId, GameState, ResultEntry, Text } from '../core/types.ts';
import { CONTESTS, PRELIM_APCS_LEVEL } from '../data/contests.ts';
import { apcsDates, contestDates, shownWeek } from './calendarModel.ts';
import { homeRegion } from './region.ts';

/** met: done. open: still possible this school year. failed: not any more. */
export type ConditionState = 'met' | 'open' | 'failed';
export interface Condition extends Text {
  state: ConditionState;
}
/**
 * live: going on right now. done: played, see `result`. skipped: 免考.
 * ready: qualified, still to come. locked: not qualified yet. closed: not this year.
 */
export type StopStatus = 'live' | 'done' | 'skipped' | 'ready' | 'locked' | 'closed';
export interface Stop {
  id: ContestId;
  /** Any one of them is enough. */
  conditions: Condition[];
  status: StopStatus;
  result: ResultEntry | null;
  dates: ReturnType<typeof contestDates>;
}

export const ROAD: ContestId[] = ['regional', 'nhspc', 'toiPrelim', 'toi1', 'toi2', 'apio', 'ioi'];

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** This school year's contests, in order. */
export function roadmap(game: GameState): Stop[] {
  const p = game.player;
  const { year } = weekInfo(shownWeek(game));
  const stops = new Map<ContestId, Stop>();
  const live = (id: ContestId) => (game.pendingContest ?? game.roundContest)?.contestId === id;
  const past = (week: number) => week < game.week;

  /** A condition that a contest decides: once that one is over, or out of reach, it is too late. */
  const from = (source: ContestId, met: boolean, zh: string, en: string): Condition => {
    const status = stops.get(source)!.status;
    return { zh, en, state: met ? 'met' : status === 'done' || status === 'closed' || status === 'skipped' ? 'failed' : 'open' };
  };
  const qual = (id: ContestId) => hasQual(p, id, year);
  const topK = (id: ContestId) => CONTESTS[id].qualifies!.topK!;

  const conditions: Record<string, () => Condition[]> = {
    regional: () => [{ zh: '所有人都可以報名', en: 'Open to everyone', state: 'met' }],
    nhspc: () => {
      const { quota, zh, en } = homeRegion(game);
      return [from('regional', qual('nhspc'), `區賽前 ${quota} 名（${zh}）`, `Top ${quota} in the regional (${en})`)];
    },
    toiPrelim: () => {
      const level = p.apcs?.implLevel ?? 0;
      const examLeft = apcsDates(year).some((d) => !past(d.week) && d.week < contestDates('toiPrelim', year).week);
      return [
        from('regional', qual('nhspc'), '晉級全國賽', 'Reach the NHSPC'),
        {
          zh: `APCS 實作 ${PRELIM_APCS_LEVEL} 級以上`, en: `APCS implementation level ${PRELIM_APCS_LEVEL}+`,
          state: level >= PRELIM_APCS_LEVEL ? 'met' : examLeft ? 'open' : 'failed',
        },
      ];
    },
    toi1: () => {
      const { awardTiers = [] } = CONTESTS.nhspc.qualifies!;
      const prized = p.awards.some((a) => a.contestId === 'nhspc' && a.year === year && awardTiers.includes(a.tier));
      return [
        from('nhspc', prized, '全國賽一、二等獎（免初選）', 'NHSPC 1st or 2nd prize (skips the prelim)'),
        from('toiPrelim', qual('toi1') && !prized, `初選前 ${topK('toiPrelim')} 名`, `Top ${topK('toiPrelim')} in the prelim`),
      ];
    },
    toi2: () => [from('toi1', qual('toi2'),
      `一階前 ${topK('toi1')} 名（模擬競試 ${pct(WEIGHTS.prelim.mocks)}、平時成績 ${pct(WEIGHTS.prelim.daily)}）`,
      `Top ${topK('toi1')} of stage 1 (mocks ${pct(WEIGHTS.prelim.mocks)}, homework ${pct(WEIGHTS.prelim.daily)})`)],
    apio: () => [from('toi1', qual('toi2'), '進入二階', 'Reach stage 2')],
    // The 決選 comes right after APIO; whoever is in 二階 can take part in both.
    ioi: () => [from('apio', qual('ioi'),
      `決選前 ${TEAM_SIZE} 名（一階 ${pct(WEIGHTS.final.prelim)}、二階和 APIO ${pct(WEIGHTS.final.stage2)}）`,
      `Top ${TEAM_SIZE} of the final selection (stage 1 ${pct(WEIGHTS.final.prelim)}, stage 2 and APIO ${pct(WEIGHTS.final.stage2)})`)],
  };

  for (const id of ROAD) {
    const dates = contestDates(id, year);
    const list = conditions[id]();
    const result = game.results.find((r) => r.contestId === id && r.year === year) ?? null;
    const { skipIf } = CONTESTS[id];
    const status: StopStatus = live(id) ? 'live'
      : result ? 'done'
      : skipIf && qual(skipIf) ? 'skipped'
      : past(dates.week) ? 'closed'
      : list.some((c) => c.state === 'met') ? 'ready'
      : list.every((c) => c.state === 'failed') ? 'closed' : 'locked';
    stops.set(id, { id, conditions: list, status, result, dates });
  }
  return [...stops.values()];
}
