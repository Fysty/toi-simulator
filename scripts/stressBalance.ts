// node scripts/stressBalance.ts [first seed] [paired contests per format]
// Only the choice of when to test varies. Share the paper, NPCs, day events,
// estimates and start-of-day RNG. Later draws diverge as actions diverge.
import { newGame } from '../src/core/game.ts';
import { createRng } from '../src/core/rng.ts';
import { createCohort, cohortField, computePrelim } from '../src/core/selection.ts';
import { act, currentScore, finalizeContest, nextDay, playerAutoAction, problemView, startContest, stressChoices } from '../src/core/contestSession.ts';
import { CONTESTS } from '../src/data/contests.ts';
import { TOPIC_IDS } from '../src/data/topics.ts';
import type { Action, GameState, Session } from '../src/core/types.ts';

const strategies = ['direct', 'quick', 'thorough', 'waQuick', 'waThorough', 'reuse', 'lowDebug', 'selective', 'retry'] as const;
type Strategy = typeof strategies[number];
type Choice = ReturnType<typeof stressChoices>[number];
const counts = () => ({ tests: 0, minutes: 0, found: 0, candidate: 0, tool: 0, missedSubmit: 0 });
const totals = () => ({ score: 0, qualified: 0, delta: 0, changed: 0, fresh: counts(), reused: counts() });
type Totals = ReturnType<typeof totals>;

function choose(s: Session, i: number, strategy: Strategy): Choice | undefined {
  if (strategy === 'direct') return;
  const run = s.run!;
  const left = run.duration - run.t;
  const [quick, full] = stressChoices(run, i);
  if (!full) return;
  const debug = problemView(s, i)!.debug;
  if (!debug) {
    const plan = strategy === 'quick' ? quick : strategy === 'thorough' ? full : null;
    if (plan && plan.minutes <= left) return plan;
    return;
  }
  const fits = (p: Choice) => p.minutes + p.repairMinutes <= left;
  if (strategy === 'waQuick' && quick.minutes + debug.minutes <= left) return quick;
  if (strategy === 'waThorough' && full.minutes + debug.minutes <= left) return full;
  if (strategy === 'reuse' && full.reused && fits(full)) return full;
  if (strategy === 'lowDebug' && run.me.debug <= 20 && fits(full)) return full;
  if (strategy === 'selective') {
    // Use only the displayed chances and time costs.
    if (fits(full) && (debug.p < 0.6 || full.minutes + full.repairMinutes <= debug.minutes)) return full;
    if (fits(quick) && debug.p < 0.7 && quick.minutes + quick.repairMinutes < debug.minutes) return quick;
  }
}

function play(game: GameState, initial: Session, level: number, strategy: Strategy, row: Totals, baseline: number) {
  const s = structuredClone(initial);
  s.entity.debug = s.run!.me.debug = level;
  const rng = createRng(game.rng.state);
  function send(action: Action) {
    if (!act(s, action, rng)) throw new Error(JSON.stringify(action));
  }
  while (!s.finished) {
    if (s.dayOver) {
      rng.state = (game.rng.state ^ 0x9e3779b9) >>> 0;
      nextDay(s, rng);
    }
    const run = s.run!;
    const move = playerAutoAction(s)!;
    if (move.type !== 'attempt' || move.problem == null) {
      send(move);
      continue;
    }
    const problem = move.problem;
    const st = run.progress[problem];
    const wa = st.status === 'wa';
    if (!wa) {
      send({ ...move, type: 'write' });
      if (run.over || !st.draft) continue;
    }
    const submit = { type: 'attempt', problem } as const;
    const plan = choose(s, problem, strategy);
    if (!plan) {
      send(submit);
      // Control for the option to retry an ordinary debug with time left.
      while (strategy === 'retry' && wa && !run.over && st.status === 'wa'
        && problemView(s, problem)!.debug!.minutes <= run.duration - run.t) send(submit);
      continue;
    }
    const stats = plan.reused ? row.reused : row.fresh;
    const start = run.events.length;
    send({ type: 'test', scope: plan.scope, problem, submitIfClean: !wa });
    // Follow the main button until a discrepancy is resolved. An ordinary
    // failed debug still gets just the one attempt the contest AI allows.
    while (!run.over && st.draft?.evidence) send(wa ? submit : { type: 'repair', problem });
    if (!run.over && (wa ? st.status === 'wa' : st.status === 'idle' && st.draft)) send(submit);
    for (const e of run.events.slice(start)) {
      if (e.kind === 'test') {
        stats.tests++;
        stats.minutes += e.minutes!;
        if (e.mismatch) stats.found++;
      }
      if (e.kind === 'repair') {
        if (e.repaired === 'candidate') stats.candidate++;
        else stats.tool++;
      }
    }
    if (!wa && run.over && st.status === 'idle' && st.draft) stats.missedSubmit++;
  }
  const pass = Number(s.cohort ? computePrelim(game, s, game.player, CONTESTS.toi1)!.inside : !!finalizeContest(s).qualified);
  row.score += currentScore(s);
  row.qualified += pass;
  if (strategy !== 'direct') {
    row.delta += pass - baseline;
    row.changed += Math.abs(pass - baseline);
  }
  return pass;
}

const first = Number(process.argv[2] ?? 821000);
const n = Number(process.argv[3] ?? 1200);
if (!Number.isSafeInteger(first) || !Number.isSafeInteger(n) || n < 2) throw new Error('Expected integer seed and at least two contests');
const round = (x: number) => Number(x.toFixed(2));

for (const id of ['toiPrelim', 'toi1'] as const) {
  const def = CONTESTS[id];
  const skill = id === 'toi1' ? 65 : 56;
  const profiles = [skill, 15].map((debug) => ({ debug, rows: strategies.map(() => totals()) }));
  for (let seed = first; seed < first + n; seed++) {
    const game = newGame({ seed, backgroundId: 'ordinary' });
    const p = game.player;
    Object.assign(p, { impl: skill, speed: skill, debug: skill, stress: 20, energy: 100, motivation: 60 });
    for (const t of TOPIC_IDS) p.skills[t] = skill;
    if (id === 'toi1') createCohort(game, def, 1);
    const initial = startContest(def, p, game.rng, { pauseDays: true, ...cohortField(game, def, 1) });
    for (const { debug, rows } of profiles) {
      let baseline = 0;
      for (const [k, strategy] of strategies.entries()) {
        const passed = play(game, initial, debug, strategy, rows[k], baseline);
        if (!k) baseline = passed;
      }
    }
  }
  for (const { debug, rows } of profiles) {
    for (const [k, r] of rows.entries()) {
      const delta = r.delta / n;
      const margin = 1.96 * Math.sqrt(Math.max(0, r.changed / n - delta ** 2) / (n - 1));
      console.log(JSON.stringify({
        id, first, n, debug, strategy: strategies[k], score: round(r.score / n), qualifiedPct: round(100 * r.qualified / n),
        deltaPP: round(100 * delta), ci95: [round(100 * (delta - margin)), round(100 * (delta + margin))],
        testMin: round((r.fresh.minutes + r.reused.minutes) / n), fresh: r.fresh, reused: r.reused,
      }));
    }
  }
}
