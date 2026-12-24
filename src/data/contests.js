// Contest definitions. All numbers are game-balance approximations of the real
// Taiwanese pipeline, not official rules (see DESIGN.md).
//
// entry:      'open', the qualification id required (earned the same school year),
//             or a function (player, year) => boolean
// skipIf:     qualification that makes this contest unnecessary (e.g. 免初選)
// missSchool: multi-week camps cost class time
// problemsPerDay: number, or inclusive [min, max] rolled per round
// days:       number of rounds; the result is ranked on the SUM over rounds
// dayGap:     weeks between consecutive rounds (default 0 = all rounds in the
//             contest's scheduled week). Round k is held in week (scheduled week
//             + k × dayGap); ranking, awards and qualification happen after the
//             last round.
// field:      simulated NPC opponents { size, mean, sd } on the skill scale
// difficulty: [easiest, hardest] problem difficulty
// subtasks:   [min, max] subtasks per problem (IOI-style partial scoring).
//             Minimum is 2 everywhere: no single 100-point all-or-nothing
//             problem (user's notes: 「題目不該有只有 100 分一個子題」). TOI
//             (初選, 一階, 二階) uses [4, 7], more than any other contest
//             (「TOI 的題目子題應該要相對多」).
// awards:     best first; `top` is the cumulative fraction of the field
// qualifies:  { id, topK } — top-K with a non-zero score, or
//             { id, awardTiers } — anyone winning one of those award tiers
//
// Sources for the numbers: see DESIGN.md §8. Problem counts and the camp
// structure (NHSPC 9–11, 初選 5, camps 2 × 4 a week apart) come from the
// user's first-hand notes, which outrank the web sources (2026 TOI notices as
// summarized by contestant write-ups and guides).
// Field means are tuned with `npm run simulate` to the DESIGN.md §3.3 targets.
// They are strengths on the game's scoring curve (subtask time scales with
// point share, see pointsFactor in contest.js), not literal skill levels.

import { hasQual } from '../core/player.js';

const defs = {
  regional: {
    zh: '區域資訊學科能力競賽（區賽）',
    en: 'Regional Qualifier',
    entry: 'open',
    days: 1,
    problemsPerDay: 5,
    duration: 180,
    difficulty: [10, 55],
    subtasks: [2, 3],
    field: { size: 80, mean: 30, sd: 12 },
    awards: [
      { tier: 'first', zh: '區賽一等獎', en: 'Regional 1st Prize', top: 0.05 },
      { tier: 'second', zh: '區賽二等獎', en: 'Regional 2nd Prize', top: 0.15 },
      { tier: 'third', zh: '區賽三等獎', en: 'Regional 3rd Prize', top: 0.3 },
    ],
    qualifies: { id: 'nhspc', topK: 12 },
  },
  nhspc: {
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
    field: { size: 100, mean: 48, sd: 12 },
    awards: [
      { tier: 'first', zh: '全國一等獎', en: 'National 1st Prize', top: 0.06 },
      { tier: 'second', zh: '全國二等獎', en: 'National 2nd Prize', top: 0.16 },
      { tier: 'third', zh: '全國三等獎', en: 'National 3rd Prize', top: 0.32 },
      { tier: 'honorable', zh: '全國佳作', en: 'National Honorable Mention', top: 0.5 },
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
    zh: 'TOI 初選',
    en: 'TOI Preliminary Round',
    // APCS 實作 ≥ 3 級, or competed in the NHSPC final
    entry: (p, year) => (p.apcs?.implLevel ?? 0) >= 3 || hasQual(p, 'nhspc', year),
    skipIf: 'toi1',
    announceMissed: true,
    days: 1,
    problemsPerDay: 5, // 5 problems, 3 hours (user's first-hand notes)
    duration: 180,
    difficulty: [28, 70],
    subtasks: [4, 7],
    field: { size: 200, mean: 40, sd: 13 },
    awards: [],
    qualifies: { id: 'toi1', topK: 24 },
  },
  toi1: {
    zh: 'TOI 一階選訓營',
    en: 'TOI Stage-1 Selection Camp',
    entry: 'toi1',
    announceMissed: true,
    missSchool: true,
    // Two mock exams (一模, 二模) a week apart, 4 problems × 4 hours each;
    // ranked on the sum after 二模 (user's first-hand notes).
    days: 2,
    dayGap: 1,
    problemsPerDay: 4,
    duration: 240,
    difficulty: [40, 90],
    subtasks: [4, 7],
    field: { size: 33, mean: 54, sd: 8 },
    awards: [],
    qualifies: { id: 'toi2', topK: 12 },
  },
  toi2: {
    zh: 'TOI 二階選訓營',
    en: 'TOI Stage-2 Selection Camp',
    entry: 'toi2',
    missSchool: true,
    // Two mock exams (一模, 二模) a week apart, 4 problems × 4 hours each;
    // ranked on the sum after 二模 (user's first-hand notes).
    days: 2,
    dayGap: 1,
    problemsPerDay: 4,
    duration: 240,
    difficulty: [50, 98],
    subtasks: [4, 7],
    field: { size: 11, mean: 64, sd: 6 },
    awards: [],
    qualifies: { id: 'ioi', topK: 4 },
  },
  apio: {
    zh: '亞太資訊奧林匹亞（APIO）',
    en: 'Asia-Pacific Informatics Olympiad (APIO)',
    entry: 'toi2',
    days: 1,
    problemsPerDay: 3,
    duration: 300,
    difficulty: [50, 95],
    subtasks: [3, 6],
    field: { size: 300, mean: 55, sd: 14 },
    awards: [
      { tier: 'gold', zh: 'APIO 金牌', en: 'APIO Gold', top: 1 / 12 },
      { tier: 'silver', zh: 'APIO 銀牌', en: 'APIO Silver', top: 0.25 },
      { tier: 'bronze', zh: 'APIO 銅牌', en: 'APIO Bronze', top: 0.5 },
    ],
  },
  ioi: {
    zh: '國際資訊奧林匹亞（IOI）',
    en: 'International Olympiad in Informatics (IOI)',
    entry: 'ioi',
    days: 2,
    problemsPerDay: 3,
    duration: 300,
    difficulty: [55, 100],
    subtasks: [3, 6],
    field: { size: 340, mean: 62, sd: 15 },
    awards: [
      { tier: 'gold', zh: 'IOI 金牌', en: 'IOI Gold Medal', top: 1 / 12 },
      { tier: 'silver', zh: 'IOI 銀牌', en: 'IOI Silver Medal', top: 0.25 },
      { tier: 'bronze', zh: 'IOI 銅牌', en: 'IOI Bronze Medal', top: 0.5 },
    ],
  },
};

export const CONTESTS = Object.fromEntries(
  Object.entries(defs).map(([id, d]) => [id, { id, ...d }]),
);
