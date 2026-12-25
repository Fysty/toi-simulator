// Endings are checked in priority order; the first match wins.
import type { AwardTier, ContestId, Ending, GameState, Player } from './types.ts';
const hasAward = (p: Player, contestId: ContestId, tiers?: AwardTier[]) =>
  p.awards.some((a) => a.contestId === contestId && (!tiers || tiers.includes(a.tier)));
const everQualified = (p: Player, id: ContestId) => p.qualifications.some((q) => q.startsWith(`${id}@`));
const qualYears = (p: Player, id: ContestId) =>
  p.qualifications.filter((q) => q.startsWith(`${id}@`)).map((q) => Number(q.split('@')[1]));
// Made the national team in a later school year than the first time you were
// cut at a selection camp (flags.firstCutYear is set by hooks.ts).
const cameBack = (p: Player) => {
  const cut = p.flags.firstCutYear;
  return cut !== undefined && qualYears(p, 'ioi').some((y) => y > cut);
};

export const ENDINGS: (Ending & { test: (p: Player) => boolean })[] = [
  {
    id: 'ioi_gold',
    test: (p) => hasAward(p, 'ioi', ['gold']),
    zh: 'IOI 金牌：台灣之光',
    en: 'IOI Gold: Pride of Taiwan',
    desc: { zh: '你站上了世界的頂端。新聞、學校紅布條，還有一堆學弟妹的崇拜眼神。', en: 'You reached the top of the world. News coverage, school banners, and a crowd of admiring juniors.' },
  },
  {
    id: 'ioi_medal',
    test: (p) => hasAward(p, 'ioi'),
    zh: 'IOI 獎牌得主',
    en: 'IOI Medalist',
    desc: { zh: '你代表台灣在國際舞台上拿下獎牌。', en: 'You represented Taiwan and brought home a medal.' },
  },
  {
    id: 'comeback',
    test: (p) => cameBack(p),
    zh: '遲來的國手',
    en: 'The Comeback',
    desc: {
      zh: '你曾經在回程的接駁車上哭過。後來的你沒有放棄，終於在名單上看到了自己的名字。',
      en: 'You once cried alone on the shuttle bus home. You kept going, and finally saw your own name on the list.',
    },
  },
  {
    id: 'science_ioi',
    test: (p) => !!p.flags.scienceClass && everQualified(p, 'ioi'),
    zh: '科學班國手',
    en: 'Science-Class Olympian',
    desc: {
      zh: '資格考免考、專題也勉強交了出去。你是科學班學弟妹口中的傳說。',
      en: 'Exempt from the qualifying exam, research project somehow handed in: you are a legend among the science-class juniors.',
    },
  },
  {
    id: 'national_team',
    test: (p) => everQualified(p, 'ioi'),
    zh: '資訊國手',
    en: 'National Team Member',
    desc: { zh: '你是全國前四名，代表台灣出國比賽。', en: 'Top four in the country: you represented Taiwan abroad.' },
  },
  {
    id: 'toi_camp',
    test: (p) => everQualified(p, 'toi2'),
    zh: 'TOI 二階選手',
    en: 'TOI Stage-2 Finalist',
    desc: { zh: '你擠進了全國最強的一小群人，資工系的門為你敞開。', en: 'You made the tiny group of the nation’s strongest. CS departments are eager to have you.' },
  },
  {
    id: 'nhspc_top',
    test: (p) => hasAward(p, 'nhspc', ['first', 'second']),
    zh: '全國賽得獎者',
    en: 'National Prize Winner',
    desc: { zh: '全國賽的好成績讓你在升學時有很大的優勢。', en: 'A top national prize gives you a big edge in university admissions.' },
  },
  {
    id: 'camp_friends',
    test: (p) => everQualified(p, 'toi1') && !!p.flags.campFriends,
    zh: '選訓營的朋友們',
    en: 'Friends from Camp',
    desc: {
      zh: '你沒有選上國手，但那兩週在交誼廳的狼人殺和日麻，是你高中三年最難忘的回憶。',
      en: 'You didn’t make the team, but those two weeks of werewolf and mahjong in the camp lounge are your best memories of high school.',
    },
  },
  {
    id: 'science_researcher',
    test: (p) => !!p.flags.scienceClass && (p.flags.projectProgress ?? 0) >= 25 && p.flags.qualExam === 'pass',
    zh: '科學班研究者',
    en: 'Science-Class Researcher',
    desc: {
      zh: '競程沒有走到最遠，但你的專題得了獎，資格考也順利通過，大學教授已經在等你了。',
      en: 'Competitive programming didn’t take you all the way, but your research project won a prize and you passed the qualifying exam. A professor is already waiting for you.',
    },
  },
  {
    id: 'apcs_ace',
    test: (p) => !!p.apcs && p.apcs.implLevel >= 5 && p.apcs.conceptLevel >= 5,
    zh: 'APCS 雙五級分',
    en: 'Perfect APCS',
    desc: { zh: '靠著 APCS 滿級分，你申請上了理想的資工系。', en: 'A perfect APCS score gets you into the CS program you wanted.' },
  },
  {
    id: 'gsat_star',
    test: (p) => (p.gsat ?? 0) >= 52,
    zh: '學測高手',
    en: 'GSAT Star',
    desc: { zh: '程式之路沒走到最遠，但你的學測考得很漂亮。', en: 'Competitive programming didn’t take you all the way, but you aced the GSAT.' },
  },
  {
    id: 'burned_out',
    test: (p) => p.burnouts >= 3,
    zh: '燃燒殆盡',
    en: 'Burned Out',
    desc: { zh: '你太拼了。也許該學會好好休息。', en: 'You pushed too hard. Maybe it’s time to learn to rest.' },
  },
  {
    id: 'credit_trouble',
    // Any student: failed finals (game/week.ts) and, in 科學班, the humanities credits event.
    test: (p) => (p.flags.creditsFailed ?? 0) >= 3,
    zh: '暑修常客',
    en: 'Summer School Regular',
    desc: {
      zh: '國文、歷史、體育輪流被當，暑假都在補修學分。寫程式的時間，只剩下晚上。',
      en: 'Chinese, history and PE took turns failing you; every summer went to making up credits. Coding only happened at night.',
    },
  },
  {
    id: 'ordinary',
    test: () => true,
    zh: '平凡的高中生活',
    en: 'An Ordinary High School Life',
    desc: { zh: '沒有獎牌，但你學會了寫程式，也有一群好朋友。', en: 'No medals, but you learned to code and made good friends.' },
  },
];

export function evaluateEnding(state: GameState): Ending {
  const p = state.player;
  const e = ENDINGS.find((x) => x.test(p))!;
  return { id: e.id, zh: e.zh, en: e.en, desc: e.desc };
}
