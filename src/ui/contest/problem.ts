// What the contest screen shows about one problem, worked out from the session
// and the ticked subtasks. No text and no DOM: components only put it on the page.
import { BLIND_SPOT_MINUTES, canCode, type PerceivedAttempt, coverClosure, perceivedAttempt, problemView } from '../../core/contestSession.ts';
import type { IdeaStage, LiveSession, ProblemView, ReadProblem } from '../../core/types.ts';
import {
  canPick, canRethink, focusedProblem, isEditable, pickedSubtasks, toggled, type ContestCommand, type ContestUi,
} from './state.ts';

export type ProblemStatusId = 'unread' | 'blind' | 'thinking' | 'idea' | 'draft' | 'counterexample' | 'full' | 'hacked' | 'stuck' | 'wa' | 'tle' | 'partial' | 'untouched';

export interface SubtaskChip {
  idea?: IdeaStage;
  points: number;
  /** solved; pending: what a broken submission was for; picked: ticked; covered: passes along with those. */
  state: 'solved' | 'pending' | 'picked' | 'covered' | null;
  /** Got stuck on it. */
  failed: boolean;
  /** ...but it can be thought over again. */
  retry: boolean;
  /** Collected ideas, 0 to 3 dots. */
  dots: number;
  /** The other subtasks it passes. */
  includes: number[];
  /** Its own solution was written, not just one that covers it. */
  implemented: boolean;
  /** Solutions that make it easier: written already (ready), or worth writing first. */
  reuse: { from: number; ready: boolean }[];
  /** Writing this one alone; null when that is not the next step. */
  solo: PerceivedAttempt | null;
  canPick: boolean;
}

/** The main button of a problem. pick: nothing is ticked yet. */
export interface MainAction {
  kind: 'read' | 'pick' | 'submit' | 'repair' | 'think' | 'write' | 'rethink' | 'debug' | 'optimize';
  command: ContestCommand;
  /** What it would take and give. */
  info: PerceivedAttempt | null;
}

export interface ProblemModel {
  index: number;
  view: ProblemView;
  status: ProblemStatusId;
  /** The keyboard acts on this problem. */
  focused: boolean;
  /** Empty while unread. */
  chips: SubtaskChip[];
  /** Null when there is nothing left to do. */
  main: MainAction | null;
}

function statusOf(v: ProblemView): ProblemStatusId {
  if (!v.read) return 'unread';
  if (v.subtasks.length && v.subtasks.every((x) => x.solved)) return 'full';
  if (v.hacked) return 'hacked';
  if (v.draft?.counterexample) return 'counterexample';
  if (v.draft && v.status === 'idle') return 'draft';
  if (v.status !== 'idle') return v.status;
  if (v.consecutiveMinutes >= BLIND_SPOT_MINUTES || v.simplifyingMinutes >= BLIND_SPOT_MINUTES) return 'blind';
  if (v.subtasks.some(x => canCode(x.idea))) return 'idea';
  if (v.subtasks.some(x => x.idea)) return 'thinking';
  if (v.stuck) return 'stuck';
  return v.score > 0 ? 'partial' : 'untouched';
}

/** A source that was only passed along with a harder one leaves no solution to build on, and no way to write it any more. */
const reuseOf = (v: ReadProblem, j: number) =>
  v.subtasks[j].solved || v.hacked
    ? []
    : v.subtasks[j].sources
      .map((from) => ({ from, ready: v.subtasks[from].implemented }))
      .filter(({ from, ready }) => ready || !v.subtasks[from].solved);

/** Everything the ticked subtasks would pass. */
const passedBy = (v: ReadProblem, picked: number[]) => new Set(picked.length ? coverClosure(v, picked) : []);
const others = (covers: number[], j: number) => covers.filter((k) => k !== j);
const dots = (insight: number) => (insight > 0 ? Math.min(3, Math.ceil(insight * 3)) : 0);

function mainAction(s: LiveSession, i: number, v: ReadProblem, picked: number[], chips: SubtaskChip[]): MainAction | null {
  const attempt: ContestCommand = { type: 'contest', act: 'attempt', problem: i };
  if (v.draft && v.status === 'idle') {
    return { kind: v.draft.counterexample ? 'repair' : 'submit', command: attempt, info: null };
  }
  const info = perceivedAttempt(s, i, v.status === 'idle' ? picked : undefined);
  if (info?.kind === 'optimize') return { kind: 'optimize', command: { type: 'contest', act: 'optimize', problem: i }, info };
  if (info?.kind === 'debug') return { kind: 'debug', command: attempt, info };
  const plan: ContestCommand = { type: 'contest', act: 'plan', problem: i };
  if (info && picked.length) {
    const kind = canCode(info.idea) ? 'write' : info.idea || info.retry ? 'rethink' : 'think';
    return { kind, command: plan, info };
  }
  return chips.some((c) => c.canPick) ? { kind: 'pick', command: plan, info: null } : null;
}

/** Null only if there is no such problem. */
export function problemModel(cu: ContestUi, s: LiveSession, i: number): ProblemModel | null {
  const v = problemView(s, i);
  if (!v) return null;
  const base = { index: i, view: v, status: statusOf(v), focused: focusedProblem(cu, s) === i };
  if (!v.read) return { ...base, chips: [], main: { kind: 'read', command: { type: 'contest', act: 'read', problem: i }, info: null } };
  const picked = v.draft?.set ?? (isEditable(s, v) ? pickedSubtasks(cu, s, i, v) : []);
  const covered = passedBy(v, v.status === 'wa' && v.pending?.length ? v.pending : picked);
  const chips = v.subtasks.map((x, j): SubtaskChip => {
    const failed = x.failed && !x.solved;
    return {
      points: x.points,
      idea: x.idea,
      state: x.solved ? 'solved' : v.pending?.includes(j) ? 'pending' : picked.includes(j) ? 'picked' : covered.has(j) ? 'covered' : null,
      failed,
      retry: failed && canRethink(s, i, j),
      dots: dots(x.insight),
      includes: others(x.covers, j),
      implemented: x.implemented,
      reuse: reuseOf(v, j),
      solo: !x.solved && isEditable(s, v) ? perceivedAttempt(s, i, [j]) : null,
      canPick: canPick(s, i, v, j),
    };
  });
  return { ...base, chips, main: mainAction(s, i, v, picked, chips) };
}

/** What clicking subtask j would change. */
export interface PickPreview {
  subtask: number;
  /** Unsolved subtasks it includes, ones the click adds to what will pass, and ones it drops. */
  included: number[];
  adds: number[];
  drops: number[];
  /** The attempt after the click; null: nothing left to write. */
  info: PerceivedAttempt | null;
}
export function pickPreview(cu: ContestUi, s: LiveSession, i: number, j: number): PickPreview | null {
  const v = problemView(s, i);
  if (!v?.read || !canPick(s, i, v, j)) return null;
  const picked = pickedSubtasks(cu, s, i, v);
  const next = toggled(v.subtasks, picked, j);
  const [now, after] = [passedBy(v, picked), passedBy(v, next)];
  const open = v.subtasks.map((_, k) => k).filter((k) => !v.subtasks[k].solved);
  return {
    subtask: j,
    included: open.filter((k) => k !== j && v.subtasks[j].covers.includes(k)),
    adds: open.filter((k) => after.has(k) && !now.has(k)),
    drops: open.filter((k) => now.has(k) && !after.has(k)),
    info: next.length ? perceivedAttempt(s, i, next) : null,
  };
}
