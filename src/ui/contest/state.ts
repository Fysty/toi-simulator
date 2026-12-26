// What the player is doing on the contest screen (never saved): the ticked
// subtasks, the picked problem, the open problem page. The rules are in core.
import {
  autoPlayPendingContest, contestAction, finishPendingContest, nextContestDay,
} from '../../core/game.ts';
import { canAct, canCode, coverClosure, perceivedAttempt, problemView, stressChoices } from '../../core/contestSession.ts';
import { lessonChoices } from '../../core/contest/debrief.ts';
import type { Effort } from '../../core/contest/stressTypes.ts';
import type { Action, GameState, LiveSession, ProblemView, Session, SubtaskView, ThinkBudget } from '../../core/types.ts';

/** A command on the contest screen. */
export type ContestCommand =
  | { type: 'contest'; act: 'lesson'; problem: number; teach: boolean }
  | { type: 'contest'; act: 'plan' | 'write' | 'attempt' | 'optimize' | 'test' | 'hack' | 'open'; problem: number }
  | { type: 'contest'; act: 'verify'; problem: number; scope: Effort }
  | { type: 'contest'; act: 'think'; problem: number; budget: ThinkBudget }
  | { type: 'contest'; act: 'aim'; problem: number; simplify: boolean }
  | { type: 'contest'; act: 'cancelTest' | 'cancelPlan' }
  | { type: 'contest'; act: 'toggle'; problem: number; subtask: number }
  /** Without a problem: read all that are left. */
  | { type: 'contest'; act: 'read'; problem?: number }
  | { type: 'contest'; act: 'rest' | 'end' | 'auto' | 'overview' | 'results' | 'nextDay' | 'finish' };

export interface ContestUi {
  thinking: { problem: number; simplify?: boolean; spent?: number; previousEstimate?: number } | null;
  /** Problem whose test choices are open. */
  testing: number | null;
  /** Ticked subtasks per contest day and problem. */
  picked: Map<string, number[]>;
  /** The problem the keyboard acts on, on day `day`. */
  focus: { day: string; problem: number } | null;
  /** The day whose picked problem is open as a page; otherwise the overview shows. */
  page: string | null;
  /**
   * When the last action of a day uses up the time, the screen stays as it was
   * with 「TIME OVER!」 until the player asks for the results. The session itself
   * has moved on (and is saved); `view` keeps the finished day for display.
   */
  over: { session: Session; view: LiveSession } | null;
}
export const newContestUi = (): ContestUi => ({ thinking: null, testing: null, picked: new Map(), focus: null, page: null, over: null });

const dayKey = (s: Session) => `${s.contestId}|${s.startWeek ?? s.week}|${s.day}`;
const isLive = (s: Session): s is LiveSession => !!s.run;

export const isTimeOver = (cu: ContestUi, s: Session | null) => !!s && cu.over?.session === s;
/** The day on screen: the finished one while TIME OVER shows. Null between days. */
export function shownSession(cu: ContestUi, s: Session): LiveSession | null {
  if (cu.over?.session === s) return cu.over.view;
  return isLive(s) && !s.finished ? s : null;
}

// ---------- the picked problem ----------
export function focusedProblem(cu: ContestUi, s: LiveSession): number | null {
  const f = cu.focus;
  return f && f.day === dayKey(s) && f.problem < s.run.problems.length ? f.problem : null;
}
/** The open problem page, or null for the overview (how every contest day starts). */
export const openProblem = (cu: ContestUi, s: LiveSession) => (cu.page === dayKey(s) ? focusedProblem(cu, s) : null);
const focusProblem = (cu: ContestUi, s: LiveSession, problem: number) => (cu.focus = { day: dayKey(s), problem });

// ---------- ticking subtasks ----------
// A stuck (failed) subtask can be picked again when the engine allows a rethink.
export const canRethink = (s: LiveSession, i: number, j: number) => canAct(s.run, { type: 'attempt', problem: i, subtasks: [j] });
const isOpen = (s: LiveSession, i: number, x: SubtaskView, j: number) => !x.solved && (!x.failed || canRethink(s, i, j));
/** Whether real work on the problem is still possible (nothing broken to fix first). */
export const isEditable = (s: LiveSession, v: ProblemView) => v.status === 'idle' && !v.draft && !v.hacked && !s.run.over;
export const canPick = (s: LiveSession, i: number, v: ProblemView, j: number) =>
  isEditable(s, v) && !!v.subtasks?.[j] && isOpen(s, i, v.subtasks[j], j);

/** The subtasks ticked for problem i. Nothing is ticked until the player does it. */
export const pickedSubtasks = (cu: ContestUi, s: LiveSession, i: number, v: ProblemView): number[] =>
  (cu.picked.get(`${dayKey(s)}|${i}`) ?? []).filter((j) => v.subtasks?.[j] && isOpen(s, i, v.subtasks[j], j));

/** The selection after clicking subtask j. */
export function toggled(subtasks: SubtaskView[], picked: number[], j: number): number[] {
  if (picked.includes(j)) return picked.filter((k) => k !== j);
  // A subtask this one already covers no longer needs its own pick.
  return [...picked.filter((k) => !subtasks[j].covers.includes(k)), j].sort((a, b) => a - b);
}

// ---------- commands ----------
// Prefer the selected solution. A known subset or a simpler solution found
// along the way can be implemented without losing work on the rest.
export function thinkingPlan(cu: ContestUi, s: LiveSession, problem: number) {
  const v = problemView(s, problem);
  if (!v?.read || !isEditable(s, v)) return null;
  const picked = pickedSubtasks(cu, s, problem, v);
  const goal = perceivedAttempt(s, problem, picked);
  if (!goal) return null;
  const known = coverClosure(v, picked).filter(j => canCode(v.subtasks[j].idea));
  const ready = canCode(goal.idea);
  const candidate = ready ? goal : perceivedAttempt(s, problem, known);
  const canSwitch = !ready && candidate?.idea === 'ready';
  const target = canSwitch && cu.thinking?.simplify ? candidate : goal;
  return { v, goal, candidate, ready, canSwitch, target };
}

function attempt(s: LiveSession, problem: number): Action {
  const v = problemView(s, problem);
  if (v?.draft?.counterexample && v.status === 'idle') return { type: 'repair', problem };
  return { type: 'attempt', problem };
}

function verify(s: LiveSession, problem: number, scope: Effort): Action {
  return { type: 'test', problem, scope, submitIfClean: s.run.progress[problem]?.status === 'idle' };
}

/** Whether a command makes sense right now: for the buttons and the keyboard alike. */
export function canRun(cu: ContestUi, session: Session | null, c: ContestCommand): boolean {
  if (!session) return false;
  if (c.act === 'cancelPlan') return cu.thinking !== null;
  if (c.act === 'think' || c.act === 'write' || c.act === 'aim') {
    if (cu.thinking?.problem !== c.problem || !isLive(session)) return false;
    const plan = thinkingPlan(cu, session, c.problem);
    if (!plan) return false;
    if (c.act === 'aim') return plan.canSwitch;
    return canAct(session.run, c.act === 'think'
      ? { type: 'think', problem: c.problem, subtasks: plan.target.set, budget: c.budget }
      : { type: 'write', problem: c.problem, subtasks: plan.candidate?.set });
  }
  if (cu.thinking) return c.act === 'rest' && canAct(session.run, { type: 'rest' });
  if (c.act === 'cancelTest') return cu.testing !== null;
  if (c.act === 'verify') return cu.testing === c.problem && isLive(session) && canAct(session.run, verify(session, c.problem, c.scope));
  if (cu.testing !== null) return false;
  if (c.act === 'results') return isTimeOver(cu, session);
  if (c.act === 'nextDay') return !!session.dayOver;
  if (c.act === 'finish') return !!session.finished || !!session.awaitingRound;
  if (c.act === 'lesson') return !cu.over && !!(session.finished || session.awaitingRound)
    && lessonChoices(session).some(x => x.problem === c.problem && x.teach === c.teach);
  const s = shownSession(cu, session);
  if (!s) return false;
  switch (c.act) {
    case 'overview':
      return true;
    case 'open':
      return !!s.run.problems[c.problem];
    case 'end':
    case 'auto':
      return !s.run.over;
    case 'toggle': {
      const v = problemView(s, c.problem);
      return !!v && canPick(s, c.problem, v, c.subtask);
    }
    case 'plan':
      return !!thinkingPlan(cu, s, c.problem) && s.run.t < s.run.duration;
    case 'attempt': {
      const st = s.run.progress[c.problem];
      return !!(st?.draft || st?.status === 'wa') && canAct(s.run, attempt(s, c.problem));
    }
    case 'test':
      return stressChoices(s.run, c.problem).length > 0;
    case 'hack':
      return (!s.run.progress[c.problem]?.draft || s.run.progress[c.problem].status === 'wa')
        && canAct(s.run, { type: 'hack', problem: c.problem });
    default:
      return canAct(s.run, { type: c.act, problem: 'problem' in c ? c.problem : undefined });
  }
}

/** Run a command that canRun() allows: change the game (in place) and the contest UI. */
export function runContestCommand(cu: ContestUi, game: GameState, c: ContestCommand) {
  const session = game.pendingContest;
  if (!session) return;
  const s = shownSession(cu, session);
  // The day as it is now, in case this action ends it.
  const before = isLive(session) ? { ...session, days: [...session.days] } : null;
  const act = (action: Action) => {
    contestAction(game, action);
    if (before && session.days.length > before.days.length) cu.over = { session, view: before };
  };
  switch (c.act) {
    case 'results':
      cu.over = null;
      break;
    case 'nextDay':
      nextContestDay(game);
      break;
    case 'finish':
      finishPendingContest(game);
      break;
    case 'lesson':
      session.lesson = { problem: c.problem, teach: c.teach };
      break;
    case 'auto':
      autoPlayPendingContest(game);
      break;
    case 'end': // on purpose: straight to the results
      contestAction(game, { type: 'end' });
      break;
    case 'overview':
      cu.page = null;
      break;
    case 'open':
      if (!s) break;
      focusProblem(cu, s, c.problem);
      cu.page = dayKey(s);
      break;
    case 'toggle': {
      const v = s && problemView(s, c.problem);
      if (v?.subtasks) cu.picked.set(`${dayKey(s!)}|${c.problem}`, toggled(v.subtasks, pickedSubtasks(cu, s!, c.problem, v), c.subtask));
      break;
    }
    case 'plan':
      cu.thinking = { problem: c.problem };
      break;
    case 'rest':
      cu.thinking = null;
      act({ type: 'rest' });
      break;
    case 'cancelPlan':
      cu.thinking = null;
      break;
    case 'aim':
      cu.thinking = { problem: c.problem, simplify: c.simplify };
      break;
    case 'think': {
      if (!s) break;
      const { target, canSwitch, v } = thinkingPlan(cu, s, c.problem)!;
      const run = s.run;
      act({ type: 'think', problem: c.problem, subtasks: target.set, budget: c.budget });
      const last = run.events.at(-1);
      cu.thinking = cu.over ? null : {
        problem: c.problem, spent: last?.minutes, previousEstimate: v.difficultyEst ?? undefined,
        simplify: canSwitch && last?.simplifying && !canCode(last.idea),
      };
      break;
    }
    case 'write': {
      if (!s) break;
      const { candidate } = thinkingPlan(cu, s, c.problem)!;
      cu.thinking = null;
      if (candidate) act({ type: 'write', problem: c.problem, subtasks: candidate.set });
      break;
    }
    case 'attempt':
      if (s) act(attempt(s, c.problem));
      break;
    case 'test':
      cu.testing = c.problem;
      break;
    case 'cancelTest':
      cu.testing = null;
      break;
    case 'verify':
      cu.testing = null;
      if (s) act(verify(s, c.problem, c.scope));
      break;
    default:
      act({ type: c.act, problem: 'problem' in c ? c.problem : undefined });
  }
}

// ---------- keyboard ----------
// Plain keys inside a contest. Letters a–k are problem labels; the per-problem
// actions use w t o v (past k) or Shift, so they never clash with a label.
const ACTION_KEYS = new Set(['w', 't', 'o', 'v']);

/** What a key means on the live contest screen: a command, 'moved' when it only moved the focus here, or null. */
export function contestKey(cu: ContestUi, session: Session, key: string, shift = false): ContestCommand | 'moved' | null {
  const s = shownSession(cu, session);
  if (!s) return null;
  const i = focusedProblem(cu, s);
  const onPage = openProblem(cu, s) !== null;
  if (key === 'Escape') {
    if (i === null) return null;
    if (onPage) cu.page = null;
    else cu.focus = null;
    return 'moved';
  }
  if (key === 'Backspace') {
    if (!onPage) return null;
    cu.page = null;
    return 'moved';
  }
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const n = s.run.problems.length;
    const d = key === 'ArrowDown' ? 1 : -1;
    focusProblem(cu, s, i === null ? (d > 0 ? 0 : n - 1) : (i + d + n) % n);
    return 'moved';
  }
  const k = key.length === 1 ? key.toLowerCase() : key;
  if (shift && /^[a-z]$/.test(k)) {
    if (k === 'r') return { type: 'contest', act: 'read' };
    if (k === 'b') return { type: 'contest', act: 'rest' };
    return k === 'h' && i !== null ? { type: 'contest', act: 'hack', problem: i } : null;
  }
  if (/^[a-z]$/.test(k) && !ACTION_KEYS.has(k)) {
    const j = s.run.problems.findIndex((pr) => pr.label.toLowerCase() === k);
    if (j < 0) return null;
    focusProblem(cu, s, j);
    return 'moved';
  }
  if (i === null) return null;
  if (k === 'v' && onPage) return { type: 'contest', act: 'overview' };
  if (k === 'v' || k === 'Enter') return onPage ? null : { type: 'contest', act: 'open', problem: i };
  if (k === 't') return { type: 'contest', act: 'test', problem: i };
  if (/^[0-9]$/.test(k)) return { type: 'contest', act: 'toggle', problem: i, subtask: k === '0' ? 9 : Number(k) - 1 };
  if (k !== 'w' && k !== 'o') return null;
  const v = problemView(s, i);
  if (!v?.read) return k === 'w' ? { type: 'contest', act: 'read', problem: i } : null;
  const kind = perceivedAttempt(s, i, v.status === 'idle' ? pickedSubtasks(cu, s, i, v) : undefined)?.kind;
  if (kind === 'optimize') return { type: 'contest', act: 'optimize', problem: i };
  if (k === 'w' && v.status === 'idle' && !v.draft) return { type: 'contest', act: 'plan', problem: i };
  return k === 'w' || kind === 'debug' ? { type: 'contest', act: 'attempt', problem: i } : null;
}
