// 賽後檢討: the topic(s) that cost the most gettable points.
import { TOPIC_BY_ID } from '../../data/topics.ts';
import { problemTopics, effectiveSkill } from './model.ts';
import type { Review, Session, TopicId, TopicMix } from '../types.ts';

// The topic that cost the most "gettable" points: unsolved subtasks whose
// requirement was within reach of your skill, split across the problem's
// topics by weight. Names two topics when the runner-up is close.
export function contestReview(s: Session): Review | null {
  type Points = Partial<Record<TopicId, number>>;
  const lost: Points = {};
  const all: Points = {};
  const add = (table: Points, pr: TopicMix, pts: number) => {
    for (const t of problemTopics(pr)) table[t.id] = (table[t.id] ?? 0) + pts * t.w;
  };
  s.days.forEach((d, di) => {
    s.problemsByDay[di].forEach((pr, i) => {
      const st = d.detail[i];
      const { solved } = st;
      const open = pr.subtasks.reduce((a, sub, j) => a + (solved[j] ? 0 : sub.points), 0);
      // Hack points shrink every unsolved subtask's share evenly.
      const keep = open > 0 ? Math.max(0, 1 - (st.hack || 0) / open) : 0;
      pr.subtasks.forEach((sub, j) => {
        if (solved[j]) return;
        const share = sub.points * keep;
        add(all, pr, share);
        if (effectiveSkill({ ...s.entity, form: 0, stress: s.baseStress }, pr, sub) + 8 >= sub.req) add(lost, pr, share);
      });
    });
  });
  const table = Object.keys(lost).length ? lost : all;
  const [top, second] = (Object.entries(table) as [TopicId, number][]).sort((a, b) => b[1] - a[1]);
  if (!top || top[1] <= 0) return null;
  const name = (id: TopicId) => TOPIC_BY_ID[id] ?? { zh: id, en: id };
  const t = name(top[0]);
  if (second && second[1] >= 0.8 * top[1] && Math.round(second[1]) > 0) {
    const u = name(second[0]);
    const pts = Math.round(top[1] + second[1]);
    return {
      topic: top[0],
      topics: [top[0], second[0]],
      points: pts,
      zh: `輸在${t.zh}和${u.zh}沒有想好（少了 ${pts} 分）`,
      en: `${t.en} and ${u.en} cost you the most (${pts} points)`,
    };
  }
  const pts = Math.round(top[1]);
  return {
    topic: top[0],
    topics: [top[0]],
    points: pts,
    zh: `輸在${t.zh}沒有想好（少了 ${pts} 分）`,
    en: `${t.en} cost you the most (${pts} points)`,
  };
}
