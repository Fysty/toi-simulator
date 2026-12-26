import { TOPIC_BY_ID } from '../../data/topics.ts';
import { campTalk } from '../../data/campTalk.ts';
import { chosenLesson, isMock, studyProblems, worked } from '../contest/debrief.ts';
import { grow, learn } from '../learning.ts';
import { clampPlayer } from '../player.ts';
import type { Player, Say, Session } from '../types.ts';

/** Commit on leaving the result screen. In a staged camp the earlier mock
 * already went through this path. Multi-day papers settle together. */
export function learnFromContest(p: Player, s: Session, say: Say) {
  const year = s.year ?? 0;
  const first = s.dayGap ? s.days.length - 1 : 0;
  let days = 0;
  let added = 0;
  for (let d = first; d < s.days.length; d++) {
    const day = s.days[d];
    const problems = studyProblems(s, d);
    if (problems.length) {
      (p.notebook ??= []).push(...problems);
      added += problems.length;
    }
    if (!worked(day)) continue;
    const xp = p.experience ??= { days: 0, returns: 0, extensions: 0, firstYear: {} };
    xp.days++;
    days++;
    xp.firstYear[s.contestId] ??= year;
    // A useful attempt counts even if it didn't pass. Repeating the same
    // action in a day cannot farm the technique.
    if (day.run.events.some(e => e.technique === 'return')) xp.returns++;
    if (day.run.events.some(e => e.technique === 'extend')) xp.extensions++;
    if (isMock(s)) {
      if (xp.camp?.year !== year) xp.camp = { year, mocks: 0 };
      xp.camp.mocks++;
    }
  }
  if (days) say('又累積了一些比賽經驗。', 'You gained contest experience.', 'good');
  if (added) say(`題單多了 ${added} 題，之後排補題時可以選。`, `Saved ${added} ${added === 1 ? 'problem' : 'problems'} in your notebook for later.`, 'info');
  const lesson = chosenLesson(s);
  if (!lesson) return;
  const talk = campTalk(s);
  if (talk) say(`國手分享　${talk.zh}`, `Team alumni　${talk.en}`, 'muted');
  const { topic, label, teach } = lesson;
  learn(p, topic, teach ? 3 : 7);
  grow(p, 'impl', teach ? 2 : 0.4);
  grow(p, 'debug', teach ? 1 : 0.4);
  clampPlayer(p);
  const name = TOPIC_BY_ID[topic];
  if (teach) say(`試著講解 ${label} 題，同學的問題讓你把實作細節想得更清楚了。`, `Explaining ${label} to a classmate helped you work through the implementation details.`, 'good');
  else say(`跟著講師推了一遍 ${label} 題的解法，對${name.zh}更有概念了。`, `You followed the walkthrough for ${label} and learned more about ${name.en}.`, 'good');
}
