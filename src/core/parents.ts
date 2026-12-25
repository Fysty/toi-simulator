// Parents and 好感 (favour). The user's notes 「爸媽不要一直不高興」 and 「請公假」.
//
// The parents' type (player.parents) is rolled once in newGame and never shown
// or named: the player can only tell from how the parents react.
//   strict    bad exams and bad grades upset them (as the game always did)
//   handsOff  never upset: a shrug at a bad report card
//   warming   upset like strict at first, less with every 晉級 / 獎 (all
//             tolerance after WARMING_RESULTS of them), and never once the
//             player is on the national team (「我都當國手了還不高興」)
//
// 好感 (player.favour, 0–100) is how much the teachers and the parents back
// the player; both must be at least LEAVE_MIN_FAVOUR to ask for 公假
// (game/leave.ts). It starts and grows the same for every type, so no single
// number gives the type away; only the losses after bad exams differ (the
// intended clue, with the parents' lines). What moves it:
//   exam ≥ 85          teacher +6, parents +6
//   exam 60–84         teacher +2, parents +2
//   exam < 60          teacher −6, parents −8 × upset (hands-off 0)
//   社課, per slot      teacher +1
//   grades < 50        teacher −1 a week (falling behind in class)
//   award / 晉級        teacher +6 each, parents +3 each
//   rating milestone   teacher +3 (1400 / 1700 / 2000, once each; activities.ts)
//   national team      teacher +10, parents +10
//   公假 granted        teacher −3, parents −1; denied: teacher −6, parents −3
import { pick, weightedPick } from './rng.ts';
import { clamp, round1 } from './util.ts';
import type { Favour, ParentType, Player, Rng, Text } from './types.ts';

/** Odds of each parent type in a new game. */
export const PARENT_ODDS: [ParentType, number][] = [
  ['strict', 45],
  ['handsOff', 20],
  ['warming', 35],
];
/** Contest results (晉級 + 獎) after which warming parents no longer mind exams. */
export const WARMING_RESULTS = 4;

/** A new game's parents (draws one number from rng). */
export const rollParents = (rng: Rng): ParentType => weightedPick(rng, PARENT_ODDS);

/**
 * Parents from a seed alone, with the same odds (saves from before parents,
 * see save.ts 4 → 5: the same old save always gets the same parents, and
 * state.rng is not touched).
 */
export function parentsFromSeed(seed: number): ParentType {
  const total = PARENT_ODDS.reduce((a, [, w]) => a + w, 0);
  // A different multiplier from regionFromSeed, so region and parents don't correlate.
  let x = (Math.imul((Number(seed) >>> 0) ^ 0x85ebca6b, 2246822519) >>> 0) % total;
  for (const [t, w] of PARENT_ODDS) {
    if (x < w) return t;
    x -= w;
  }
  return 'strict';
}

/**
 * Starting 好感: 55 / 50 plus half the grades above 70, the same for every
 * parent type (the type stays hidden).
 */
export function initialFavour(p: Pick<Player, 'grades'>): Favour {
  const g = (p.grades - 70) / 2;
  return {
    teacher: Math.round(clamp(55 + g, 0, 100)),
    parents: Math.round(clamp(50 + g, 0, 100)),
  };
}

export const onNationalTeam = (p: Pick<Player, 'qualifications'>) => p.qualifications.some((q) => q.startsWith('ioi@'));
const contestResults = (p: Pick<Player, 'qualifications' | 'awards'>) => p.qualifications.length + p.awards.length;

/**
 * How much bad school results upset the parents, 0–1 (1: as upset as strict
 * parents, 0: not at all).
 */
export function parentUpset(p: Pick<Player, 'parents' | 'qualifications' | 'awards'>): number {
  if (p.parents === 'handsOff') return 0;
  if (p.parents !== 'warming') return 1;
  if (onNationalTeam(p)) return 0;
  return Math.max(0, 1 - contestResults(p) / WARMING_RESULTS);
}

export function addFavour(p: Player, teacher: number, parents: number) {
  p.favour.teacher = round1(clamp(p.favour.teacher + teacher, 0, 100));
  p.favour.parents = round1(clamp(p.favour.parents + parents, 0, 100));
}

/** After a scheduled exam: 好感 from the score. */
export function favourAfterExam(p: Player, score: number) {
  if (score >= 85) addFavour(p, 6, 6);
  else if (score >= 60) addFavour(p, 2, 2);
  else addFavour(p, -6, -8 * parentUpset(p));
}

/** After a contest result: each award and each 晉級 (the same for every type). */
export function favourAfterContest(p: Player, award: boolean, qualified: boolean) {
  const n = Number(award) + Number(qualified);
  if (n) addFavour(p, 6 * n, 3 * n);
}

export const favourForNationalTeam = (p: Player) => addFavour(p, 10, 10);

// What the parents say. None of these names the type; each fits it.
const UPSET: Text[] = [
  { zh: '爸媽很不高興。', en: 'Your parents are not happy.' },
  { zh: '爸媽看到成績單，臉色很難看。', en: 'Your parents see the report card. Their faces say it all.' },
  { zh: '爸媽：「再這樣下去，電腦先收起來。」', en: 'Parents: "Keep this up and the computer goes in the closet."' },
];
const SOFTENING: Text[] = [
  { zh: '爸媽嘆了口氣，但想到你的比賽成績，只說了句「下次加油」。', en: 'Your parents sigh, then think of your contest results: "Do better next time."' },
  { zh: '爸媽皺了皺眉：「比賽是不錯，但功課也要顧啊。」', en: 'Your parents frown: "The contests are nice, but mind your schoolwork too."' },
];
const PROUD: Text[] = [
  { zh: '爸媽：「沒關係，你在比賽的努力我們都看到了。」', en: 'Parents: "It\'s fine. We\'ve seen how hard you work at contests."' },
  { zh: '爸媽笑著說：「考試而已啦，比賽比較重要。」', en: 'Your parents laugh: "It\'s only an exam. The contests matter more."' },
];
const TEAM: Text[] = [
  { zh: '爸媽：「國手耶，段考考差一點有什麼關係。」', en: 'Parents: "You\'re on the national team. Who cares about one midterm?"' },
];
const SHRUG: Text[] = [
  { zh: '爸媽看了一眼成績單：「你自己覺得 OK 就好。」', en: 'Your parents glance at the report card: "If you\'re OK with it, so are we."' },
  { zh: '爸媽忙著上班，沒怎麼問成績。', en: 'Your parents are busy with work and barely ask about grades.' },
  { zh: '爸媽：「分數不重要，你開心就好。」', en: 'Parents: "Scores don\'t matter. As long as you\'re happy."' },
];

/**
 * The parents' reaction to bad grades: the stress it adds (base × upset) and a
 * line. Draws one number from rng.
 */
export function parentReaction(p: Player, rng: Rng, baseStress: number): { stress: number; line: Text; bad: boolean } {
  const upset = parentUpset(p);
  const pool = upset >= 1 ? UPSET
    : upset > 0 ? SOFTENING
    : p.parents === 'handsOff' ? SHRUG
    : onNationalTeam(p) ? TEAM
    : PROUD;
  return { stress: Math.round(baseStress * upset), line: pick(rng, pool), bad: upset > 0 };
}

/** The random 'parents' event (grades < 60). */
const NAG: Text[] = [
  { zh: '爸媽：「寫程式能當飯吃嗎？成績先顧好！」', en: 'Parents: "Can coding put food on the table? Fix your grades first!"' },
  { zh: '爸媽：「隔壁的小華又考第一名了，你呢？」', en: 'Parents: "The neighbours\' kid came top of the class again. And you?"' },
];
const NAG_SOFT: Text[] = [
  { zh: '爸媽：「比賽我們支持，但成績也別掉太多喔。」', en: 'Parents: "We support the contests, but don\'t let your grades slide too far."' },
];
const NAG_NONE: Text[] = [
  { zh: '晚餐時爸媽問你最近在寫什麼題目，聽你講了半小時的線段樹。', en: 'At dinner your parents ask what problems you are solving, and listen to half an hour of segment trees.' },
  { zh: '爸媽：「功課的事你自己安排，需要什麼再說。」', en: 'Parents: "Plan your schoolwork yourself. Tell us if you need anything."' },
];
export function parentNag(p: Player, rng: Rng): { stress: number; line: Text; bad: boolean } {
  const upset = parentUpset(p);
  const pool = upset >= 1 ? NAG : upset > 0 ? NAG_SOFT : NAG_NONE;
  return { stress: Math.round(12 * upset), line: pick(rng, pool), bad: upset > 0 };
}
