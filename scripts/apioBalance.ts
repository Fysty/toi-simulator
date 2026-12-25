// node scripts/apioBalance.ts [seeds] [--generated] [--field-only] [--json]
// One international field per year. Each advancing player brings the actual
// stage-two scores and the eleven other finalists from their own camp.
import { playerEntity } from '../src/core/contest/model.ts';
import { awardPlaces, rankContest } from '../src/core/contest/ranking.ts';
import { autoFinish, currentScore, startContest } from '../src/core/contestSession.ts';
import { newGame } from '../src/core/game.ts';
import { createRng } from '../src/core/rng.ts';
import { commitApio, computeApio, decideFinal, finalTable } from '../src/core/selection.ts';
import { CONTESTS } from '../src/data/contests.ts';
import { playCamps, profiles } from './campTrial.ts';
import { args, distribution, n } from './contestBalance.ts';

const apio = CONTESTS.apio;
const def = args.includes('--generated') ? { ...apio, problemBank: undefined } : apio;
const entrants = args.includes('--field-only') ? [] : Object.entries(profiles);

function year(seed: number) {
  const { player } = newGame({ seed });
  player.stress = 20;
  const asia = createRng(300_000 + seed);
  const session = startContest(def, player, asia);
  const field = session.npcTotals.toSorted((a, b) => b - a);
  const [gold, silver, bronze] = def.awards.map(a => field[awardPlaces(a, field.length + 1) - 1]);
  const players = entrants.flatMap(([profile, level]) => {
    const { game, two } = playCamps(seed, profile, level, CONTESTS.toi1, CONTESTS.toi2);
    if (!two) return [];
    const cohort = game.selection!;
    const estimate = finalTable(cohort, false);
    const s = structuredClone(session);
    const rng = { ...asia };
    s.entity = playerEntity(game.player);
    s.run!.me = { ...s.entity, form: s.run!.me.form, stress: s.run!.me.stress };
    const score = currentScore(autoFinish(s, rng));
    const resultApio = computeApio(cohort, s, score, rng, CONTESTS.toi2.cohortGrowth);
    commitApio(cohort, resultApio, rng);
    const award = resultApio.eligible ? rankContest(def, score, field).award?.tier ?? null : null;
    const result = decideFinal(game);
    const scores = cohort.advanced!.map(id => id === 'you' ? score : cohort.npcs[id].apio!);
    return [{
      profile, score, award, teamRank: resultApio.rank, points: s.days[0].run.perProblem, scores,
      before: estimate.me.rank, after: result.rank, inside: result.inside,
      fourthOut: !cohort.team!.includes(estimate.ranked[result.topK - 1].id),
      fifthIn: cohort.team!.includes(estimate.ranked[result.topK].id),
      lineGap: +(result.rows[result.topK - 1].final - result.rows[result.topK].final).toFixed(1),
    }];
  });
  return {
    seed, ...session.apio, gold, silver, bronze, top: field[0], field,
    zero: field.filter(x => x === 0).length, perfect: field.filter(x => x === 300).length,
    groups: session.problemsByDay[0].map(p => p.subtasks.length),
    titles: session.problemsByDay[0].map(p => p.name.zh), players,
  };
}

const runs = Array.from({ length: n }, (_, i) => year(i + 1));
if (args.includes('--json')) console.log(JSON.stringify(runs));
else {
  console.table((['gold', 'silver', 'bronze', 'top'] as const)
    .map(stat => ({ stat, ...distribution(runs.map(r => r[stat])) })));
  if (!args.includes('--generated')) console.table([...new Set(runs.map(r => r.level))].map(level => {
    const rows = runs.filter(r => r.level === level);
    const median = (key: 'gold' | 'silver' | 'bronze') => distribution(rows.map(r => r[key])).median;
    return { level, years: rows.length, gold: median('gold'), silver: median('silver'), bronze: median('bronze') };
  }));
  if (entrants.length) console.table(entrants.map(([profile, level]) => {
    const rows = runs.flatMap(r => r.players.filter(p => p.profile === profile));
    const selected = rows.filter(r => r.inside).length;
    return {
      profile, level, finalists: rows.length, ...(rows.length ? distribution(rows.map(r => r.score)) : {}),
      medallists: rows.filter(r => r.award).length, selected,
      'selected / finalists (%)': rows.length ? +(100 * selected / rows.length).toFixed(2) : null,
      'selected / entrants (%)': +(100 * selected / n).toFixed(2),
    };
  }));
}
