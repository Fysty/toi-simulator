// A single contest day for one contestant: the clock, submissions, timed
// day events, the legal actions and what each one does.
import { nextFloat, chance } from '../rng.ts';
import { round2 } from '../util.ts';
import { IMPLEMENTATION } from './implementation.ts';
import { technique, workElsewhere } from './experience.ts';
import { bugChance } from './model.ts';
import {
  SUBMIT_GAP,
  FINAL_WINDOW,
  TLE_SHARE,
  TESTED_BUG_FACTOR,
  HACK_MINUTES,
  REST_MINUTES,
  REST_RELIEF,
  FAIL_TIME,
  TUNNEL_STRESS,
  INSIGHT_FAIL,
  INSIGHT_NEAR,
  INSIGHT_CAP,
  OBS,
  debugInfo,
  hardestOf,
  addStress,
  readMinutes,
  newProgress,
  isDone,
  freshEyes,
  refreshStuck,
} from './rules.ts';
import {
  advanceIdea, advanceSimplification, BLIND_SPOT_MINUTES, canCode, consecutiveMinutes,
  ideaStage, planStage, spendThinkingTime, thinkingStage, THINK_BUDGETS,
} from './ideas.ts';
import { coverClosure, validSet, isRetry, attemptInfo, solutionTargets, subCost, trueView } from './sets.ts';
import { compareDraft, selectedPlan, submissionReason, submittedDraft } from './stress.ts';
import type { TestStep, Verdict } from './stressTypes.ts';
import { initBelief, observe } from './beliefs.ts';
import type { Action, AttemptInfo, DayEvent, Entity, Problem, Rng, Run, RunEvent, RunEventKind, RunSummary } from '../types.ts';

/**
 * A single contest day for one contestant.
 * opts.track: keep topic beliefs (the player; NPC runs skip them).
 * opts.event: a contest-day event that happens mid-contest, { at, … } (see contestDayEvents.ts).
 */
export function newRun(
  entity: Entity,
  problems: Problem[],
  duration: number,
  t0 = 0,
  opts: { track?: boolean; event?: DayEvent | null } = {},
): Run {
  return {
    v: 2,
    me: { ...entity, skills: { ...entity.skills } },
    problems,
    duration,
    t: Math.min(t0, duration),
    lastSubmit: null,
    track: !!opts.track,
    dayEvent: opts.event ? { ...opts.event, fired: false } : null,
    progress: problems.map(newProgress),
    events: [],
    over: t0 >= duration,
  };
}

const remaining = (run: Run) => run.duration - run.t;

function log(run: Run, kind: RunEventKind, extra: Partial<RunEvent> = {}) {
  run.events.push({ t: Math.round(run.t * 10) / 10, kind, ...extra });
}

// A mid-contest day event whose minute has come: log it at that minute and
// apply it. Returns the minutes it costs.
function fireDue(run: Run, until: number) {
  const ev = run.dayEvent;
  // Only an event with a minute gets here (see beginDay).
  const at = ev?.at ?? 0;
  if (!ev || ev.fired || at > until) return 0;
  ev.fired = true;
  run.events.push({ t: Math.round(at * 10) / 10, kind: 'event', id: ev.id, zh: ev.zh, en: ev.en });
  addStress(run.me, Number(ev.stress) || 0);
  run.duration += Math.max(0, Number(ev.extraMinutes) || 0);
  return Math.max(0, Number(ev.minutesLost) || 0);
}

// Spend time; returns false (and ends the day) if the action can't finish in time.
function spend(run: Run, minutes: number, what: Partial<RunEvent>) {
  minutes += fireDue(run, run.t + minutes);
  if (run.t + minutes > run.duration) {
    run.t = run.duration;
    log(run, 'timeout', run.progress.every(isDone) ? { full: true } : what);
    run.over = true;
    return false;
  }
  run.t += minutes;
  return true;
}

// Let time pass, capped at the end of the day.
function passTime(run: Run, minutes: number) {
  minutes += fireDue(run, run.t + minutes);
  run.t = Math.min(run.duration, run.t + minutes);
}

// Submission gate: submissions need a gap between them, except in the final
// window, where the limit is lifted (so a wait never runs past the window's start).
function submit(run: Run, what: Partial<RunEvent>) {
  const free = run.duration - FINAL_WINDOW;
  if (run.lastSubmit !== null && run.t < free) {
    const wait = Math.min(run.lastSubmit + SUBMIT_GAP, free) - run.t;
    if (wait > 0) {
      passTime(run, wait);
      log(run, 'wait', { ...what, minutes: Math.max(1, Math.round(wait)) });
    }
  }
  run.lastSubmit = run.t;
}

// ---------- what can be done right now ----------
/** Which actions are legal (for buttons and validation). */
export function canAct(run: Run | null | undefined, action: Action | null | undefined): boolean {
  if (!run || run.over || !action) return false;
  const i = action.problem ?? null;
  const st = i === null ? undefined : run.progress[i];
  switch (action.type) {
    case 'think':
    case 'write': {
      if (!st?.read || st.hacked || st.draft || st.status !== 'idle' || remaining(run) <= 0) return false;
      const pr = run.problems[i!];
      const set = validSet(pr, st, action.subtasks);
      if (!set) return false;
      const stage = planStage(st, solutionTargets(pr, set));
      if (action.type === 'write') return canCode(stage);
      if (stage === 'simplified' || stage === 'unchanged') return false;
      return consecutiveMinutes(run, i!, stage === 'ready') < BLIND_SPOT_MINUTES
        && action.budget !== undefined && THINK_BUDGETS.includes(action.budget);
    }
    case 'attempt':
      if (!st || !st.read || isDone(st) || st.status === 'tle') return false;
      if (st.status === 'wa') return true;
      if (st.hacked) return false; // 唬爛 ends real work on the problem
      if (action.subtasks === undefined || action.subtasks === null) return true;
      return !!validSet(run.problems[i!], st, action.subtasks);
    case 'optimize':
      return !!st && st.status === 'tle' && !isDone(st);
    case 'test':
      if (action.submitIfClean && (!st?.draft || st.status !== 'idle' || st.draft.evidence)) return false;
      return !!selectedPlan(run, action);
    case 'repair':
      return !!st?.draft?.evidence && !st.hacked && !isDone(st);
    case 'hack':
      // Any read, unfinished problem: no need to be stuck first (user's notes: 「應該要能直接唬爛」).
      return !!st && st.read && !st.hacked && !isDone(st);
    case 'read':
      return i !== null ? !!st && !st.read : run.progress.some((p) => !p.read);
    case 'rest':
    case 'end':
      return true;
    default:
      return false;
  }
}

// ---------- the actions ----------
/**
 * Perform one action on a day run.
 * action: {type:'read', problem?} | {type:'think', problem, subtasks, budget} | {type:'write'|'attempt', problem, subtasks?} |
 *   {type:'test', problem, subtasks?, scope?, submitIfClean?} | {type:'repair'|'optimize'|'hack', problem} |
 *   {type:'rest'|'end'}
 * Returns false if the action was not legal.
 */
export function actRun(run: Run, action: Action | null, rng: Rng) {
  if (!action || !canAct(run, action)) return false;
  // canAct made sure the actions on a problem name one; only read, rest and end go without.
  const i = action.problem as number;
  const st = run.progress[i];
  const me = run.me;
  const start = run.t;
  switch (action.type) {
    case 'think':
      think(run, i, action, rng);
      break;
    case 'repair':
      repairDraft(run, i, false, rng);
      break;
    case 'write':
    case 'test':
    case 'attempt': {
      const plan = action.type === 'test' ? selectedPlan(run, action) : null;
      if (plan && (st.draft || st.status === 'wa')) {
        st.draft ??= submittedDraft(run, i);
        const clean = testDraft(run, i, plan, rng);
        if (clean && action.submitIfClean) submitDraft(run, i, rng);
        break;
      }
      if (st.status === 'wa') {
        if (st.draft?.evidence) repairDraft(run, i, true, rng);
        else fix(run, i, 'debug', rng);
        break;
      }
      if (st.draft) {
        submitDraft(run, i, rng);
        break;
      }
      const info = attemptInfo(run, i, plan?.set ?? action.subtasks)!;
      const what = { problem: i, subtask: info.hardest, subtasks: info.set };
      // Going straight back to a subtask you just failed, with no fresh eyes yet.
      if (!canCode(info.idea) && info.retry && info.set.some((j) => st.failed[j] && freshEyes(st, j, run.t) < 1)) addStress(me, TUNNEL_STRESS);
      if (!canCode(info.idea) && !chance(rng, info.p)) {
        // The idea doesn't come: the subtasks that were too hard fail, and
        // the thinking leaves insight for the next try.
        passTime(run, info.minutes * FAIL_TIME);
        const failed = failSet(run, i, info, rng);
        addStress(me, 2);
        observe(run, i, OBS.stuck, rng);
        log(run, 'stuck', { ...what, failed, ...(info.retry ? { retry: true } : {}) });
        break;
      }
      if (!spend(run, info.minutes, what)) break;
      observe(run, i, OBS.attempt, rng);
      workElsewhere(run, i);
      if (plan || action.type === 'write') {
        st.draft = { set: info.set, version: 1, verdict: rollVerdict(run, i, info, rng) };
        log(run, 'draft', what);
        if (plan) testDraft(run, i, plan, rng);
      } else {
        submit(run, what);
        finishSubmission(run, i, what, rollVerdict(run, i, info, rng), rng);
      }
      break;
    }
    case 'optimize':
      fix(run, i, 'optimize', rng);
      break;
    case 'hack': {
      const what = { problem: i };
      // A hack ends real work on the problem.
      st.hacked = true;
      delete st.thinking;
      delete st.draft;
      st.failed = st.solved.map((x) => !x);
      st.status = 'idle';
      st.pending = null;
      refreshStuck(st);
      if (!spend(run, Math.min(HACK_MINUTES, remaining(run)), what)) break;
      submit(run, what);
      observe(run, i, OBS.hack, rng);
      const left = 100 - st.score;
      const u = nextFloat(rng);
      const pts = u < 0.35 ? 0 : Math.max(1, Math.round(left * 0.3 * nextFloat(rng)));
      st.hack = pts;
      st.score += pts;
      log(run, 'hack', { ...what, points: pts });
      break;
    }
    case 'read': {
      const one = i !== undefined && i !== null;
      const which = one ? [i] : run.progress.map((p, k) => (p.read ? -1 : k)).filter((k) => k >= 0);
      if (!spend(run, readMinutes(run, one ? i : undefined), one ? { problem: i } : {})) break;
      for (const k of which) {
        run.progress[k].read = true;
        initBelief(run, k, rng);
      }
      log(run, 'read', one ? { problem: i } : { problems: which });
      break;
    }
    case 'rest': {
      if (!spend(run, REST_MINUTES, {})) break;
      addStress(me, -REST_RELIEF);
      log(run, 'rest');
      break;
    }
    case 'end':
      log(run, 'end');
      run.t = run.duration;
      break;
  }
  if (action.type !== 'think' && run.t > start) delete run.thinkingStreak;
  // A program completed exactly at the bell can still be sent at no time cost.
  const ready = (action.type === 'write' || action.type === 'repair') && st.draft && !st.draft.evidence && st.status === 'idle';
  if (run.t >= run.duration && !ready) run.over = true;
  return true;
}

// Check the clock in contest minutes so a day event, a change in nerves or
// a discovery has the same effect regardless of the chosen stopping time.
function think(run: Run, i: number, action: Action, rng: Rng) {
  const pr = run.problems[i];
  const st = run.progress[i];
  const targets = solutionTargets(pr, validSet(pr, st, action.subtasks)!);
  const thinking = st.thinking ??= { minutes: 0, ideas: pr.subtasks.map(() => null) };
  const what = { problem: i, subtasks: targets };
  const unknown = targets.find(j => !canCode(ideaStage(thinking.ideas[j])));
  const simplifying = unknown === undefined;
  // An independent solution keeps its own progress when the selection changes.
  const active = unknown ?? targets.find(j => ideaStage(thinking.ideas[j]) === 'ready')!;
  // A hard target can suggest one simpler solution along the way. Work on
  // that solution is shared with a direct attempt at the same subtask.
  const fallback = pr.subtasks[active].covers?.find(j => !st.solved[j]);
  const view = trueView(pr);
  const chanceOf = (j: number) => subCost(run, pr, st, view, j).p;
  const room = BLIND_SPOT_MINUTES - consecutiveMinutes(run, i, simplifying);
  const budget = action.budget === 'all' ? room : Math.min(room, action.budget!);
  let minutes = 0;
  let found: number | undefined;
  let inspiration: RunEvent['inspiration'];
  while (minutes < budget && remaining(run) > 0) {
    const step = Math.min(1, remaining(run), budget - minutes);
    if (!spend(run, step, what)) return;
    minutes += step;
    spendThinkingTime(run, i, simplifying, step);
    if (simplifying) {
      if (!advanceSimplification(thinking.ideas[active]!, run.me.impl ?? 0, chanceOf(active), step, rng)) continue;
      // Working out how to code a partial solution can suggest the full one.
      // Roll only at completion, regardless of how many times the player paused.
      const full = pr.subtasks.length - 1;
      if (pr.subtasks[full].covers?.includes(active) && !st.solved[full]
          && !canCode(ideaStage(thinking.ideas[full])) && chance(rng, 1 / 3)) {
        inspiration = advanceIdea(st, full, chanceOf(full), 3, rng) ? 'ready' : 'progress';
      }
      found = active;
      break;
    }
    // Only searching for solutions refines the estimates. A failed
    // simplification should leave the original coding estimate intact.
    thinking.minutes += step;
    if ([5, 15, 30, 60].includes(thinking.minutes)) observe(run, i, 0.7, rng);
    if (advanceIdea(st, active, chanceOf(active), step, rng)) {
      found = active;
    } else if (fallback !== undefined && thinking.ideas[active]!.minutes >= 5
        && !canCode(ideaStage(thinking.ideas[fallback]))
        && advanceIdea(st, fallback, chanceOf(fallback), step / 2, rng)) {
      found = fallback;
    }
    if (found !== undefined) {
      observe(run, i, 0.7, rng);
      break;
    }
  }
  if (minutes >= 5) workElsewhere(run, i);
  const used = !simplifying && technique(st, pr.subtasks[active], active);
  const j = found ?? active;
  const idea = thinking.ideas[j]!;
  log(run, 'think', {
    problem: i, subtasks: [j], minutes: Math.round(minutes * 10) / 10,
    ...(used && { technique: used }),
    idea: simplifying && found === undefined ? thinkingStage(idea.simplification!) : ideaStage(idea),
    ...(simplifying && { simplifying: true }), ...(inspiration && { inspiration }),
    ...(consecutiveMinutes(run, i, simplifying) >= BLIND_SPOT_MINUTES && { blindSpot: true }),
  });
}

// A failed idea: the hardest subtask of the set fails, each other one fails
// with its own chance of being too hard, and anything that covers a failed
// subtask fails with it (no N ≤ 5000 idea, no full solution either). Returns
// the subtasks that failed on this try (already-failed ones in S included).
// Insight: INSIGHT_FAIL on each subtask of S that failed, INSIGHT_NEAR on the
// other unsolved subtasks related to them by coverage (once per try), capped.
function failSet(run: Run, i: number, info: AttemptInfo, rng: Rng) {
  const pr = run.problems[i];
  const st = run.progress[i];
  const now = new Set<number>();
  const direct = new Set<number>();
  const mark = (j: number, tried: boolean) => {
    if (st.solved[j]) return;
    st.failed[j] = true;
    st.failedAt[j] = round2(run.t);
    now.add(j);
    if (tried) direct.add(j);
  };
  mark(info.hardest!, true);
  for (const j of info.set) if (j !== info.hardest && !chance(rng, info.costs?.[j]?.p ?? 1)) mark(j, true);
  pr.subtasks.forEach((sub, k) => {
    if (!now.has(k) && !st.solved[k] && (sub.covers ?? []).some((c) => now.has(c))) mark(k, false);
  });
  const related = (a: number, b: number) => (pr.subtasks[a].covers ?? []).includes(b) || (pr.subtasks[b].covers ?? []).includes(a);
  pr.subtasks.forEach((_, k) => {
    if (st.solved[k]) return;
    const gain = direct.has(k) ? INSIGHT_FAIL : [...direct].some((d) => related(d, k)) ? INSIGHT_NEAR : 0;
    if (gain) st.insight[k] = round2(Math.min(INSIGHT_CAP, (Number(st.insight[k]) || 0) + gain));
  });
  refreshStuck(st);
  return [...now].sort((a, b) => a - b);
}

// Debug a WA or optimize a TLE, then resubmit the pending set.
function fix(run: Run, i: number, kind: 'debug' | 'optimize', rng: Rng) {
  const st = run.progress[i];
  const info = attemptInfo(run, i)!;
  const P = info.set;
  const what = { problem: i, subtask: info.hardest, subtasks: P };
  if (kind === 'debug') st.debugTries++;
  else st.optTries++;
  if (!P.length) {
    st.status = 'idle';
    st.pending = null;
    return;
  }
  if (!spend(run, info.minutes, what)) return;
  observe(run, i, kind === 'debug' ? OBS.debug : OBS.optimize, rng);
  if (!chance(rng, info.p)) {
    addStress(run.me, kind === 'debug' ? 3 : 2);
    log(run, kind === 'debug' ? 'debugfail' : 'optfail', what);
    return;
  }
  submit(run, what);
  accept(run, i, P, rng);
}

// Trace a discrepancy against this version. Fixing a test tool leaves the
// candidate and any outstanding WA alone.
function repairDraft(run: Run, i: number, resubmit: boolean, rng: Rng) {
  const st = run.progress[i];
  const draft = st.draft!;
  const evidence = draft.evidence!;
  const what = { problem: i, subtasks: draft.set, version: draft.version };
  const info = debugInfo(run.me, st, run.problems[i]);
  if (resubmit) st.debugTries++;
  if (!spend(run, info.minutes, what)) return;
  if (!chance(rng, info.p)) {
    log(run, 'debugfail', what);
    return;
  }
  if (evidence.badChecker) {
    st.kit!.badChecker = false;
    draft.repaired = 'checker';
  } else if (evidence.faultyRef) {
    st.kit!.references![evidence.faultyRef]!.faulty = false;
    draft.repaired = 'reference';
  } else {
    draft.verdict = { kind: 'ac' };
    draft.version++;
    draft.repaired = 'candidate';
    st.status = 'idle';
    st.pending = null;
  }
  delete draft.report;
  delete draft.evidence;
  observe(run, i, OBS.debug, rng);
  log(run, 'repair', { ...what, version: draft.version, repaired: draft.repaired });
  if (resubmit && draft.repaired === 'candidate') submitDraft(run, i, rng);
}

// Direct and post-test submission send the exact same version.
function submitDraft(run: Run, i: number, rng: Rng) {
  const { set, verdict } = run.progress[i].draft!;
  const what = { problem: i, subtask: hardestOf(run.problems[i], set), subtasks: set };
  submit(run, what);
  finishSubmission(run, i, what, verdict, rng);
}

// Preparing tools and running cases are charged only after the idea succeeds.
function testDraft(run: Run, i: number, plan: TestStep, rng: Rng) {
  const st = run.progress[i];
  const draft = st.draft!;
  const what = { problem: i, subtasks: plan.set, version: draft.version };
  if (!spend(run, plan.minutes, what)) return;
  const result = compareDraft(st, plan, rng);
  observe(run, i, OBS.test, rng);
  log(run, 'test', { ...what, minutes: plan.minutes, scope: plan.scope, count: result.count, mismatch: result.mismatch });
  return !result.mismatch && !draft.evidence;
}

// Decide once, at implementation time. Direct submissions keep the old RNG order.
// Only saves from before versioned drafts can still carry the one-shot tested flag.
function rollVerdict(run: Run, i: number, info: AttemptInfo, rng: Rng): Verdict {
  const sub = run.problems[i].subtasks[info.hardest!];
  const risk = sub.complexity ? IMPLEMENTATION[sub.complexity].risk : 1;
  if (chance(rng, Math.min(0.75, bugChance(run.me) * risk))) {
    if (!sub.brute && chance(rng, TLE_SHARE)) return { kind: 'tle', mle: chance(rng, 0.3) };
    if (!run.progress[i].tested || chance(rng, TESTED_BUG_FACTOR)) {
      return { kind: 'wa', reason: submissionReason(run.problems[i], info.hardest!, rng) };
    }
  }
  return { kind: 'ac' };
}

function finishSubmission(
  run: Run, i: number, what: { problem: number; subtask?: number; subtasks: number[] }, verdict: Verdict, rng: Rng,
) {
  const st = run.progress[i];
  if (verdict.kind === 'ac') return accept(run, i, what.subtasks, rng);
  st.status = verdict.kind;
  st.pending = what.subtasks;
  if (verdict.kind === 'tle') {
    delete st.draft;
    addStress(run.me, 2);
    log(run, 'tle', { ...what, mle: verdict.mle });
  } else {
    st.tested = false;
    addStress(run.me, 3);
    log(run, 'wa', { ...what, reason: verdict.reason });
  }
}

function accept(run: Run, i: number, S: number[], rng: Rng) {
  const st = run.progress[i];
  const pr = run.problems[i];
  delete st.draft;
  // Older saves have no record of which solutions were actually written.
  st.implemented ??= st.solved.map(() => false);
  for (const j of solutionTargets(pr, S)) st.implemented[j] = true;
  const now = coverClosure(pr, S).filter((j) => !st.solved[j]);
  const retry = isRetry(st, S);
  let points = 0;
  for (const j of now) {
    st.solved[j] = true;
    st.failed[j] = false;
    points += pr.subtasks[j].points;
  }
  st.score += points;
  log(run, 'ac', { problem: i, subtask: hardestOf(pr, S), subtasks: S, solved: now, points, ...(retry ? { retry: true } : {}) });
  st.status = 'idle';
  st.pending = null;
  st.tested = false;
  st.debugTries = 0;
  st.optTries = 0;
  refreshStuck(st);
  observe(run, i, OBS.ac, rng);
  addStress(run.me, -1);
}

export const runSummary = (run: Run): RunSummary => ({
  score: run.progress.reduce((s, x) => s + x.score, 0),
  perProblem: run.progress.map((x) => x.score),
  events: run.events,
});
