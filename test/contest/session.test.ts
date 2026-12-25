import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.ts';
import { createPlayer } from '../../src/core/player.ts';
import { generateProblems, makeNpc, simulateRunLegacy, rankContest } from '../../src/core/contest.ts';
import {
  startContest,
  act,
  autoFinish,
  autoAction,
  finalizeContest,
  simulateRun,
  canAct,
  estimatedDifficulty,
  cutoffGap,
  newRun,
  actRun,
} from '../../src/core/contestSession.ts';
import { newGame, advanceWeek, contestAction, autoPlayPendingContest, finishPendingContest } from '../../src/core/game.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { formatEvent } from '../../src/core/history.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { HOOKS } from '../../src/data/hooks.ts';
import type { Action, ContestDef, ContestId, FinalizedResult, GameState, Message, Session, TopicId, Text } from '../../src/core/types.ts';

const strongPlayer = (seed = 1) => {
  const p = createPlayer({ rng: createRng(seed) });
  for (const k of Object.keys(p.skills) as TopicId[]) p.skills[k] = 50;
  p.speed = 50;
  p.debug = 50;
  return p;
};

// A scripted "human": read everything, stress-test before each attempt, fix
// what breaks, hack stuck problems, rest when nervous.
function scriptedAction(s: Session): Action {
  const run = s.run;
  if (canAct(run, { type: 'read' })) return { type: 'read' };
  if (run!.me.stress > 70) return { type: 'rest' };
  for (let i = 0; i < run!.problems.length; i++) {
    if (canAct(run, { type: 'optimize', problem: i })) return { type: 'optimize', problem: i };
    if (canAct(run, { type: 'hack', problem: i })) return { type: 'hack', problem: i };
  }
  return autoAction(run!) ?? { type: 'end' };
}

test('a session is deterministic per seed for the same actions', () => {
  const play = () => {
    const rng = createRng(99);
    const s = startContest(CONTESTS.toi1, strongPlayer(), rng);
    while (!s.finished) act(s, scriptedAction(s), rng);
    return finalizeContest(s);
  };
  assert.deepEqual(play(), play());
});

test('a session survives a JSON round-trip mid-contest', () => {
  const play = (roundTrip: boolean) => {
    let rng = createRng(4242);
    let s = startContest(CONTESTS.nhspc, strongPlayer(), rng);
    let n = 0;
    while (!s.finished) {
      act(s, scriptedAction(s), rng);
      if (roundTrip && ++n % 3 === 0) ({ s, rng } = JSON.parse(JSON.stringify({ s, rng })));
    }
    return finalizeContest(s);
  };
  assert.deepEqual(play(false), play(true));
});

test('the session result has the runContest shape plus a review', () => {
  const rng = createRng(5);
  const r = finalizeContest(autoFinish(startContest(CONTESTS.toi1, strongPlayer(), rng), rng));
  for (const k of ['score', 'maxScore', 'rank', 'fieldSize', 'topScore', 'median', 'cutoff', 'award', 'qualified', 'days', 'review'] as const) {
    assert.ok(k in r, k);
  }
  assert.equal(r.days.length, 2);
  assert.equal(r.fieldSize, CONTESTS.toi1.field.size + 1);
  for (const d of r.days) {
    assert.equal(d.run.perProblem.length, d.problems.length);
    assert.equal(d.run.score, d.run.perProblem.reduce((a, b) => a + b, 0));
  }
  assert.equal(r.score, r.days.reduce((a, d) => a + d.run.score, 0));
  if (r.score < r.maxScore) assert.ok(r.review && r.review.topic && r.review.zh.includes('輸在'));
});

// Failed ideas no longer lock a whole problem and one solution can cover several
// subtasks, so the session AI is somewhat stronger than the old one; field
// means in contests.ts are tuned for that.
test('the auto policy is in the same range as the old simulateRun', () => {
  for (const id of ['regional', 'nhspc', 'toi1', 'ioi'] as const) {
    const def = CONTESTS[id];
    const rng = createRng(11);
    let legacy = 0;
    let session = 0;
    for (let i = 0; i < 300; i++) {
      const problems = generateProblems(def, rng);
      const npc = makeNpc(rng, def.field);
      legacy += simulateRunLegacy(npc, problems, def.duration, rng).score;
      session += simulateRun(npc, problems, def.duration, rng).score;
    }
    const ratio = session / legacy;
    assert.ok(ratio > 0.85 && ratio < 1.6, `${id}: session=${session} legacy=${legacy}`);
  }
});

test('the cutoff gap is computed correctly', () => {
  const def = { id: 'x', problemsPerDay: 1, awards: [], qualifies: { id: 'y', topK: 2 } } as unknown as ContestDef;
  const r = rankContest(def, 50, [100, 58, 40]);
  assert.equal(r.cutoff, 58);
  assert.equal(r.qualified, null);
  assert.equal(cutoffGap(r), 8);
  const tie = rankContest(def, 58, [100, 58, 40]);
  assert.equal(tie.qualified, 'y');
  assert.equal(cutoffGap(tie), 0);
  assert.equal(cutoffGap(rankContest({ ...def, qualifies: undefined }, 10, [20])), null);
});

test('reading all costs time but only thinking reveals a difficulty estimate', () => {
  const rng = createRng(8);
  const s = startContest(CONTESTS.nhspc, strongPlayer(), rng);
  s.run!.me.stress = 20;
  assert.ok(s.run!.problems.every((_, i) => estimatedDifficulty(s, i) === null));
  const t = s.run!.t;
  act(s, { type: 'read' }, rng);
  assert.ok(s.run!.t > t);
  assert.ok(s.run!.problems.every((_, i) => estimatedDifficulty(s, i) === null));
  act(s, { type: 'think', problem: 0, subtasks: [0], budget: 5 }, rng);
  assert.equal(typeof estimatedDifficulty(s, 0), 'number');
  assert.equal(estimatedDifficulty(s, 1), null);
  assert.equal(canAct(s.run, { type: 'read' }), false);
});

test('repairing counterexamples reduces WA on matched drafts and leaves TLE to optimization', () => {
  const def = CONTESTS.toi1;
  const p = createPlayer({ rng: createRng(1) });
  for (const k of Object.keys(p.skills) as TopicId[]) p.skills[k] = 120;
  p.debug = 0;
  p.stress = 60;
  const rng = createRng(3);
  const wa = { plain: 0, tested: 0 };
  let tle = 0;
  let fixed = 0;
  for (let i = 0; i < 300; i++) {
    const start = newRun({ ...p, form: 0 }, generateProblems(def, rng), 1000);
    actRun(start, { type: 'read' }, rng);
    const subtasks = [start.problems[0].subtasks.length - 1];
    let plainStatus;
    for (const mode of ['plain', 'tested'] as const) {
      const run = structuredClone(start);
      const trial = createRng(i + 1);
      const st = run.progress[0];
      const idle = () => st.status === 'idle'; // a call, because actRun changes st
      if (mode === 'tested') {
        actRun(run, { type: 'test', problem: 0, subtasks }, trial);
        if (canAct(run, { type: 'repair', problem: 0 })) actRun(run, { type: 'repair', problem: 0 }, trial);
        if (st.draft) actRun(run, { type: 'attempt', problem: 0 }, trial);
        assert.equal(st.status === 'tle', plainStatus === 'tle');
      } else {
        actRun(run, { type: 'attempt', problem: 0, subtasks }, trial);
        plainStatus = st.status;
      }
      if (st.status === 'wa') wa[mode]++;
      if (st.status === 'tle') {
        tle++;
        assert.equal(canAct(run, { type: 'attempt', problem: 0 }), false);
        for (let k = 0; k < 5 && st.status === 'tle'; k++) actRun(run, { type: 'optimize', problem: 0 }, trial);
        if (idle() && st.solved.every(Boolean)) fixed++;
      }
    }
  }
  assert.ok(wa.tested > 0 && wa.tested < wa.plain, JSON.stringify(wa));
  assert.ok(tle > 0 && fixed > tle * 0.8, `tle=${tle} fixed=${fixed}`);
});

test('submissions need a gap, except in the last minutes', () => {
  // A finished fix is handed in right after another submission made at `last`.
  const resubmit = (t: number, last: number) => {
    const rng = createRng(2);
    const run = newRun({ ...strongPlayer(), form: 0 }, generateProblems(CONTESTS.regional, rng), 100);
    run.t = t;
    run.progress[0].read = true;
    run.progress[0].failed[0] = true; // stuck once, so a hack is allowed
    run.lastSubmit = last;
    actRun(run, { type: 'hack', problem: 0 }, rng); // 15 minutes, or whatever is left
    assert.ok(!run.events.some((e) => e.kind === 'blocked'));
    assert.ok(run.events.some((e) => e.kind === 'hack'), 'it was submitted');
    return { wait: run.events.find((e) => e.kind === 'wait')?.minutes ?? 0, at: run.lastSubmit };
  };
  assert.deepEqual(resubmit(40, 54), { wait: 2, at: 57 }); // done at 55, one minute after the last one
  assert.deepEqual(resubmit(69, 83.5), { wait: 1, at: 85 }); // the limit is lifted at 85
  assert.deepEqual(resubmit(75, 89), { wait: 0, at: 90 });
  assert.deepEqual(resubmit(90, 99), { wait: 0, at: 100 }); // even in the very last minute
});

test('running out of time on a break is not unfinished work', () => {
  const rng = createRng(2);
  const last = (solved: boolean, action: Action) => {
    const run = newRun({ ...strongPlayer(), form: 0 }, generateProblems(CONTESTS.regional, rng), 100);
    run.t = 99;
    for (const st of run.progress) {
      st.read = true;
      st.solved = st.solved.map(() => solved);
    }
    actRun(run, action, rng);
    assert.ok(run.over);
    return formatEvent(run.events.at(-1)!, run.problems, (zh) => zh, (o) => (o as Text).zh).text;
  };
  assert.equal(last(true, { type: 'rest' }), '01:40 🎉 時間到，全部寫完了！');
  assert.equal(last(false, { type: 'rest' }), '01:40 ⌛ 時間到了');
  assert.match(last(false, { type: 'test', problem: 0, subtasks: [0] }), /⌛ A 子任務 1 時間到了，沒寫完/);
});

test('hacking a stuck problem gives a few partial points at most', () => {
  const rng = createRng(6);
  let total = 0;
  for (let i = 0; i < 100; i++) {
    const run = newRun({ ...strongPlayer(), form: 0 }, generateProblems(CONTESTS.nhspc, rng), 300);
    run.progress[3].read = true;
    run.progress[3].failed = run.progress[3].failed.map(() => true);
    run.progress[3].stuck = true;
    assert.ok(actRun(run, { type: 'hack', problem: 3 }, rng));
    assert.ok(run.progress[3].score <= 30);
    total += run.progress[3].score;
    assert.equal(canAct(run, { type: 'hack', problem: 3 }), false);
  }
  assert.ok(total > 0);
});

test('interactive contests wait for the player and apply results + hooks', () => {
  const calls: [ContestId, number][] = [];
  const hook = (state: GameState, r: FinalizedResult, def: ContestDef) => calls.push([def.id, r.score]);
  HOOKS.afterContest.push(hook);
  try {
    const play = (interactive: boolean) => {
      const s = newGame({ seed: 77, backgroundId: 'ordinary' });
      let contests = 0;
      while (!s.ending) {
        advanceWeek(s, autoPlan(s), { interactiveContests: interactive });
        if (s.pendingContest) {
          contests++;
          assert.throws(() => advanceWeek(s, autoPlan(s), { interactiveContests: true }));
          const week = s.pendingContest.week;
          contestAction(s, { type: 'read' });
          const copy = JSON.parse(JSON.stringify(s));
          autoPlayPendingContest(copy);
          const r = finishPendingContest(copy);
          assert.equal(r.week, week);
          assert.ok(copy.log.find((w: { week: number }) => w.week === week).messages.some((m: Message) => m.tone === 'contest' && m.zh.includes('分')));
          Object.assign(s, copy);
          assert.equal(s.pendingContest, null);
        }
      }
      return { s, contests };
    };
    const before = calls.length;
    const { s, contests } = play(true);
    assert.ok(contests > 0);
    // Every contest result ran the hooks; 決選 entries (toiFinal) are not contests.
    assert.equal(calls.length - before, s.results.filter((r) => r.contestId !== 'toiFinal').length);
    assert.ok(s.ending);
  } finally {
    HOOKS.afterContest.splice(HOOKS.afterContest.indexOf(hook), 1);
  }
});
