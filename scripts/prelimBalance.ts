// node scripts/prelimBalance.ts [number of seeds] [--generated] [--json]
// Compare paired prelims with the same field and existing player policy.
import { CONTESTS } from '../src/data/contests.ts';
import { args, distribution, measure, summary } from './contestBalance.ts';

const runs = measure(CONTESTS.toiPrelim, { balanced: 48, specialist: 48, demo: 56 });
if (args.includes('--json')) {
  console.log(JSON.stringify(runs));
} else {
  console.table(summary(runs));
  console.table({
    'NPC scores': distribution(runs.flatMap(r => r.opponents)),
    'Rank at 400': distribution(runs.map(r => r.rank400)),
  });
}
