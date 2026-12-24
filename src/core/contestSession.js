// The contest engine's public entry point. The code lives in src/core/contest/:
//   rules.js     tuning constants and per-problem progress helpers
//   run.js       one contest day: clock, submissions, actions, judging
//   sets.js      subtask sets and coverage: chance, minutes, gain
//   beliefs.js   the player's guess at a problem's hidden topics
//   policy.js    the greedy AI (NPCs, auto-play, headless)
//   session.js   whole contests: days, staged rounds, day breaks, finalizing
//   view.js      what the player may see (never true values for unread problems)
//   review.js    賽後檢討
//   migrate.js   old-save normalizing
// This file re-exports the same names it always had, so importers don't change.
export {
  SUBMIT_GAP,
  FINAL_WINDOW,
  FINAL_GAP,
  INSIGHT_FAIL,
  INSIGHT_NEAR,
  INSIGHT_CAP,
  FRESH_RATE,
  FRESH_CAP,
  readMinutes,
  freshEyes,
  retryBonus,
} from './contest/rules.js';
export { newRun, canAct, actRun, runSummary } from './contest/run.js';
export { coverClosure, attemptInfo } from './contest/sets.js';
export { normalizeRun } from './contest/migrate.js';
export { autoAction, finishRunAuto, simulateRun } from './contest/policy.js';
export {
  roundGap,
  startContest,
  nextDay,
  startNextRound,
  roundStanding,
  act,
  autoFinish,
  currentScore,
  finalizeContest,
  runContest,
} from './contest/session.js';
export { estimatedDifficulty, perceivedAttempt, perceivedInfo, problemView } from './contest/view.js';
export { contestReview } from './contest/review.js';
export { cutoffGap } from './contest/ranking.js';
