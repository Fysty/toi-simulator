// Fictional camp conversations. A follow-up can mention only a decision
// that really happened, never a hidden estimate or a hypothetical score.
import { isMock, worked } from '../core/contest/debrief.ts';
import type { Session, SessionDay, Text } from '../core/types.ts';
import { FIRST } from './problems/toiCamp/first.ts';
import { SECOND } from './problems/toiCamp/second.ts';

// Use only the chosen question from the completed paper.
const families = new Map([...FIRST, ...SECOND].flat().map(card => [card.name.zh, card.family]));
export function classroomExample(name: Text): Text | undefined {
  switch (families.get(name.zh)) {
    case 'probe': return {
      zh: '講師扮演評測程式。你每問一次，旁邊的同學就在黑板上畫一筆。猜對了，次數也夠少嗎？',
      en: 'The instructor plays the judge. A classmate tallies your queries on the board. You got the answer, but did you stay within the limit?',
    };
    case 'radio': return {
      zh: '兩個人背對背坐，一個人寫下位元串，另一個人照著還原。黑板上還留著上一組用掉的位元數。',
      en: 'Two classmates sit back to back. One writes out bits and the other decodes them. The previous pair’s bit count is still on the board.',
    };
    case 'gates': return {
      zh: '講師把兩張電路圖畫在一起。輸出一樣，哪幾個邏輯閘能共用？',
      en: 'The instructor draws two circuits with the same output. Which gates could be shared?',
    };
  }
}

function leftOnPaper(day: SessionDay) {
  return day.detail.findIndex(st => !st.hacked && st.status === 'idle' && !st.draft
    && st.thinking?.ideas.some((idea, j) => idea && idea.remaining <= 0 && !st.solved[j]));
}

export function campTalk(s: Session): Text | null {
  const day = s.days.at(-1);
  if (!day || !isMock(s) || !worked(day)) return null;
  const events = day.run.events;
  const earlier = s.days[0];
  if (s.days.length > 1 && worked(earlier) && leftOnPaper(earlier) >= 0) {
    const back = events.find(e => e.kind === 'ac' && e.problem !== undefined && events.some(t =>
      t.kind === 'think' && t.problem === e.problem && t.idea === 'ready' && t.t < e.t
      && t.subtasks?.some(j => e.solved?.includes(j) && day.detail[e.problem!].implemented?.[j]) && events.some(b =>
        b.problem !== e.problem && b.t > t.t && b.t < e.t && (b.kind === 'draft' || b.kind === 'think'))));
    if (back?.problem !== undefined) {
      const label = day.problems[back.problem].label;
      return {
        zh: `「上次我說題本上畫圈的事，還記得嗎？」你翻到封面，這回 ${label} 題擱著的做法旁邊打了個勾。回頭寫完，多拿了 ${back.points} 分。`,
        en: `“Remember those circles on the cover?” There’s a tick next to ${label} this time. You went back to an idea and scored ${back.points} more points.`,
      };
    }
  }
  const left = leftOnPaper(day);
  if (left >= 0) {
    const label = day.problems[left].label;
    return {
      zh: `「${label} 題有個做法沒寫完嗎？我以前會把想到的子題圈起來，真的拿到分再打勾。快收卷的時候，常常還有好幾個空圈。」`,
      en: `“Ran out of time on an idea for ${label}? I used to circle the subtasks I knew how to solve and tick the ones I passed. Quite a few circles were still empty at the bell.”`,
    };
  }
  if (events.some(e => e.simplifying && e.idea === 'unchanged' && e.problem !== undefined
    && e.subtasks?.some(j => day.detail[e.problem!].implemented?.[j]))) return {
    zh: '「有次我也沒想出更短的寫法。時間一到就照原案開寫，才發現麻煩的地方剛才都想過一遍了。」',
    en: '“Once I couldn’t find a shorter solution either. When I sat down to code, I realised I’d already worked through the tricky bits.”',
  };
  if (events.some(e => e.blindSpot)) return {
    zh: '「我有次一模考得很好，二模卻整場捨不得離開同一題。以前能寫的題目少，還真沒想過有一天會寫不完。」',
    en: '“After a great first mock I spent the next one stuck on a single problem. When I knew fewer solutions, running out of time never crossed my mind.”',
  };
  if (events.some(e => e.kind === 'wa' || e.kind === 'repair')) return {
    zh: '「我捨不得刪小分的暴力解。滿分解怪怪的時候，兩份程式跑一樣的小測資，有時候還真是暴力那份寫錯了。」',
    en: '“I keep the brute force solution. When the full one looks off, I run both on the same tiny inputs. Sometimes it’s the brute force one that’s wrong!”',
  };
  if (events.some(e => e.technique === 'extend')) return {
    zh: '「有個同學問我小分怎麼寫。我講到一半，才發現每次重算的東西都差不多。後面那個子題突然就會了。」',
    en: '“A classmate asked about my partial solution. Halfway through explaining it, I noticed I kept recomputing almost the same thing. Suddenly I knew how to solve the next subtask.”',
  };
  if (s.days.length > 1) return {
    zh: '「昨天大家都在刷題？我跟室友拼了一晚上的拼圖。五小時的比賽，光是撐到最後就很累了。」',
    en: '“Everyone was practising last night? My roommate and I did a jigsaw. Just getting through five hours in the hall is exhausting.”',
  };
  return {
    zh: '「我最怕一看到可以套的演算法就開寫。有次停下來多想了一會，才發現排個序就好了。」',
    en: '“I used to start coding the first algorithm I recognised. Once I paused for a bit and realised all I needed was a sort.”',
  };
}
