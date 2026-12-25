// node scripts/prelimBalance.ts [number of seeds] [--generated] [--json]
// Compare paired prelims with the same field and existing player policy.
import { CONTESTS } from '../src/data/contests.ts';
import { TOPIC_IDS } from '../src/data/topics.ts';
import { newGame } from '../src/core/game.ts';
import { autoFinish, finalizeContest, startContest } from '../src/core/contestSession.ts';
import { createRng, shuffle } from '../src/core/rng.ts';

const args = process.argv.slice(2);
const n = Number(args.find(a => !a.startsWith('--')) ?? 1000);
if (!Number.isSafeInteger(n) || n < 1) throw new Error('Expected a positive number of seeds');
const def = args.includes('--generated') ? { ...CONTESTS.toiPrelim, problemBank: undefined } : CONTESTS.toiPrelim;
const profiles = ['balanced', 'specialist', 'demo'] as const;

function sample(seed: number) {
  const { player, rng } = newGame({ seed });
  Object.assign(player, { stress: 20, energy: 100, motivation: 60 });
  const s = startContest(def, player, rng);
  const strong = shuffle(createRng(100000 + seed), [...TOPIC_IDS]).slice(0, 2);
  // Only the player's stats vary. Each profile starts at the same point in
  // the RNG stream after the paper, opponent scores and form were rolled.
  const players = profiles.map(profile => {
    const trial = structuredClone(s);
    const me = trial.run!.me;
    const level = profile === 'demo' ? 56 : 48;
    me.impl = me.speed = me.debug = level;
    for (const id of TOPIC_IDS) {
      const delta = strong.includes(id) ? 24 : -8;
      me.skills[id] = level + (profile === 'specialist' ? delta : 0);
    }
    trial.entity = { ...me, stress: s.baseStress, form: 0 };
    const r = finalizeContest(autoFinish(trial, { ...rng }), def);
    return { profile, score: r.score, rank: r.rank, passed: !!r.qualified, cutoff: r.cutoff!, scores: r.days[0].run.perProblem };
  });
  const opponents = s.npcTotals.toSorted((a, b) => b - a);
  return {
    seed, titles: s.problemsByDay[0].map(p => p.name.zh), players, opponents,
    rank400: 1 + opponents.filter(x => x > 400).length,
  };
}

function distribution(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const q = (p: number) => sorted[Math.ceil(p * sorted.length) - 1];
  return {
    mean: +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(2),
    p10: q(0.1), p25: q(0.25), median: q(0.5), p75: q(0.75), p90: q(0.9),
  };
}

const runs = Array.from({ length: n }, (_, i) => sample(i + 1));
if (args.includes('--json')) {
  console.log(JSON.stringify(runs));
} else {
  console.table(profiles.map((profile, i) => {
    const players = runs.map(r => r.players[i]);
    return {
      profile, ...distribution(players.map(p => p.score)),
      'advanced (%)': +(100 * players.filter(p => p.passed).length / n).toFixed(2),
      'median cutoff': distribution(players.map(p => p.cutoff)).median,
    };
  }));
  console.table({
    'NPC scores': distribution(runs.flatMap(r => r.opponents)),
    'Rank at 400': distribution(runs.map(r => r.rank400)),
  });
}
