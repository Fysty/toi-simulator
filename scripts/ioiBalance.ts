// node scripts/ioiBalance.ts [seeds] [--generated] [--json] [--start=1]
// One two-day field per seed. Profiles enter the IOI directly, with the
// same opponents, initial form, event and paper within each edition.
import { awardPlaces, rankContest } from '../src/core/contest/ranking.ts';
import { autoFinish, currentScore, startContest } from '../src/core/contestSession.ts';
import { newGame } from '../src/core/game.ts';
import { createRng, shuffle } from '../src/core/rng.ts';
import { CONTESTS } from '../src/data/contests.ts';
import { TOPIC_IDS } from '../src/data/topics.ts';
import { args, distribution, n } from './contestBalance.ts';

const start = Number(args.find(a => a.startsWith('--start='))?.slice(8) ?? 1);
if (!Number.isSafeInteger(start) || start < 1) throw new Error('Expected a positive starting seed');
const def = args.includes('--generated') ? { ...CONTESTS.ioi, problemBank: undefined } : CONTESTS.ioi;
const profiles = { developing: 64, trained: 70, balanced: 76, specialist: 76, advanced: 82, elite: 88 };
const pct = (count: number, total: number) => +(count * 100 / total).toFixed(2);

function year(seed: number) {
  const { player } = newGame({ seed });
  player.stress = 20;
  const rng = createRng(400_000 + seed);
  const scores = Array.from({ length: def.field.size }, () => [] as number[]);
  const session = startContest(def, player, rng, {
    onNpcDay: (_, k, points) => scores[k].push(...points),
  });
  const field = session.npcTotals.toSorted((a, b) => b - a);
  const [gold, silver, bronze] = def.awards.map(a => field[awardPlaces(a, field.length + 1) - 1]);
  const winners = scores.filter((_, k) => session.npcTotals[k] >= bronze && session.npcTotals[k] > 0);
  const topics = shuffle(createRng(100_000 + seed), [...TOPIC_IDS]).slice(0, 2);
  const players = Object.entries(profiles).map(([profile, level]) => {
    const trial = structuredClone(session);
    const me = trial.run!.me;
    me.impl = me.speed = me.debug = level;
    for (const id of TOPIC_IDS) me.skills[id] = level + (profile === 'specialist' ? topics.includes(id) ? 24 : -8 : 0);
    trial.entity = { ...me, stress: session.baseStress, form: 0 };
    const score = currentScore(autoFinish(trial, { ...rng }));
    const { rank, award } = rankContest(def, score, field);
    return { profile, level, score, rank, award: award?.tier ?? null, points: trial.days.flatMap(d => d.run.perProblem) };
  });
  const problems = session.problemsByDay.flat().map((p, i) => {
    const points = scores.map(row => row[i]);
    return {
      title: p.name.zh, req: p.difficulty, groups: p.subtasks.length,
      zero: points.filter(x => !x).length, full: points.filter(x => x === 100).length, ...distribution(points),
    };
  });
  const days = [0, 3].map(offset => {
    const totals = scores.map(row => row.slice(offset, offset + 3).reduce((a, b) => a + b));
    return {
      ...distribution(totals), zero: totals.filter(x => !x).length,
      bestFull: Math.max(...problems.slice(offset, offset + 3).map(p => p.full)),
    };
  });
  return {
    seed, ...session.ioi, gold, silver, bronze, top: field[0], field, days, problems, players,
    winners: winners.length, noFull: winners.filter(row => !row.includes(100)).length,
  };
}

const runs = Array.from({ length: n }, (_, i) => year(start + i));
if (args.includes('--json')) console.log(JSON.stringify(runs));
else {
  const totals = runs.flatMap(r => r.field);
  console.table([{ stat: 'opponent score', ...distribution(totals) }]);
  console.log('Opponents with zero across both days (%)', pct(totals.filter(x => !x).length, totals.length));
  if (def.problemBank) console.log('Papers with a shorter full solution (%)', pct(runs.filter(r => r.shortSolution).length, n));
  console.table((['gold', 'silver', 'bronze', 'top'] as const)
    .map(stat => ({ stat, ...distribution(runs.map(r => r[stat])) })));
  console.table([0, 1].map(i => ({
    day: i + 1, ...distribution(runs.map(r => r.days[i].median)),
    'nonzero (%)': pct(runs.reduce((a, r) => a + r.field.length - r.days[i].zero, 0), n * def.field.size),
    'median best AC (%)': pct(distribution(runs.map(r => r.days[i].bestFull)).median, def.field.size),
  })));
  console.log('Medallists without a full solve (%)', pct(runs.reduce((a, r) => a + r.noFull, 0), runs.reduce((a, r) => a + r.winners, 0)));
  console.table(Object.keys(profiles).map((profile, i) => {
    const rows = runs.map(r => r.players[i]);
    const rate = (tier: string) => pct(rows.filter(r => r.award === tier).length, n);
    return {
      profile, level: rows[0].level, ...distribution(rows.map(r => r.score)),
      'gold (%)': rate('gold'), 'silver (%)': rate('silver'), 'bronze (%)': rate('bronze'),
      'any (%)': pct(rows.filter(r => r.award).length, n),
    };
  }));
}
