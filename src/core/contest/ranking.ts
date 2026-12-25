// Ranking a final score against the field: rank, awards, qualification, cutoff.
export function findAward(awards = [], rank, n) {
  for (const a of awards) if (rank <= Math.max(1, Math.round(a.top * n))) return a;
  return null;
}

// Rank a final score against the NPC field and resolve awards/qualification.
// maxScore: pass it when problem counts vary (problemsPerDay range).
export function rankContest(def, score, npcTotals, maxScore = 100 * def.problemsPerDay * (def.days ?? 1)) {
  const fieldSize = npcTotals.length + 1;
  const rank = 1 + npcTotals.filter((s) => s > score).length;
  const sorted = [...npcTotals, score].sort((a, b) => b - a);
  const q = def.qualifies;
  const award = score > 0 ? findAward(def.awards, rank, fieldSize) : null;
  // Number of places that advance: explicit top-K, or the size of the qualifying award tiers.
  let advancing = null;
  if (q?.topK) advancing = q.topK;
  else if (q?.awardTiers) {
    const last = def.awards.filter((a) => q.awardTiers.includes(a.tier)).at(-1);
    advancing = Math.max(1, Math.round(last.top * fieldSize));
  }
  const qualified =
    q && score > 0 && (q.topK ? rank <= q.topK : !!award && q.awardTiers.includes(award.tier)) ? q.id : null;
  return {
    contestId: def.id,
    score,
    maxScore,
    rank,
    fieldSize,
    topScore: sorted[0],
    median: sorted[Math.floor(fieldSize / 2)],
    cutoff: advancing ? sorted[Math.min(advancing, fieldSize) - 1] : null,
    award,
    qualified,
  };
}

/** Cutoff gap: positive = points short of advancing, null if no cutoff. */
export function cutoffGap(r) {
  if (r.cutoff === null || r.cutoff === undefined) return null;
  if (r.qualified) return 0;
  return Math.max(1, r.cutoff - r.score);
}
