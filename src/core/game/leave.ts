// 公假: on a school week, with enough 好感 from both the teachers and the
// parents, the player may ask for leave once a week (user's notes 「請公假」:
// 「任一周都可以請，但是越接近比賽成功率越高」). Granted, the week has 6 slots
// like a vacation week (slotsFor) and costs some grades (classes missed);
// advanceWeek logs the outcome and clears state.leave once the week is played.
import { CONTESTS } from '../../data/contests.ts';
import { TOTAL_WEEKS, weekInfo } from '../calendar.ts';
import { addFavour } from '../parents.ts';
import { hasQual } from '../player.ts';
import { chance } from '../rng.ts';
import { upcomingEvents } from './schedule.ts';
import type { GameState, LeaveRequest } from '../types.ts';

/** Both 好感 must be at least this to ask. */
export const LEAVE_MIN_FAVOUR = 50;
/** A contest further away than this many weeks gives no proximity bonus. */
export const LEAVE_HORIZON = 8;
/** Grades lost in a granted 公假 week (on top of the weekly drift). */
export const LEAVE_GRADES = 2.5;

/**
 * Weeks until the next contest the player is entered in or eligible for
 * (0 = this week), or null if none within LEAVE_HORIZON.
 */
export function weeksToContest(state: GameState): number | null {
  const year = weekInfo(state.week).year;
  for (const u of upcomingEvents(state, LEAVE_HORIZON + 1)) {
    if (u.ev.type !== 'contest' || !u.eligible) continue;
    const skip = CONTESTS[u.ev.id].skipIf;
    if (skip && hasQual(state.player, skip, year)) continue;
    return u.inWeeks;
  }
  return null;
}

/** Why 公假 can't be asked this week (see leaveBlock). */
export type LeaveBlock = 'busy' | 'vacation' | 'asked' | 'camp' | 'burnout' | 'favour';

/**
 * True when a contest the player takes part in this week already takes them
 * out of school (a missSchool camp, or a later round of one they are in):
 * that week costs MISS_SCHOOL_GRADES already (contests.ts campWeek / afterRound).
 */
export function campThisWeek(state: GameState): boolean {
  const year = weekInfo(state.week).year;
  return upcomingEvents(state, 1).some((u) => {
    if (u.inWeeks !== 0 || u.ev.type !== 'contest' || !u.eligible) return false;
    const def = CONTESTS[u.ev.id];
    return !!def.missSchool && !(def.skipIf && hasQual(state.player, def.skipIf, year));
  });
}

/**
 * Why the player can't ask for 公假 this week, or null if they can:
 * busy (the game is over or a contest is waiting), vacation, asked (already
 * this week), camp (a camp already takes them out of school), burnout (every
 * slot is rest, so leave would only cost grades), favour (either 好感 below
 * LEAVE_MIN_FAVOUR).
 */
export function leaveBlock(state: GameState): LeaveBlock | null {
  if (state.ending || state.pendingContest || state.week >= TOTAL_WEEKS) return 'busy';
  if (weekInfo(state.week).vacation) return 'vacation';
  if (state.leave?.week === state.week) return 'asked';
  if (campThisWeek(state)) return 'camp';
  if ((state.player.flags.burnout ?? 0) > 0) return 'burnout';
  const f = state.player.favour;
  if (Math.min(f.teacher, f.parents) < LEAVE_MIN_FAVOUR) return 'favour';
  return null;
}

/**
 * The chance (0.05–0.95, rounded to 0.01) that a 公假 request this week is
 * granted, or null if the player can't ask (leaveBlock).
 * 0.10 + 0.60 × nearness + 0.25 × (lower 好感 − 50) / 50, where nearness is 1
 * in a contest week and falls to 0 at LEAVE_HORIZON weeks.
 */
export function leaveChance(state: GameState): number | null {
  if (leaveBlock(state)) return null;
  const f = state.player.favour;
  const low = Math.min(f.teacher, f.parents);
  const d = weeksToContest(state);
  const near = d === null ? 0 : Math.max(0, 1 - d / LEAVE_HORIZON);
  const p = 0.1 + 0.6 * near + 0.25 * ((low - LEAVE_MIN_FAVOUR) / (100 - LEAVE_MIN_FAVOUR));
  return Math.round(Math.max(0.05, Math.min(0.95, p)) * 100) / 100;
}

/**
 * Ask for 公假 this week (draws one number from state.rng). Sets state.leave;
 * costs a little 好感 when granted (teacher −3, parents −1), more when denied
 * (−6 / −3). The next week's log says how it went. Throws if leaveChance is null.
 */
export function requestLeave(state: GameState): LeaveRequest {
  const p = leaveChance(state);
  if (p === null) throw new Error('Cannot ask for 公假 this week');
  const granted = chance(state.rng, p);
  if (granted) addFavour(state.player, -3, -1);
  else addFavour(state.player, -6, -3);
  state.leave = { week: state.week, granted };
  return { ...state.leave };
}

/** This week's request, if it is for this week. */
export const leaveThisWeek = (state: Pick<GameState, 'week' | 'leave'>) =>
  state.leave && state.leave.week === state.week ? state.leave : null;
