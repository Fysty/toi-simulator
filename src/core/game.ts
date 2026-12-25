// The game: a three-year week loop with scheduled contests, the TOI selection
// and an ending. Public entry point; the code lives in src/core/game/:
//   week.ts       newGame, advanceWeek: activities, drift, events, burnout, log
//   schedule.ts   calendar queries: slots, eligibility, staged rounds, upcoming
//   contests.ts   scheduled contests, staged camps, the pending-contest API,
//                 applying results
//   selection.ts  TOI selection glue: 複選 / 第二階段 scores, the 決選
//   end.ts        the ending and 看結局
//   leave.ts      公假: leaveChance, requestLeave (parents and 好感: ../parents.ts)
//
// The whole game state is plain JSON (no classes, no functions) so it can be
// saved to localStorage and replayed from a seed; saves are versioned and
// migrated on load (save.ts).
export { SAVE_VERSION, loadSave, migrateSave } from './save.ts';
export { newGame, advanceWeek, CREDIT_FAIL_SCORE, GRADES_MOOD_FROM, MAKE_UP_WEEKS } from './game/week.ts';
export { slotsFor, makeUpThisWeek, awayOnBreak, eventName, isEligible, roundName, upcomingEvents } from './game/schedule.ts';
export {
  isContestEntered,
  enterPendingContest,
  contestAction,
  nextContestDay,
  autoPlayPendingContest,
  finishPendingContest,
} from './game/contests.ts';
export { campThisWeek, leaveBlock, leaveChance, requestLeave, weeksToContest, LEAVE_MIN_FAVOUR } from './game/leave.ts';
export type { LeaveBlock } from './game/leave.ts';
export { pendingResult } from './game/selection.ts';
export { seeEnding, endingShown } from './game/end.ts';
