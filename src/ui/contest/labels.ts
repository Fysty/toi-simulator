// Wording shared by the contest and history screens.
import { canCode, roundGap, type PerceivedAttempt } from '../../core/contestSession.ts';
import type { ContestDef, Localize, Text } from '../../core/types.ts';

/**
 * Label of round/day i (0-based): 第 N 場 / Round N for contests whose rounds are
 * weeks apart (dayGap > 0), Day N for same-week multi-day contests (IOI, APIO…).
 */
export const roundLabel = (def: Text & Partial<Pick<ContestDef, 'days' | 'dayGap'>>, i: number, L: Localize) =>
  roundGap(def) > 0 ? L(`第 ${i + 1} 場`, `Round ${i + 1}`) : `Day ${i + 1}`;

/** Your gut feeling about an attempt, from the (noisy) perceived chance. */
export const feeling = (p: number, L: Localize) =>
  p >= 0.85 ? L('穩', 'easy') : p >= 0.55 ? L('應該可以', 'likely') : p >= 0.25 ? L('有機會', 'maybe') : p >= 0.08 ? L('很難', 'hard') : L('沒頭緒', 'no clue');

const outlook = (info: PerceivedAttempt, L: Localize) => info.p === null
  ? L('還沒想過', 'Not explored') : canCode(info.idea) ? L('已有解法', 'ready') : feeling(info.p, L);

export function codingHint(info: PerceivedAttempt, L: Localize) {
  switch (info.effort) {
    case 'simple': return L('肯定很好寫', 'Definitely easy to code');
    case 'manageable': return L('大概不難寫', 'Probably straightforward to code');
    case 'difficult': return L('大概會很難寫', 'Probably hard to code');
    case 'unknown': return L('對實作會多複雜還沒有概念', 'No sense yet of how hard it’ll be to code');
    default: return '';
  }
}

/** The same for a narrow table cell: 「~24′ · 應該可以 · +53」. */
export const shortAttempt = (info: PerceivedAttempt, L: Localize) =>
  info.minutes === null ? codingHint(info, L) || outlook(info, L) : `~${Math.round(info.minutes)}′ · ${outlook(info, L)} · +${Math.round(info.gain)}`;

/** What an action would take and give: 「約 24 分鐘・應該可以・+53 分」. */
export function attemptText(info: PerceivedAttempt, L: Localize) {
  if (info.minutes === null) {
    return [codingHint(info, L), outlook(info, L), L(`+${info.gain} 分`, `+${info.gain} pts`)].filter(Boolean).join(L('・', ' · '));
  }
  const minutes = L(`約 ${Math.round(info.minutes)} 分鐘`, `~${Math.round(info.minutes)} min`);
  if (info.kind !== 'attempt') return minutes;
  const bonus = Math.round(info.bonus ?? 0);
  return [L('實作', 'Code ') + minutes, outlook(info, L), L(`+${Math.round(info.gain)} 分`, `+${Math.round(info.gain)} pts`), ...(bonus > 0 ? [`💡+${bonus}`] : [])].join(L('・', ' · '));
}

/** The same for fixing a wrong solution, whose chance is known: 「約 11 分鐘・成功率 71%」. */
export const debugText = ({ minutes, p }: { minutes: number; p: number }, L: Localize) =>
  L(`約 ${Math.round(minutes)} 分鐘・成功率 ${Math.round(p * 100)}%`, `~${Math.round(minutes)} min · ${Math.round(p * 100)}% success`);
