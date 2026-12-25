// Contest model, problem generation and ranking: public entry point. The code
// lives in src/core/contest/ (model.js, problems.js, ranking.js, apcs.js,
// legacy.js); the engine itself is re-exported from contestSession.js.
export {
  problemTopics,
  effectiveSkill,
  solveChance,
  pointsFactor,
  solveMinutes,
  bugChance,
  makeNpc,
  playerEntity,
} from './contest/model.ts';
export {
  problemCount,
  topicAffinity,
  topicCountOdds,
  rollTopics,
  pickProblemName,
  subtaskCovers,
  generateProblems,
  compactProblem,
} from './contest/problems.ts';
export { findAward, rankContest } from './contest/ranking.ts';
export { APCS_IMPL, runApcs } from './contest/apcs.ts';
export { simulateRunLegacy } from './contest/legacy.ts';
export { simulateRun } from './contest/policy.ts';
export { runContest } from './contest/session.ts';
