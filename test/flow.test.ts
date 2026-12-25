// Screen flow: nothing the game triggers changes the screen on its own. A
// contest waits behind 進入比賽, a multi-day contest pauses at each day break
// (下一天), and the end of the game waits behind 看結局. Uses an inline contest
// def injected into CONTESTS / SCHEDULE per test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.ts';
import { createPlayer } from '../src/core/player.ts';
import { startContest, autoFinish, autoAction, playerAutoAction, act, nextDay, finalizeContest, runContest } from '../src/core/contestSession.ts';
import {
  newGame,
  advanceWeek,
  contestAction,
  autoPlayPendingContest,
  finishPendingContest,
  enterPendingContest,
  isContestEntered,
  migrateSave,
  nextContestDay,
  endingShown,
  seeEnding,
} from '../src/core/game.ts';
import { autoPlan } from '../src/core/autoplay.ts';
import { CONTESTS } from '../src/data/contests.ts';
import { SCHEDULE } from '../src/data/schedule.ts';

const ID = 'zzMultiDay';
const WEEK = 5;
const def = (extra = {}) => ({
  id: ID,
  zh: '測試多日賽',
  en: 'Test Multi-day',
  entry: 'open',
  days: 3,
  problemsPerDay: 3,
  duration: 240,
  difficulty: [10, 40],
  subtasks: [2, 4],
  field: { size: 20, mean: 15, sd: 8 },
  awards: [],
  ...extra,
});

function withContest(d, fn) {
  const entry = { week: WEEK, type: 'contest', id: ID };
  CONTESTS[ID] = d;
  SCHEDULE.push(entry);
  try {
    return fn();
  } finally {
    delete CONTESTS[ID];
    SCHEDULE.splice(SCHEDULE.indexOf(entry), 1);
  }
}

const opts = { interactiveContests: true };
// Play interactive weeks until our contest is pending (other contests are auto-played).
function toOurContest(s) {
  while (s.pendingContest?.contestId !== ID) {
    if (s.pendingContest) {
      autoPlayPendingContest(s);
      finishPendingContest(s);
      continue;
    }
    advanceWeek(s, autoPlan(s), opts);
  }
  return s;
}

test('a week that triggers a contest leaves it un-entered until enterPendingContest', () => {
  withContest(def(), () => {
    let s = toOurContest(newGame({ seed: 51, backgroundId: 'ordinary' }));
    assert.equal(s.pendingContest.entered, false);
    assert.equal(isContestEntered(s.pendingContest), false);
    // The week's log (with the 開始了 line) is already there to be read.
    assert.ok(s.log.at(-1).messages.some((m) => m.tone === 'contest' && m.zh.includes('開始了')));
    s = JSON.parse(JSON.stringify(s)); // reload
    assert.equal(isContestEntered(s.pendingContest), false);
    assert.throws(() => advanceWeek(s, autoPlan(s), opts), /pending contest/);
    enterPendingContest(s);
    assert.equal(isContestEntered(s.pendingContest), true);
    s = JSON.parse(JSON.stringify(s));
    assert.equal(isContestEntered(s.pendingContest), true);
  });
});

test('old saves without the entered flag: entered on load once anything happened', () => {
  withContest(def(), () => {
    const s = toOurContest(newGame({ seed: 52, backgroundId: 'ordinary' }));
    const old = (x) => {
      const o = JSON.parse(JSON.stringify(x));
      delete o.pendingContest.entered;
      o.version = 1;
      return JSON.stringify(o);
    };
    assert.equal(isContestEntered(migrateSave(old(s)).pendingContest), false);
    act(s.pendingContest, { type: 'read' }, s.rng);
    assert.equal(isContestEntered(migrateSave(old(s)).pendingContest), true);
  });
});

test('an interactive multi-day contest pauses after each day; nextDay resumes', () => {
  withContest(def(), () => {
    let s = toOurContest(newGame({ seed: 53, backgroundId: 'ordinary' }));
    enterPendingContest(s);
    const pc = () => s.pendingContest;
    for (let day = 0; day < 2; day++) {
      let guard = 0;
      while (!pc().dayOver) {
        assert.ok(guard++ < 500);
        contestAction(s, playerAutoAction(pc()));
      }
      assert.equal(pc().day, day);
      assert.equal(pc().days.length, day + 1);
      assert.equal(pc().run, null);
      assert.equal(pc().finished, false);
      assert.equal(contestAction(s, { type: 'rest' }), false, 'act refused at a day break');
      assert.throws(() => finishPendingContest(s), /not finished/);
      s = JSON.parse(JSON.stringify(s)); // reload on the day-end screen
      assert.equal(pc().dayOver, true);
      nextContestDay(s);
      assert.equal(pc().dayOver, false);
      assert.equal(pc().day, day + 1);
      assert.ok(pc().run);
      assert.throws(() => nextContestDay(s), /day break/);
    }
    autoPlayPendingContest(s);
    assert.equal(pc().finished, true);
    assert.ok(!pc().dayOver);
    const r = finishPendingContest(s);
    assert.equal(r.days.length, 3);
    assert.equal(s.pendingContest, null);
  });
});

test('autoFinish plays through day breaks without stopping', () => {
  withContest(def(), () => {
    const s = toOurContest(newGame({ seed: 54, backgroundId: 'ordinary' }));
    contestAction(s, { type: 'read' });
    autoPlayPendingContest(s);
    assert.equal(s.pendingContest.finished, true);
    assert.equal(s.pendingContest.days.length, 3);
  });
});

test('pausing at day breaks draws no randomness: same scores and rng as headless', () => {
  const d = def();
  const p = createPlayer({ rng: createRng(3) });
  for (const seed of [1, 2, 3, 4]) {
    const r1 = createRng(seed);
    const a = autoFinish(startContest(d, p, r1), r1);
    const r2 = createRng(seed);
    const b = startContest(d, p, r2, { pauseDays: true });
    let pauses = 0;
    while (!b.finished) {
      if (b.dayOver) {
        pauses++;
        nextDay(b, r2);
      } else act(b, playerAutoAction(b), r2);
    }
    assert.equal(pauses, 2);
    assert.deepEqual(r1, r2);
    assert.deepEqual(finalizeContest(a, d).score, finalizeContest(b, d).score);
    assert.deepEqual(a.days, b.days);
    assert.ok(!('dayOver' in a), 'headless never pauses');
    const r3 = createRng(seed);
    assert.deepEqual(runContest(d, p, r3), finalizeContest(a, d));
  }
});

test('the last week waits for 看結局; old saves show the ending', () => {
  const s = newGame({ seed: 55, backgroundId: 'ordinary' });
  while (!s.ending) {
    advanceWeek(s, autoPlan(s), opts);
    if (s.pendingContest) {
      autoPlayPendingContest(s);
      finishPendingContest(s);
    }
  }
  assert.equal(s.endingSeen, false);
  assert.equal(endingShown(s), false);
  const copy = JSON.parse(JSON.stringify(s));
  assert.equal(endingShown(copy), false);
  seeEnding(copy);
  assert.equal(endingShown(copy), true);
  delete s.endingSeen; // a save from before the flag
  assert.equal(endingShown(migrateSave(JSON.stringify({ ...s, version: 1 }))), true);
});
