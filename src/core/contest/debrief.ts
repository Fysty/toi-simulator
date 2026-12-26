// Everything here is derived from the finished paper. Reading it, including
// previewing a different lesson, never spends time, grants XP or draws RNG.
import { isTopicId } from '../../data/topics.ts';
import type { Session, SessionDay, StudyProblem, Text } from '../types.ts';
import { canCode, ideaStage } from './ideas.ts';
import { problemTopics } from './model.ts';

export function worked(day: SessionDay) {
  return day.run.events.some(e => e.kind === 'draft' || e.kind === 'ac')
    || day.run.events.reduce((n, e) => n + (e.kind === 'think' ? e.minutes ?? 0 : 0), 0) >= 15;
}

export function questionReview(day: SessionDay, i: number): Text {
  const st = day.detail[i];
  const events = day.run.events.filter(e => e.problem === i);
  const passed = events.filter(e => e.kind === 'ac');
  const thoughts = events.filter(e => e.kind === 'think');
  const minutes = Math.round(thoughts.reduce((n, e) => n + (e.minutes ?? 0), 0));
  if (st.hacked) return { zh: '最後試著唬爛撈分。', en: 'Tried a last guess.' };
  if (st.status === 'wa') return { zh: '交了，還有錯沒抓到。', en: 'Submitted, with a bug still to find.' };
  if (st.status === 'tle') return { zh: '還卡在資源限制。', en: 'Still over the resource limit.' };
  if (st.draft) return { zh: '程式寫好了，還沒交。', en: 'Had a draft but never submitted it.' };
  if (st.thinking?.ideas.some((idea, j) => !st.solved[j] && canCode(ideaStage(idea)))) {
    return { zh: '有個做法想到了，沒寫完。', en: 'Found a solution but did not finish coding it.' };
  }
  if (passed.length) {
    if (events.some(e => e.kind === 'repair' || e.kind === 'wa')) return { zh: '找出錯誤，改過後拿到分了。', en: 'Scored after fixing a bug.' };
    const planned = thoughts.find(e => e.simplifying && e.subtasks?.some(j => st.implemented?.[j]) && (e.idea === 'unchanged' || e.idea === 'simplified'));
    if (planned) return planned.idea === 'simplified'
      ? { zh: '想出更短的寫法，交過了。', en: 'Found a shorter implementation and passed.' }
      : { zh: '想過怎麼簡化，最後照原案寫也過了。', en: 'Considered simplifying, then passed with the original plan.' };
    if (passed.length > 1) return { zh: `先拿下 ${passed[0].points} 分，再往上加分。`, en: `Secured ${passed[0].points} points, then improved.` };
    if (thoughts.some(e => e.technique === 'return' && e.t <= passed[0].t)) return { zh: '換題後回來，這次拿到分了。', en: 'Came back to the problem and scored.' };
    if (!minutes) return { zh: '寫出來，交過了。', en: 'Submitted a working solution.' };
    return { zh: `想了 ${minutes} 分鐘，寫出來了。`, en: `Spent ${minutes} min thinking and scored.` };
  }
  if (events.some(e => e.kind === 'timeout')) return { zh: '時間到了，沒能完成。', en: 'Ran out of time.' };
  return minutes ? { zh: `想了 ${minutes} 分鐘，還沒找到突破口。`, en: `Thought for ${minutes} min without scoring.` }
    : { zh: '沒有動手。', en: 'No attempt.' };
}

export const isMock = (s: Session) => s.contestId === 'toi1' || s.contestId === 'toi2';

export function studyTopic(s: Session, d: number, i: number) {
  return problemTopics(s.problemsByDay[d][i]).filter(t => isTopicId(t.id)).sort((a, b) => b.w - a.w)[0]?.id;
}

/** Keep the next unfinished goal, including a solution left on the desk.
 * No credit or practice target for a mere read, or for covered subtasks. */
export function studyProblems(s: Session, d: number): StudyProblem[] {
  const day = s.days[d];
  return day.detail.flatMap((st, i) => {
    if (st.score >= 100 || (!st.thinking && !st.draft && !st.pending && !st.implemented?.some(Boolean))) return [];
    const topic = studyTopic(s, d, i);
    if (!topic) return [];
    const pr = s.problemsByDay[d][i];
    const ready = st.thinking?.ideas.findIndex((idea, j) => !st.solved[j] && canCode(ideaStage(idea))) ?? -1;
    const target = st.pending?.[0] ?? st.draft?.set[0] ?? (ready >= 0 ? ready : undefined);
    const remaining = pr.subtasks.filter((_, j) => !st.solved[j]);
    if (!remaining.length) return [];
    const requirement = target === undefined ? Math.min(...remaining.map(x => x.req)) : pr.subtasks[target].req;
    const kind = st.status !== 'idle' ? 'debug' : target !== undefined ? 'code' : st.implemented?.some(Boolean) ? 'extend' : 'idea';
    return [{
      id: [s.startWeek ?? s.week, s.contestId, d, i].join('-'),
      contest: s.contestId, year: s.year ?? 0, day: d, label: pr.label, name: pr.name,
      topic, score: st.score, requirement, kind,
    }];
  });
}

/** Students can explain a program they wrote, not a score they guessed. */
export function lessonChoices(s: Session) {
  const d = s.days.length - 1;
  const day = s.days[d];
  if (!isMock(s) || !day || !worked(day)) return [];
  return day.problems.flatMap(({ label, name }, problem) => {
    const topic = studyTopic(s, d, problem);
    if (!topic) return [];
    const option = { problem, label, name, topic, teach: false };
    return day.detail[problem].implemented?.some(Boolean) ? [option, { ...option, teach: true }] : [option];
  });
}

export function chosenLesson(s: Session): ReturnType<typeof lessonChoices>[number] | undefined {
  const choices = lessonChoices(s);
  return choices.find(c => c.problem === s.lesson?.problem && c.teach === s.lesson.teach)
    ?? choices.find(c => s.days.at(-1)!.detail[c.problem].score < 100) ?? choices[0];
}
