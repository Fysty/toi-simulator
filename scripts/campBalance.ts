// node scripts/campBalance.ts [seeds] [--generated] [--json]
// Start at camp entry. Keep the cohort, APIO draw and specialist topics
// paired between versions even if the mock exams use different RNG draws.
import { newGame } from '../src/core/game.ts';
import { autoFinish, currentScore, startContest } from '../src/core/contestSession.ts';
import { createRng, shuffle } from '../src/core/rng.ts';
import {
  cohortApio, cohortField, commitPrelim, commitStage2, computePrelim, computeStage2, createCohort, decideFinal, grown,
} from '../src/core/selection.ts';
import { playerEntity } from '../src/core/contest/model.ts';
import type { ContestDef, Session } from '../src/core/types.ts';
import { CONTESTS } from '../src/data/contests.ts';
import { TOPIC_IDS } from '../src/data/topics.ts';
import { args, distribution, n } from './contestBalance.ts';

const generated = args.includes('--generated');
const stage = (d: ContestDef) => generated ? { ...d, problemBank: undefined } : d;
const first = stage(CONTESTS.toi1);
const second = stage(CONTESTS.toi2);
const profiles = { developing: 58, balanced: 64, specialist: 64, strong: 70, advanced: 76 };

function mocks(s: Session) {
  const points = s.days.map(d => d.run.perProblem);
  return {
    points, total: currentScore(s), field: s.npcTotals,
    titles: s.problemsByDay.flat().map(p => p.name.zh),
    difficulty: s.problemsByDay.map(day => day.map(p => p.difficulty)),
  };
}

function trial(seed: number, profile: string, level: number) {
  const game = newGame({ seed });
  const { player, rng } = game;
  const strong = shuffle(createRng(100_000 + seed), [...TOPIC_IDS]).slice(0, 2);
  Object.assign(player, { speed: level, impl: level, debug: level, stress: 20, motivation: 60, energy: 100 });
  for (const topic of TOPIC_IDS) {
    player.skills[topic] = level + (profile === 'specialist' ? strong.includes(topic) ? 24 : -8 : 0);
  }
  // With no practice weeks recorded the normal daily score uses a 50% share.
  createCohort(game, first, 0);
  const one = autoFinish(startContest(first, player, rng, cohortField(game, first, 0)!), rng);
  const result = computePrelim(game, one, player, first)!;
  const entry = { seed, first: mocks(one), rank: result.me.rank, cutoff: result.summary.cutoff };
  if (!result.inside) return { ...entry, final: null };

  commitPrelim(game, result);
  const growth = second.cohortGrowth ?? 0;
  const { skills, speed, impl, debug } = grown(playerEntity(player), growth);
  Object.assign(player, { skills, speed, impl, debug });
  const next = createRng(200_000 + seed);
  const two = autoFinish(startContest(second, player, next, cohortField(game, second, 0)!), next);
  commitStage2(game, computeStage2(game, two, player)!);
  const asia = createRng(300_000 + seed);
  const apio = autoFinish(startContest(CONTESTS.apio, player, asia), asia);
  cohortApio(game, apio, currentScore(apio), asia, growth);
  const { rank, cutoff, inside } = decideFinal(game);
  return { ...entry, final: { second: mocks(two), rank, cutoff, inside } };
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
