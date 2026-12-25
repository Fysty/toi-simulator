// Compare entrants on the same paper, field and starting form in a single-day contest.
import type { ContestDef } from '../src/core/types.ts';
import { rollField } from '../src/core/region.ts';
import { TOPIC_IDS } from '../src/data/topics.ts';
import { newGame } from '../src/core/game.ts';
import { autoFinish, finalizeContest, startContest } from '../src/core/contestSession.ts';
import { createRng, shuffle } from '../src/core/rng.ts';

export const args = process.argv.slice(2);
export const n = Number(args.find(a => !a.startsWith('--')) ?? 1000);
if (!Number.isSafeInteger(n) || n < 1) throw new Error('Expected a positive number of seeds');

type Profiles = Record<string, number>;

function sample(base: ContestDef, profiles: Profiles, seed: number) {
  const { player, rng } = newGame({ seed });
  Object.assign(player, { stress: 20, energy: 100, motivation: 60 });
  const def = rollField(base, rng);
  const s = startContest(def, player, rng);
  const strong = shuffle(createRng(100000 + seed), [...TOPIC_IDS]).slice(0, 2);
  // Only the player's stats vary. Each profile starts at the same point in
  // the RNG stream after the paper, opponent scores and form were rolled.
  const players = Object.entries(profiles).map(([profile, level]) => {
    const trial = structuredClone(s);
    const me = trial.run!.me;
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

export function distribution(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  const q = (p: number) => sorted[Math.ceil(p * sorted.length) - 1];
  return {
    mean: +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(2),
    p10: q(0.1), p25: q(0.25), median: q(0.5), p75: q(0.75), p90: q(0.9),
  };
}

export function measure(contest: ContestDef | ((seed: number) => ContestDef), profiles: Profiles) {
  return Array.from({ length: n }, (_, i) => {
    const seed = i + 1;
    const def = typeof contest === 'function' ? contest(seed) : contest;
    const base = args.includes('--generated') ? { ...def, problemBank: undefined } : def;
    return sample(base, profiles, seed);
  });
}

export function summary(runs: ReturnType<typeof measure>) {
  return runs[0].players.map(({ profile }, i) => {
    const players = runs.map(r => r.players[i]);
    return {
      profile, ...distribution(players.map(p => p.score)),
      'advanced (%)': +(100 * players.filter(p => p.passed).length / n).toFixed(2),
      'median cutoff': distribution(players.map(p => p.cutoff)).median,
    };
  });
}
