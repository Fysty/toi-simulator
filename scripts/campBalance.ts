// node scripts/campBalance.ts [seeds] [--generated] [--json]
// Start at camp entry. Keep the cohort, APIO draw and specialist topics
// paired between versions even if the mock exams use different RNG draws.
import { autoFinish, currentScore, startContest } from '../src/core/contestSession.ts';
import { createRng } from '../src/core/rng.ts';
import { commitApio, computeApio, decideFinal } from '../src/core/selection.ts';
import { playCamps, profiles } from './campTrial.ts';
import type { ContestDef, Session } from '../src/core/types.ts';
import { CONTESTS } from '../src/data/contests.ts';
import { args, distribution, n } from './contestBalance.ts';

const generated = args.includes('--generated');
const stage = (d: ContestDef) => generated ? { ...d, problemBank: undefined } : d;
const first = stage(CONTESTS.toi1);
const second = stage(CONTESTS.toi2);

function mocks(s: Session) {
  const points = s.days.map(d => d.run.perProblem);
  return {
    points, total: currentScore(s), field: s.npcTotals,
    titles: s.problemsByDay.flat().map(p => p.name.zh),
    difficulty: s.problemsByDay.map(day => day.map(p => p.difficulty)),
  };
}

function trial(seed: number, profile: string, level: number) {
  const { game, one, rank, cutoff, two } = playCamps(seed, profile, level, first, second);
  const entry = { seed, first: mocks(one), rank, cutoff };
  if (!two) return { ...entry, final: null };
  const asia = createRng(300_000 + seed);
  const apio = autoFinish(startContest(CONTESTS.apio, game.player, asia), asia);
  const scores = computeApio(game.selection!, apio, currentScore(apio), asia, second.cohortGrowth);
  commitApio(game.selection!, scores, asia);
  const final = decideFinal(game);
  return { ...entry, final: { second: mocks(two), rank: final.rank, cutoff: final.cutoff, inside: final.inside } };
}

const results = Object.entries(profiles).map(([profile, level]) => ({
  profile, level, runs: Array.from({ length: n }, (_, i) => trial(i + 1, profile, level)),
}));

if (args.includes('--json')) {
  console.log(JSON.stringify(results));
} else {
  console.table(results.flatMap(({ profile, level, runs }) => {
    const finals = runs.flatMap(r => r.final ? [r.final] : []);
    const team = finals.filter(f => f.inside).length;
    return [
      { profile, level, camp: 1, entries: n, ...distribution(runs.map(r => r.first.total)), advanced: finals.length },
      ...(finals.length ? [{ profile, level, camp: 2, entries: finals.length,
        ...distribution(finals.map(f => f.second.total)), advanced: team }] : []),
    ];
  }));
}
