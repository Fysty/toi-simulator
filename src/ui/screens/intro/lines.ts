// What is said in the opening of a new game, line by line.
import type { Text } from '../../../core/types.ts';
import type { ClipId } from '../../pixel/clips.ts';

export type BoardId = 'roadmap' | 'week' | 'stats';
export interface IntroLine {
  /** Without one it is narration. */
  who?: 'guide';
  /** What it says; the player's name goes in. */
  text: (name: string) => Text;
  /** What is shown meanwhile, instead of the two of you. */
  board?: BoardId;
  /** What you do meanwhile. */
  you?: ClipId;
}

const say = (zh: string, en: string) => () => ({ zh, en });

export const INTRO: IntroLine[] = [
  { text: say('你升上高一了！今天是報到日，這就是你接下來三年要就讀的學校。', 'You are in 10th grade now! Today is registration day, and this is your school for the next three years.') },
  { text: say('有好多社團的學長姐在校門口宣傳。', 'Seniors from all kinds of clubs are recruiting at the school gate.') },
  {
    who: 'guide',
    text: (name) => ({
      zh: `你就是${name}嗎？聽說你想要參加程式競賽。我是資訊社的學長，歡迎你加入我們！`,
      en: `Are you ${name}? I hear you want to do competitive programming. I'm a senior in the CS club. Welcome aboard!`,
    }),
  },
  { who: 'guide', text: say('趁現在還是暑假，我來跟你介紹一下接下來你要參加的比賽，好讓你先做準備。', "While it's still summer, let me show you the contests ahead, so you can start preparing.") },
  { who: 'guide', board: 'roadmap', text: say('這些是每年的重要比賽，記得看好日期。上場後想過才知道題目有多難。卡住就先換題，記得留時間寫程式喔！', 'Watch the dates of these big contests. Think first to gauge the difficulty. Switch problems if you get stuck and leave time to code!') },
  {
    who: 'guide', board: 'roadmap',
    text: say(
      '區賽沒晉級也別灰心，APCS 考得好一樣能參加初選，而且每個學年都能重新挑戰。路線圖之後隨時可以從畫面上方打開。',
      "If the regional doesn't work out, a good APCS result still gets you into the prelim, and every school year is a new chance. You can open this roadmap any time from the top of the screen.",
    ),
  },
  {
    who: 'guide', board: 'week',
    text: say(
      '平常上課的時候，每週有 4 個時段可以自己安排，放假有 6 個。再選一個專注主題，練習的時候就會加強它。',
      'In a school week you have 4 time slots to plan, and 6 during breaks. Pick a focus topic too: that is what your practice improves.',
    ),
  },
  { who: 'guide', board: 'stats', text: say('練習很重要，但也別把自己操壞了。記得留時間休息，學校的課業也要顧。', "Practice matters, but don't wear yourself out. Leave time to rest, and keep up with school too.") },
  {
    who: 'guide', you: 'fist',
    text: say('大概是這樣，平常也可以來參加資訊社的社課。祝你好運，總有一天當上 IOI 國手！', "That's about it. Come to our club sessions, too. Good luck: may you make the IOI team one day!"),
  },
];
