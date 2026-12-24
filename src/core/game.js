// The game: a three-year week loop with scheduled contests, the TOI selection
// and an ending. Public entry point; the code lives in src/core/game/:
//   week.js       newGame, advanceWeek: activities, drift, events, burnout, log
//   schedule.js   calendar queries: slots, eligibility, staged rounds, upcoming
//   contests.js   scheduled contests, staged camps, the pending-contest API,
//                 applying results
//   selection.js  TOI selection glue: 複選 / 第二階段 scores, the 決選
//   end.js        the ending and 看結局
//
// The whole game state is plain JSON (no classes, no functions) so it can be
// saved to localStorage and replayed from a seed; saves are versioned and
// migrated on load (save.js).
export { SAVE_VERSION, loadSave, migrateSave } from './save.js';
export { newGame, advanceWeek } from './game/week.js';
export { slotsFor, eventName, isEligible, roundName, upcomingEvents } from './game/schedule.js';
export {
  isContestEntered,
  enterPendingContest,
  contestAction,
  nextContestDay,
  autoPlayPendingContest,
  finishPendingContest,
} from './game/contests.js';
export { pendingResult } from './game/selection.js';
export { seeEnding, endingShown } from './game/end.js';
