import { TOPIC_BY_ID } from '../data/topics.ts';
import { grow, learn } from './learning.ts';
import type { Ctx, Player, StudyProblem, Text } from './types.ts';

// Re-evaluate every week. A hard problem can become a good match after a
// course, and a long-forgotten easy one may be worth very little by then.
export function studyFit(p: Player, q: StudyProblem) {
  if (q.kind === 'code' || q.kind === 'debug') return q.kind;
  const gap = q.requirement - p.skills[q.topic];
  if (gap > 12) return 'hard';
  if (gap < -12) return 'easy';
  return q.kind;
}

export const STUDY_DESCRIPTIONS: Record<ReturnType<typeof studyFit>, Text> = {
  hard: { zh: '題解還看不太懂，先打基礎', en: 'Still out of reach. Work on the basics.' },
  easy: { zh: '現在做起來很輕鬆', en: 'An easy refresher now' },
  code: { zh: '有想法，差在實作', en: 'An idea left to implement' },
  debug: { zh: '回頭修程式', en: 'A submission to fix' },
  idea: { zh: '感覺快想通了', en: 'Within reach' },
  extend: { zh: '從部分分往上推', en: 'Build on a partial solution' },
};

export function upsolveFromNotebook(p: Player, ctx: Ctx) {
  const q = ctx.upsolve && p.notebook?.find(item => item.id === ctx.upsolve);
  if (!q) return false;
  const topic = TOPIC_BY_ID[q.topic];
  const fit = studyFit(p, q);
  if (fit === 'hard') {
    learn(p, q.topic, 2);
    ctx.say(`《${q.name.zh}》還有點難，先複習了${topic.zh}，題目留著下次再試。`, `Studied some ${topic.en} foundations. Kept “${q.name.en}” for another attempt.`, 'muted');
    return true;
  }
  // Substitute for the normal activity, never stack both rewards.
  const [subject, debug, impl] = {
    code: [3, 0.5, 3.5], debug: [2, 3.5, 0.8], easy: [2, 0.5, 0.3],
    idea: [10, 0.5, 0.6], extend: [8, 0.8, 1.6],
  }[fit];
  learn(p, q.topic, subject);
  grow(p, 'debug', debug);
  grow(p, 'impl', impl);
  p.notebook = p.notebook!.filter(item => item.id !== q.id);
  const result = fit === 'debug' ? { zh: '修好了上次的程式', en: 'Fixed the submission' }
    : fit === 'code' ? { zh: '把上次想到的做法寫完了', en: 'Finished coding the idea' }
    : { zh: `弄懂了${topic.zh}的做法`, en: `Worked through the ${topic.en} solution` };
  ctx.say(`補題《${q.name.zh}》：${result.zh}。`, `“${q.name.en}” — ${result.en}.`, 'good');
  return true;
}
