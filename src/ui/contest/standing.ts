// The two bars of the results: the score, with the lines that mattered, and the place.
import { awardPlaces } from '../../core/contest/ranking.ts';
import type { ContestDef, FinalizedResult } from '../../core/types.ts';

/** Where a place is on the way up, in percent: 0 is the last one, 100 the first. */
export const placeAt = ({ rank, fieldSize }: Pick<FinalizedResult, 'rank' | 'fieldSize'>) => ((fieldSize - rank) / Math.max(1, fieldSize - 1)) * 100;

export interface ScoreLine {
  kind: 'cutoff' | 'gold' | 'silver' | 'bronze';
  score: number;
}
export interface ScoreBar {
  /** weighted: the 複選 is decided by another score than the total, see core/selection.ts. */
  weighted: boolean;
  score: number;
  max: number;
  lines: ScoreLine[];
}

/** npcTotals: everybody else's totals. Medals have lines where nothing else is at stake (APIO, IOI). */
export function scoreBar(def: ContestDef, r: Pick<FinalizedResult, 'score' | 'maxScore' | 'cutoff' | 'selection'>, npcTotals: number[]): ScoreBar {
  const sel = r.selection;
  if (sel?.stage === 'prelim') return { weighted: true, score: sel.score, max: 100, lines: [{ kind: 'cutoff', score: sel.cutoff }] };
  const bar = { weighted: false, score: r.score, max: r.maxScore };
  if (sel) return { ...bar, lines: [] }; // decided later
  if (r.cutoff !== null) return { ...bar, lines: [{ kind: 'cutoff', score: r.cutoff }] };
  if (def.qualifies) return { ...bar, lines: [] };
  const sorted = [...npcTotals, r.score].sort((a, b) => b - a);
  const lines = def.awards.flatMap((a): ScoreLine[] =>
    a.tier === 'gold' || a.tier === 'silver' || a.tier === 'bronze' ? [{ kind: a.tier, score: sorted[awardPlaces(a, sorted.length) - 1] }] : []);
  return { ...bar, lines };
}
