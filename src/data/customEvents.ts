// Run functions for scheduled events of type 'custom' (see schedule.ts).
// run(state, info, ctx) is called every year in that week for every player,
// so each one checks its own eligibility first.
import { learn, grow } from '../core/learning.ts';
import { hasQual } from '../core/player.ts';
import { normal } from '../core/rng.ts';
import { TOPIC_IDS } from './topics.ts';
import type { Ctx, GameState, WeekInfo } from '../core/types.ts';

// 國培: about three weeks of national team training between 二階 and the IOI,
// only for players who made the team this school year.
const NATIONAL_TRAINING = [
  {
    zh: '國培第一週在台南：每天早上一場模擬賽，下午檢討，晚上在宿舍補題。',
    en: 'National training, week 1 in Tainan: a mock contest every morning, review in the afternoon, upsolving in the dorm at night.',
  },
  {
    zh: '國培第二週移到新竹，教練出的題目一題比一題毒，你學到好多沒看過的技巧。',
    en: 'Week 2 moves to Hsinchu. The coaches’ problems get nastier every day, and you learn tricks you have never seen.',
  },
  {
    zh: '國培最後一週在台北。打了一場往年 IOI 的 virtual，被電到懷疑人生。教練說：「現在輸，總比在 IOI 輸好。」',
    en: 'The last week is in Taipei. A virtual run of a past IOI crushes you completely. The coach says: "Better to lose now than at the IOI."',
  },
];

export function nationalTraining(stage: number) {
  return (state: GameState, info: WeekInfo, ctx: Ctx) => {
    const p = state.player;
    if (!hasQual(p, 'ioi', info.year)) return;
    p.flags.nationalTraining = (p.flags.nationalTraining ?? 0) + 1;
    for (const id of TOPIC_IDS) learn(p, id, 2.5);
    learn(p, ctx.focus, 4);
    grow(p, 'speed', 1.2);
    grow(p, 'debug', 1.2);
    grow(p, 'impl', 0.5);
    p.energy -= 10;
    const { zh, en } = NATIONAL_TRAINING[stage];
    if (stage === NATIONAL_TRAINING.length - 1) {
      p.stress += 10;
      p.motivation += 4; // the loss lights a fire
      ctx.say(zh, en, 'bad');
    } else {
      p.stress += 4;
      p.motivation += 3;
      ctx.say(zh, en, 'good');
    }
  };
}

// 科學班 資格考. Representing Taiwan at the IOI exempts you from it.
export function scienceQualExam(state: GameState, info: WeekInfo, ctx: Ctx) {
  const p = state.player;
  if (!p.flags.scienceClass || p.flags.qualExam) return;
  if (p.qualifications.some((q) => q.startsWith('ioi@'))) {
    p.flags.qualExam = 'exempt';
    p.stress -= 15;
    p.motivation += 5;
    ctx.say(
      '科學班資格考：國手免考！同學在教室裡埋頭寫考卷，你在圖書館寫題。',
      'Science-class qualifying exam: national team members are exempt! Your classmates sweat over the paper while you solve problems in the library.',
      'good',
    );
    return;
  }
  const score = p.grades + normal(ctx.rng, 0, 8);
  p.stress += 6;
  if (score >= 60) {
    p.flags.qualExam = 'pass';
    ctx.say('📝 科學班資格考：通過了，鬆了一口氣。', '📝 Science-class qualifying exam: passed. What a relief.', 'good');
  } else {
    p.flags.qualExam = 'fail';
    p.motivation -= 6;
    ctx.say('📝 科學班資格考：沒過。成績單上的紅字很刺眼。', '📝 Science-class qualifying exam: failed. The red marks on the report card sting.', 'bad');
  }
}
