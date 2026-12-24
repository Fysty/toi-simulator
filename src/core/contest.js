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
} from './contest/model.js';
export {
  problemCount,
  topicAffinity,
  topicCountOdds,
  rollTopics,
  pickProblemName,
  subtaskCovers,
  generateProblems,
  compactProblem,
} from './contest/problems.js';
export { findAward, rankContest } from './contest/ranking.js';
export { APCS_IMPL, runApcs } from './contest/apcs.js';
export { simulateRunLegacy } from './contest/legacy.js';
export { simulateRun } from './contest/policy.js';
export { runContest } from './contest/session.js';
