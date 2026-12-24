// Seeded full-game drivers shared by the golden replay test (and handy for
// poking at a game from a script).
import { createHash } from 'node:crypto';
import {
  newGame,
  advanceWeek,
  contestAction,
  enterPendingContest,
  finishPendingContest,
  nextContestDay,
  seeEnding,
} from '../../src/core/game.js';
import { makeAutoPlanner } from '../../src/core/autoplay.js';
import { canAct, problemView, autoAction } from '../../src/core/contestSession.js';

export const hash = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);

export function headless(persona, backgroundId, seed) {
  const plan = makeAutoPlanner(persona);
  const s = newGame({ seed, backgroundId, name: 'G' });
  while (!s.ending) advanceWeek(s, plan(s));
  return s;
}

// A fixed, deliberately varied action script: single reads, a bulk read,
// default attempts, explicit subtask sets (incl. the full solution), retries,
// 對拍, 唬爛, rests, debugging and optimizing.
export function scriptedAction(s, k) {
  const run = s.run;
  const n = run.problems.length;
  if (k === 3) return { type: 'read' };
  for (let i = 0; i < n; i++) if (!problemView(s, i).read && k % 2 === 0) return { type: 'read', problem: i };
  if (k % 11 === 7) return { type: 'rest' };
  for (let d = 0; d < n; d++) {
    const i = (k + d) % n;
    const v = problemView(s, i);
    if (!v.read) continue;
    if (v.status === 'wa' && canAct(run, { type: 'attempt', problem: i })) return { type: 'attempt', problem: i };
    if (v.status === 'tle' && canAct(run, { type: 'optimize', problem: i })) return { type: 'optimize', problem: i };
    if (k % 13 === 5 && canAct(run, { type: 'hack', problem: i })) return { type: 'hack', problem: i };
    if (k % 5 === 1 && canAct(run, { type: 'test', problem: i })) return { type: 'test', problem: i };
    const open = v.subtasks.map((x, j) => (x.solved ? -1 : j)).filter((j) => j >= 0);
    if (!open.length) continue;
    const set = k % 3 === 0 ? [open.at(-1)] : k % 3 === 1 ? open.slice(0, 2) : undefined;
    const a = { type: 'attempt', problem: i, ...(set ? { subtasks: set } : {}) };
    if (canAct(run, a)) return a;
    if (canAct(run, { type: 'attempt', problem: i })) return { type: 'attempt', problem: i };
  }
  return { type: 'end' };
}

export function interactive(persona, backgroundId, seed, scripted = 14) {
  const plan = makeAutoPlanner(persona);
  const s = newGame({ seed, backgroundId, name: 'G' });
  let k = 0;
  let perDay = 0;
  let dayKey = null;
  for (let guard = 0; guard < 100000; guard++) {
    const pc = s.pendingContest;
    if (pc) {
      if (pc.entered === false) enterPendingContest(s);
      if (pc.finished || pc.awaitingRound) finishPendingContest(s);
      else if (pc.dayOver) nextContestDay(s);
      else {
        // The first few actions of each day follow the script, the rest the
        // greedy policy (so the player stays competitive and reaches the camps).
        const dk = `${pc.contestId}@${pc.week}:${pc.day}`;
        if (dk !== dayKey) [dayKey, perDay] = [dk, 0];
        contestAction(s, perDay++ < scripted ? scriptedAction(pc, k++) : autoAction(pc.run));
      }
      continue;
    }
    if (s.ending) {
      if (s.endingSeen === false) seeEnding(s);
      return s;
    }
    advanceWeek(s, plan(s), { interactiveContests: true });
  }
  throw new Error('interactive golden game did not end');
}

