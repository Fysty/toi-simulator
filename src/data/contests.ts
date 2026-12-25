// Contest definitions. All numbers are game-balance approximations of the real
// Taiwanese pipeline, not official rules (see DESIGN.md).
//
// entry:      'open', the qualification id required (earned the same school year),
//             or a function (player, year) => boolean
// skipIf:     qualification that makes this contest unnecessary (e.g. 免初選)
// missSchool: multi-week camps cost class time
// problemsPerDay: number, or inclusive [min, max] rolled per round
// problemBank: use authored problems for new sessions. The generation
//              parameters remain available for balance comparisons.
// topicRule: minimum distinct primary topics and maximum uses of one topic
//            across all rounds. Only applied to newly generated papers.
// days:       number of rounds; the result is ranked on the SUM over rounds
// dayGap:     weeks between consecutive rounds (default 0 = all rounds in the
//             contest's scheduled week). Round k is held in week (scheduled week
//             + k × dayGap); ranking, awards and qualification happen after the
//             last round.
// field:      simulated NPC opponents { size, mean, sd } on the skill scale;
//             optional general: their speed / debug / impl as a share of their
//             level (default 0.9, NPC_GENERAL in core/contest/model.ts; 1 at the
//             TOI camps, APIO and IOI, where everyone has years of contest craft);
//             optional entrants: [min, max] contestants INCLUDING the player,
//             rolled per contest (then size = roll − 1 NPCs)
// difficulty: [easiest, hardest] problem difficulty
// subtasks:   [min, max] subtasks per problem (IOI-style partial scoring).
//             Minimum is 2 everywhere: no single 100-point all-or-nothing
//             problem). Authored banks define their own subtask counts.
//             APIO has 3–9 groups and IOI 3–10. Both keep 3–6 for comparisons.
// awards:     best first; each tier reaches down to a cumulative place:
//             `top`, a fraction of the field (round(top × size), at least 1), or
//             `count`, a fixed number of places (wins over `top`). E.g. NHSPC
//             一等 3, 二等 7, 三等 10 is count 3 / 10 / 20.
// qualifies:  { id, topK } — top-K with a non-zero score, or
//             { id, awardTiers } — anyone winning one of those award tiers
//
// The 區賽 entry here is the template: the game plays it in the player's home
// region (core/region.ts contestDef), which sets its problem bank, name, field
// (`entrants`, data/regions.ts) and its quota (`topK`).
//
// Sources for the numbers: see DESIGN.md §8. Problem counts and the camp
// structure (NHSPC 9–11, 初選 5, camps 2 × 4 a week apart) come from the
// user's first-hand notes, which outrank the web sources (2026 TOI notices as
// summarized by contestant write-ups and guides).
// Field means are tuned with `npm run simulate` to the DESIGN.md §3.3 targets.
// They are strengths on the game's scoring curve (subtask time scales with
// point share, see pointsFactor in core/contest/model.ts), not literal skill levels.

import { hasQual } from '../core/player.ts';
import type { ContestDef, ContestId, Text } from '../core/types.ts';

/** APCS 實作 level that opens the TOI 初選 without the 全國賽. */
export const PRELIM_APCS_LEVEL = 3;

const defs: Record<ContestId, Omit<ContestDef, 'id'>> = {
  regional: {
    zh: '區域資訊學科能力競賽（區賽）',
    en: 'Regional Qualifier',
    entry: 'open',
    days: 1,
    problemsPerDay: 5,
    duration: 180,
    difficulty: [10, 55],
    subtasks: [2, 3],
    // size / topK (and the name) are placeholders: contestDef(state, id) in
    // core/region.ts replaces them with the home region's field and quota
    // (data/regions.ts). Code that uses CONTESTS.regional directly (e.g.
    // runContest in tests) gets the placeholders.
    // An open regional field. The shorter bank tasks let more opponents
    // finish several problems in 180 minutes (see DESIGN.md §3.3).
    field: { size: 69, mean: 26, sd: 12 },
    awards: [
      { tier: 'first', zh: '區賽一等獎', en: 'Regional 1st Prize', top: 0.05 },
      { tier: 'second', zh: '區賽二等獎', en: 'Regional 2nd Prize', top: 0.15 },
      { tier: 'third', zh: '區賽三等獎', en: 'Regional 3rd Prize', top: 0.3 },
    ],
    qualifies: { id: 'nhspc', topK: 7 },
  },
  nhspc: {
    problemBank: 'nhspc',
    topicRule: { minDistinct: 4, maxPerTopic: 3 },
    zh: '全國資訊學科能力競賽（NHSPC）',
    en: 'National HS Programming Contest (NHSPC)',
    entry: 'nhspc',
    announceMissed: true,
    days: 1,
    // 9–11 problems in 5 hours, varying by year (user's first-hand notes).
    problemsPerDay: [9, 11],
    duration: 300,
    difficulty: [15, 85],
    subtasks: [2, 4],
    // 47 ± 1 contestants including the player: the 區賽 winners of every
    // region (115學年度 資訊科: 47 places, see data/regions.ts).
    field: { size: 46, mean: 51, sd: 15, entrants: [46, 48] },
    // Fixed counts (user's notes): 一等 3, 二等 7, 三等 10; no 佳作.
    awards: [
      { tier: 'first', zh: '全國一等獎', en: 'National 1st Prize', count: 3 },
      { tier: 'second', zh: '全國二等獎', en: 'National 2nd Prize', count: 10 },
      { tier: 'third', zh: '全國三等獎', en: 'National 3rd Prize', count: 20 },
    ],
    qualifies: { id: 'toi1', awardTiers: ['first', 'second'] },
  },
  ioicamp: {
    zh: 'IOICamp 冬令營',
    en: 'IOICamp (winter camp)',
    // Entry rule (game choice, not an official one): the real camp takes
    // applications, and its participants are mostly students already on the
    // competition track. We approximate "on the track" as either reaching the
    // NHSPC final this school year (the final is in December, just before the
    // camp) or holding APCS 實作 ≥ 4, the same bar that unlocks the training
    // program. No awards and no qualification: the rank is flavor, and the
    // payoff is learning and motivation via HOOKS.afterContest.
    entry: (p, year) => hasQual(p, 'nhspc', year) || (p.apcs?.implLevel ?? 0) >= 4,
    // Five days: lectures in the morning, contests in the afternoon (individual
    // and 3-person team contests; the team part is narrated by the hook).
    days: 3,
    problemsPerDay: 4,
    duration: 180,
    difficulty: [25, 80],
    subtasks: [2, 4],
    field: { size: 90, mean: 42, sd: 13 },
    awards: [],
  },
  toiPrelim: {
    problemBank: 'toiPrelim',
    topicRule: { minDistinct: 3, maxPerTopic: 3 },
    zh: 'TOI 初選',
    en: 'TOI Preliminary Round',
    // APCS 實作 ≥ PRELIM_APCS_LEVEL 級, or competed in the NHSPC final
    entry: (p, year) => (p.apcs?.implLevel ?? 0) >= PRELIM_APCS_LEVEL || hasQual(p, 'nhspc', year),
    skipIf: 'toi1',
    announceMissed: true,
    days: 1,
    problemsPerDay: 5, // 5 problems, 3 hours (user's first-hand notes)
    duration: 180,
    difficulty: [28, 70],
    subtasks: [4, 7],
    field: { size: 200, mean: 38, sd: 13 },
    awards: [],
    qualifies: { id: 'toi1', topK: 24 },
  },
  toi1: {
    problemBank: 'toi1',
    topicRule: { minDistinct: 4, maxPerTopic: 3 },
    zh: 'TOI 一階選訓營',
    en: 'TOI Stage-1 Selection Camp',
    entry: 'toi1',
    announceMissed: true,
    missSchool: true,
    // Two mock exams (一模, 二模) a week apart, 4 problems × 5 hours each;
    // ranked on the sum after 二模 (user's first-hand notes).
    days: 2,
    dayGap: 1,
    problemsPerDay: 4,
    duration: 300,
    difficulty: [40, 90],
    subtasks: [4, 7],
    // ~30 campers incl. the player (要點 五(1): 28–30). These NPCs are the
    // year's selection cohort (see core/selection.ts): ranked on the 複選
    // (mocks 80% + 平時 20%), the top 12 go on to 二階.
    field: { size: 29, mean: 56, sd: 8, general: 1 },
    awards: [],
    qualifies: { id: 'toi2', topK: 12 },
  },
  toi2: {
    problemBank: 'toi2',
    topicRule: { minDistinct: 4, maxPerTopic: 3 },
    zh: 'TOI 二階選訓營',
    en: 'TOI Stage-2 Selection Camp',
    entry: 'toi2',
    missSchool: true,
    // Two mock exams (一模, 二模) a week apart, 4 problems × 5 hours each;
    // ranked on the sum after 二模 (user's first-hand notes).
    days: 2,
    dayGap: 1,
    problemsPerDay: 4,
    duration: 300,
    difficulty: [50, 98],
    subtasks: [4, 7],
    // With a cohort (the normal case) the field is the 11 other 複選 top-12
    // campers, each `cohortGrowth` skill points stronger after a month of
    // training, and the team is picked in the 決選 after APIO (第二階段 =
    // mocks 75% + 平時 15% + APIO 10%; 決選 = 複選 40% + 第二階段 60%, top 4).
    // `field` and `qualifies` are the fallback for old saves without a cohort.
    cohortGrowth: 6,
    field: { size: 11, mean: 70, sd: 6, general: 1 },
    awards: [],
    qualifies: { id: 'ioi', topK: 4 },
  },
  apio: {
    problemBank: 'apio',
    zh: '亞太資訊奧林匹亞（APIO）',
    en: 'Asia-Pacific Informatics Olympiad (APIO)',
    entry: 'toi2',
    days: 1,
    problemsPerDay: 3,
    duration: 300,
    difficulty: [50, 95],
    subtasks: [3, 6],
    field: { size: 300, mean: 55, sd: 14, general: 1 },
    awards: [
      { tier: 'gold', zh: 'APIO 金牌', en: 'APIO Gold', top: 1 / 12 },
      { tier: 'silver', zh: 'APIO 銀牌', en: 'APIO Silver', top: 0.25 },
      { tier: 'bronze', zh: 'APIO 銅牌', en: 'APIO Bronze', top: 0.5 },
    ],
  },
  ioi: {
    problemBank: 'ioi',
    zh: '國際資訊奧林匹亞（IOI）',
    en: 'International Olympiad in Informatics (IOI)',
    entry: 'ioi',
    days: 2,
    problemsPerDay: 3,
    duration: 300,
    // Only for generated papers (the fallback): the IOI draws from its bank,
    // whose hardest subtasks go up to req 100. Capped at 95 because skills cap
    // at 100 (solveChance = sigmoid((eff − req) / 5)).
    difficulty: [55, 95],
    subtasks: [3, 6],
    // A wide field (makeIoiNpc spreads out the weaker entrants); general 1:
    // the opponents' speed / debugging / 實作 match their topic level, so the
    // player's fundamentals alone don't win gold (DESIGN.md §3.3: gold in
    // 5–15% of IOI entries).
    field: { size: 340, mean: 62, sd: 15, general: 1 },
    awards: [
      { tier: 'gold', zh: 'IOI 金牌', en: 'IOI Gold Medal', top: 1 / 12 },
      { tier: 'silver', zh: 'IOI 銀牌', en: 'IOI Silver Medal', top: 0.25 },
      { tier: 'bronze', zh: 'IOI 銅牌', en: 'IOI Bronze Medal', top: 0.5 },
    ],
  },
};

// Results that are not contests of their own (state.results entries).
export const RESULT_NAMES: Record<string, Text & { id: string }> = {
  toiFinal: { id: 'toiFinal', zh: 'TOI 決選', en: 'TOI Final Selection' },
};

/** {zh, en} name of a contest or result id (unknown ids: the id itself). */
export const contestName = (id: string): Text & { id: string } => CONTESTS[id as ContestId] ?? RESULT_NAMES[id] ?? { id, zh: id, en: id };

export const CONTESTS = Object.fromEntries(
  Object.entries(defs).map(([id, d]) => [id, { id, ...d }]),
) as Record<ContestId, ContestDef>;
