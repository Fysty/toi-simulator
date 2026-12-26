// Carry-over between contests. Practice helps on the individual solution the
// player chooses to revisit or build on. It never awards points by itself.
import type { ContestId, Entity, Player, Progress, Run, Subtask, TopicWeight } from '../types.ts';
import { topicSkill } from './model.ts';

export function contestPractice(p: Player, id: ContestId, year?: number): Entity['practice'] {
  const xp = p.experience;
  if (!xp?.days) return;
  const repeat = (xp.firstYear[id] ?? Infinity) < (year ?? 0);
  const camp = xp.camp && xp.camp.year === year ? xp.camp.mocks : 0;
  // Most of the first season is learning to settle in. Later gains come
  // from using the two techniques and discussing this year's mocks.
  const poise = Math.min(0.8, xp.days / 10) + (repeat ? 0.2 : 0);
  const scale = id === 'toi2' ? 1 : id === 'toi1' ? 0.8 : id === 'toiPrelim' ? 0.5 : 0.15;
  const general = 10 * poise + (id === 'toi1' || id === 'toi2' ? 2 * camp : 0);
  return {
    poise,
    returning: scale * (general + Math.min(6, xp.returns * 1.5)),
    extending: scale * (general + Math.min(6, xp.extensions * 1.5)),
  };
}

export function technique(st: Progress, sub: Subtask, j: number) {
  if (sub.dependencies?.some(d => st.implemented?.[d.from]) || sub.covers?.some(k => st.implemented?.[k])) return 'extend';
  if (st.thinking?.ideas[j]?.revisited) return 'return';
}

export function practiceBonus(me: Entity, st: Progress, sub: Subtask, j: number, topics: TopicWeight[]) {
  if (!me.practice) return 0;
  const use = technique(st, sub, j);
  if (!use) return 0;
  const amount = use === 'return' ? me.practice.returning : me.practice.extending;
  // The perceived view gets the same calculation using only believed topics.
  return topics.reduce((n, t) => n + t.w * Math.min(amount, Math.max(0, (64 - topicSkill(me, t.id)) * 0.8)), 0);
}

// Only real work elsewhere gives a fresh perspective. Mark the ideas that
// existed at that point, never all future attempts on the problem.
export function workElsewhere(run: Run, i: number) {
  if (!run.track) return;
  for (const [k, st] of run.progress.entries()) {
    if (k === i || !st.thinking || st.hacked) continue;
    for (const idea of st.thinking.ideas) {
      if (idea && idea.minutes >= 5 && idea.remaining > 0) idea.revisited = true;
    }
  }
}
