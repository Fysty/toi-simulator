// Interactive contest sessions.
//
// A contest is played one action at a time against a "day run": the clock,
// the problems of the current day, per-problem progress and a verdict log.
// The player drives it through act(); NPCs drive the very same engine with
// autoAction(), a greedy policy that reads every problem and then picks the
// subtask whose solution has the best P(solve) × points / minutes, on true
// values. The player's auto play (自動打完, headless play) cycles through
// the paper and uses the same thinking and writing actions as a human.
//
// Information: a problem shows only its label and title until it is read.
// Reading reveals subtasks, coverage and a first guess at its topics.
// Thinking reveals difficulty and coding estimates. The true topics stay
// hidden until the contest ends. Work sharpens the guess.
// The UI reads problems only through problemView() / perceivedAttempt(), which never expose true values.
//
// Manual play: think until a discovery or the chosen limit. Only write a
// known solution. Testing, repairing and submitting all use the same draft.
// APCS and NPCs can bundle a fresh idea and submission into an attempt.
//
// Subtask sets: an attempt names a set S of unsolved subtasks and writes one
// solution for it; on AC every subtask in S ∪ covers(S) is solved. A failed
// idea fails the subtasks that were too hard (and anything covering them), not
// the whole problem.
//
// A failed idea is never a dead end (user's notes: 「感覺想不到卡住直接啥事不能
// 做太苦了」). Failed subtasks stay attemptable (換個角度再想). Each failed try
// leaves insight on the subtask (and a little on the subtasks it covers or is
// covered by), and time away from it since the last fail gives a fresh-eyes
// bonus. Both add to effective skill on the next try. `stuck` (every unsolved
// subtask failed) is only shown to the player; it blocks nothing.
//
// Everything here is plain JSON (it is saved to localStorage mid-contest) and
// all randomness goes through the caller's seeded rng (state.rng in a game).
//
// The contest engine's public entry point. The code lives in src/core/contest/:
//   rules.ts     tuning constants and per-problem progress helpers
//   ideas.ts     persistent thinking progress and implementation costs
//   run.ts       one contest day: clock, submissions, actions, judging
//   stress.ts   draft testing, reusable tools and counterexamples
//   sets.ts      subtask sets and coverage: chance, minutes, gain
//   beliefs.ts   the player's guess at a problem's hidden topics
//   policy.ts    NPCs, auto-play and headless play
//   session.ts   whole contests: days, staged rounds, day breaks, finalizing
//   view.ts      what the player may see (never true values for unread problems)
//   review.ts    賽後檢討
//   migrate.ts   old contest shapes → current (used once on load by ../save.ts)
// This file re-exports the same names it always had, so importers don't change.
export {
  REST_MINUTES,
  SUBMIT_GAP,
  FINAL_WINDOW,
  INSIGHT_FAIL,
  INSIGHT_NEAR,
  INSIGHT_CAP,
  FRESH_RATE,
  FRESH_CAP,
  readMinutes,
  freshEyes,
  retryBonus,
} from './contest/rules.ts';
export { BLIND_SPOT_MINUTES, THINK_BUDGETS, SIMPLIFY_MINUTES, SIMPLIFY_FACTOR, canCode } from './contest/ideas.ts';
export { newRun, canAct, actRun, runSummary } from './contest/run.ts';
export { stressOptions, stressChoices, untestableTargets } from './contest/stress.ts';
export { coverClosure, attemptInfo } from './contest/sets.ts';
export { autoAction, playerAutoAction, finishRunAuto, simulateRun } from './contest/policy.ts';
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
} from './contest/session.ts';
export { type PerceivedAttempt, estimatedDifficulty, perceivedView, perceivedAttempt, perceivedInfo, problemView } from './contest/view.ts';
export { contestReview } from './contest/review.ts';
export { cutoffGap } from './contest/ranking.ts';
