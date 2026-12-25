// node scripts/schoolBalance.ts [number of seeds] [--generated] [--json]
import { contestDef } from '../src/core/region.ts';
import { CONTESTS } from '../src/data/contests.ts';
import { REGIONS } from '../src/data/regions.ts';
import { args, measure, summary } from './contestBalance.ts';

const results: Record<string, ReturnType<typeof measure>> = {};
for (const region of REGIONS) {
  results[region.id] = measure(seed => {
    const def = contestDef({ region: region.id, seed, week: 0 }, 'regional');
    // Replay the old regional field as well as the procedural papers.
    if (args.includes('--generated')) def.field.mean = 31;
    return def;
  }, { balanced: 47, specialist: 47, developing: 35 });
}
results.nhspc = measure(CONTESTS.nhspc, { balanced: 60, specialist: 60, developing: 48 });

if (args.includes('--json')) {
  console.log(JSON.stringify(results));
} else {
  console.table(Object.entries(results).flatMap(([contest, runs]) =>
    summary(runs).map(row => ({ contest, ...row }))));
}
