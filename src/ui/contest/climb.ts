// The way up the ranking, for the results: 0 is the last place, 100 the first.
import type { ContestDef, FinalizedResult } from '../../core/types.ts';

/** How many get through; null when this result decides nothing (yet). */
export function placesThrough(def: ContestDef, r: FinalizedResult): number | null {
  if (r.selection) return r.selection.stage === 'prelim' ? r.selection.topK : null;
  const { topK, awardTiers } = def.qualifies ?? {};
  if (r.cutoff === null) return null;
  if (topK) return topK;
  const last = def.awards.findLast((a) => awardTiers?.includes(a.tier));
  return last ? Math.max(1, Math.round(last.top * r.fieldSize)) : null;
}

/** Where you end up, and where the line is that you had to pass. */
export function climb(def: ContestDef, r: FinalizedResult): { at: number; line: number | null } {
  const n = Math.max(2, r.fieldSize);
  const up = (rank: number) => Math.max(0, Math.min(100, ((n - rank) / (n - 1)) * 100));
  const places = placesThrough(def, r);
  return { at: up(r.rank), line: places === null ? null : up(places + 0.5) };
}
