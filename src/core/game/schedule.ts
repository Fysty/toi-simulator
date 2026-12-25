// Calendar queries: slots per week, schedule entries, eligibility, the
// rounds of staged contests and the upcoming-events list (no state changes).
import { CONTESTS } from '../../data/contests.ts';
import { SCHEDULE } from '../../data/schedule.ts';
import { TOTAL_WEEKS, weekInfo } from '../calendar.ts';
import { roundGap } from '../contestSession.ts';
import { hasQual } from '../player.ts';
import { finalPending } from '../selection.ts';

export const slotsFor = (state) => (weekInfo(state.week).vacation ? 6 : 4);

export function eventName(ev) {
  return ev.type === 'contest' ? CONTESTS[ev.id] : ev;
}

export function isEligible(player, ev, year) {
  if (ev.grades && !ev.grades.includes(player.grade)) return false;
  if (ev.type !== 'contest') return typeof ev.eligible === 'function' ? !!ev.eligible(player, year) : true;
  const def = CONTESTS[ev.id];
  if (def.entry === 'open') return true;
  if (typeof def.entry === 'function') return def.entry(player, year);
  return hasQual(player, def.entry, year);
}

// Round names for staged contests in the calendar: 一模 / 二模 / …
const MOCK_ZH = '一二三四五六七八九十';
export const roundName = (k) => ({ zh: `${MOCK_ZH[k] ?? k + 1}模`, en: `Round ${k + 1}` });

const roundEntryName = (def, k) => {
  const r = roundName(k);
  return { zh: `${def.zh}・${r.zh}`, en: `${def.en} · ${r.en}` };
};

// Weeks of the year (relative to the scheduled week) of each round of a contest entry.
const roundOffsets = (ev) => {
  if (ev.type !== 'contest') return [0];
  const def = CONTESTS[ev.id];
  const gap = roundGap(def);
  return gap > 0 ? Array.from({ length: def.days }, (_, k) => k * gap) : [0];
};

// A schedule entry that falls on a later round of another entry of the same
// staged contest: that week is already covered by the running contest.
export function isLaterRoundSlot(ev) {
  if (ev.type !== 'contest') return false;
  return SCHEDULE.some(
    (e) => e !== ev && e.type === 'contest' && e.id === ev.id && roundOffsets(e).slice(1).some((o) => e.week + o === ev.week),
  );
}

export function upcomingEvents(state, horizon = 10) {
  const out = [];
  const running = state.roundContest ?? state.pendingContest;
  for (let w = state.week; w < Math.min(TOTAL_WEEKS, state.week + horizon); w++) {
    const info = weekInfo(w);
    for (const ev of SCHEDULE) {
      if (ev.type === 'flavor' || isLaterRoundSlot(ev)) continue;
      const offsets = roundOffsets(ev);
      const k = offsets.findIndex((o) => (ev.week + o) % 52 === info.weekOfYear);
      if (k < 0) continue;
      if (ev.grades && !ev.grades.includes(info.grade)) continue;
      // Later rounds: only for the contest you are actually in (eligibility is checked at round 1).
      if (k > 0) {
        if (running?.contestId === ev.id && w > (running.week ?? -1)) {
          out.push({ inWeeks: w - state.week, ev, round: k, name: roundEntryName(CONTESTS[ev.id], k), eligible: true });
        }
        continue;
      }
      const eligible = ev.type === 'selection'
        ? finalPending(state, info.year)
        : isEligible({ ...state.player, grade: info.grade }, ev, info.year);
      if ((ev.type === 'custom' || ev.type === 'selection') && !eligible) continue;
      if (offsets.length > 1) {
        // A staged contest: list round 1 and the later rounds inside the horizon.
        const def = CONTESTS[ev.id];
        offsets.forEach((o, j) => {
          if (w + o < Math.min(TOTAL_WEEKS, state.week + horizon)) {
            out.push({ inWeeks: w + o - state.week, ev, round: j, name: roundEntryName(def, j), eligible });
          }
        });
        continue;
      }
      out.push({ inWeeks: w - state.week, ev, name: eventName(ev), eligible });
    }
  }
  return out.sort((a, b) => a.inWeeks - b.inWeeks);
}
