// Parents (hidden type), 好感 and 公假 (user's notes 「爸媽不要一直不高興」, 「請公假」).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advanceWeek, migrateSave, slotsFor, leaveBlock, leaveChance, requestLeave, LEAVE_MIN_FAVOUR, SAVE_VERSION } from '../../src/core/game.ts';
import { makeAutoPlanner } from '../../src/core/autoplay.ts';
import { weekInfo, TOTAL_WEEKS } from '../../src/core/calendar.ts';
import { createRng } from '../../src/core/rng.ts';
import { PARENT_ODDS, WARMING_RESULTS, favourAfterContest, favourAfterExam, initialFavour, parentNag, parentReaction, parentUpset, parentsFromSeed, rollParents } from '../../src/core/parents.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { FIXTURES, loadFixture } from '../support/fixtures.ts';
import { play } from '../support/games.ts';
import type { GameState, ParentType, Player, PlayerAward } from '../../src/core/types.ts';

const TYPES = PARENT_ODDS.map(([t]) => t);
// Words that would name the hidden type.
const NAMING = /strict|hands[- ]?off|warming|嚴格|開明|放任|不管|放寬|家長類型|parent type/i;

// A casual player whose grades are kept low, so exams go badly and the parents event fires.
function playLow(parents: ParentType, seed: number, weeks = TOTAL_WEEKS, setup = (s: GameState): GameState => s) {
  const s = setup(newGame({ seed, backgroundId: 'ordinary' }));
  s.player.parents = parents;
  const plan = makeAutoPlanner('casual');
  while (!s.ending && s.week < weeks) {
    s.player.grades = 35;
    advanceWeek(s, plan(s));
  }
  return s;
}
const examLines = (s: GameState) => s.log.flatMap((e) => e.messages.filter((m) => m.art === 'exam'));

test('the parents are rolled from the seed, with roughly the documented odds', () => {
  assert.equal(newGame({ seed: 7 }).player.parents, newGame({ seed: 7 }).player.parents);
  const n = Object.fromEntries(TYPES.map((t) => [t, 0]));
  for (let seed = 0; seed < 2000; seed++) n[newGame({ seed }).player.parents]++;
  const total = PARENT_ODDS.reduce((a, [, w]) => a + w, 0);
  for (const [t, w] of PARENT_ODDS) assert.ok(Math.abs(n[t] / 2000 - w / total) < 0.04, `${t}: ${n[t]}`);
  // rollParents draws one number; parentsFromSeed draws none and covers every type.
  const rng = createRng(3);
  rollParents(rng);
  assert.notEqual(rng.state, 3);
  const fromSeed = new Set(Array.from({ length: 200 }, (_, i) => parentsFromSeed(i)));
  assert.deepEqual([...fromSeed].sort(), [...TYPES].sort());
  // 好感 starts in range.
  const p = newGame({ seed: 1 }).player;
  for (const v of Object.values(p.favour)) assert.ok(v >= 0 && v <= 100);
});

test('好感 starts and grows the same for every parent type (the type stays hidden)', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    for (const backgroundId of ['ordinary', 'gifted_math', 'cram_kid'] as const) {
      const p = newGame({ seed, backgroundId }).player;
      assert.deepEqual(initialFavour(p), p.favour);
      for (const t of TYPES) {
        const withType: Player = { ...p, parents: t };
        assert.deepEqual(initialFavour(withType), p.favour, `${t}, seed ${seed}, ${backgroundId}`);
      }
    }
  }
  // Gains: the same for every type, from the same start.
  const start = newGame({ seed: 1 }).player;
  const after = (t: ParentType, f: (p: Player) => void) => {
    const p = structuredClone({ ...start, parents: t, favour: { teacher: 50, parents: 50 } });
    f(p);
    return p.favour;
  };
  for (const f of [(p: Player) => favourAfterExam(p, 90), (p: Player) => favourAfterExam(p, 70), (p: Player) => favourAfterContest(p, true, true), (p: Player) => favourAfterContest(p, false, true)]) {
    const want = after('strict', f);
    assert.ok(want.parents > 50 && want.teacher > 50);
    for (const t of TYPES) assert.deepEqual(after(t, f), want, t);
  }
  // Only a bad exam tells them apart: hands-off parents don't hold it against you.
  assert.ok(after('handsOff', (p) => favourAfterExam(p, 30)).parents > after('strict', (p) => favourAfterExam(p, 30)).parents);
});

test('the parent type is never named in the messages', () => {
  for (const t of TYPES) {
    for (const seed of [1, 2, 3]) {
      const s = playLow(t, seed);
      for (const e of s.log) for (const m of e.messages) assert.ok(!NAMING.test(m.zh) && !NAMING.test(m.en), `${t}: ${m.zh} / ${m.en}`);
    }
  }
  // Every line the parents can say, in every state.
  const p = newGame({ seed: 1 }).player;
  for (const t of TYPES) {
    for (const quals of [[], ['nhspc@0', 'toi1@0', 'toi2@0'], ['ioi@1']]) {
      const q = { ...p, parents: t, qualifications: quals };
      for (let k = 0; k < 20; k++) {
        const rng = createRng(k);
        for (const r of [parentReaction(q, rng, 12), parentNag(q, rng)]) assert.ok(!NAMING.test(r.line.zh) && !NAMING.test(r.line.en), r.line.zh);
      }
    }
  }
});

test('hands-off parents are never upset: no stress, no bad line', () => {
  const p: Player = { ...newGame({ seed: 1 }).player, parents: 'handsOff' };
  assert.equal(parentUpset(p), 0);
  for (let k = 0; k < 20; k++) {
    for (const r of [parentReaction(p, createRng(k), 12), parentNag(p, createRng(k))]) assert.ok(r.stress === 0 && !r.bad);
  }
  for (const seed of [1, 2, 3, 4]) {
    const s = playLow('handsOff', seed);
    const exams = examLines(s);
    assert.ok(exams.length > 3);
    for (const m of exams) assert.notEqual(m.tone, 'bad', m.zh);
    for (const e of s.log) for (const m of e.messages) assert.ok(!m.zh.startsWith('爸媽') || m.tone !== 'bad', m.zh);
  }
});

test('strict parents are upset by a bad exam, like before', () => {
  const s = playLow('strict', 1);
  const exams = examLines(s);
  assert.ok(exams.length > 3 && exams.every((m) => m.tone === 'bad'));
});

test('warming parents mind less with each result, and not at all on the national team', () => {
  const p: Player = { ...newGame({ seed: 1 }).player, parents: 'warming' };
  const up = (quals: string[], awards: PlayerAward[] = []) => parentUpset({ ...p, qualifications: quals, awards });
  assert.equal(up([]), 1);
  assert.ok(up(['nhspc@0']) < 1 && up(['nhspc@0']) > up(['nhspc@0', 'toi1@0']));
  const many = Array.from({ length: WARMING_RESULTS }, (_, i) => `nhspc@${i}`);
  assert.equal(up(many), 0);
  assert.equal(up(['ioi@1']), 0);
  // At first a bad exam is a bad line; on the national team never.
  const fresh = playLow('warming', 2, 60);
  assert.ok(examLines(fresh).every((m) => m.tone === 'bad'));
  const team = playLow('warming', 2, TOTAL_WEEKS, (s) => (s.player.qualifications.push('ioi@0'), s));
  const exams = examLines(team);
  assert.ok(exams.length > 3);
  for (const m of exams) assert.notEqual(m.tone, 'bad', m.zh);
  // Strict parents stay upset with the same results.
  assert.equal(parentUpset({ ...p, parents: 'strict', qualifications: ['ioi@1', ...many] }), 1);
});

// A fresh game at a given week (no contest played), with 好感 set.
function at(week: number, favour = { teacher: 80, parents: 80 }) {
  const s = newGame({ seed: 9 });
  s.week = week;
  s.player.favour = { ...favour };
  return s;
}

test('公假: who may ask, and when', () => {
  const vacation = [...Array(52).keys()].find((w) => weekInfo(w).vacation);
  const school = [...Array(52).keys()].find((w) => !weekInfo(w).vacation);
  assert.equal(leaveChance(at(vacation!)), null);
  assert.ok(leaveChance(at(school!))! > 0);
  assert.equal(leaveChance(at(school!, { teacher: LEAVE_MIN_FAVOUR - 1, parents: 90 })), null);
  assert.equal(leaveChance(at(school!, { teacher: 90, parents: LEAVE_MIN_FAVOUR - 1 })), null);
  assert.ok(leaveChance(at(school!, { teacher: LEAVE_MIN_FAVOUR, parents: LEAVE_MIN_FAVOUR }))! > 0);
  const s = at(school!);
  requestLeave(s);
  assert.equal(leaveChance(s), null, 'already asked this week');
  assert.throws(() => requestLeave(s));
  const over = at(school!);
  over.ending = { id: 'ordinary' } as never;
  assert.equal(leaveChance(over), null);
  const waiting = at(school!);
  waiting.pendingContest = {} as never;
  assert.equal(leaveChance(waiting), null);
  assert.equal(leaveBlock(waiting), 'busy');
  assert.equal(leaveBlock(at(vacation!)), 'vacation');
  assert.equal(leaveBlock(s), 'asked');
  assert.equal(leaveBlock(at(school!, { teacher: 0, parents: 90 })), 'favour');
  assert.equal(leaveBlock(at(school!)), null);
});

test('no 公假 in a camp week (school is already missed) or while burned out', () => {
  const toi1 = SCHEDULE.find((e) => e.type === 'contest' && e.id === 'toi1')!.week;
  assert.ok(!weekInfo(toi1).vacation);
  const outside = at(toi1);
  assert.ok(leaveChance(outside)! > 0, 'not in the camp: school as usual, so leave can be asked');
  const camper = at(toi1);
  camper.player.qualifications.push(`toi1@${weekInfo(toi1).year}`);
  assert.equal(leaveChance(camper), null);
  assert.equal(leaveBlock(camper), 'camp');
  // The camp's second week, once 一模 is played.
  advanceWeek(camper, { plan: ['judge', 'judge', 'judge', 'judge'], focus: 'dp' });
  if (camper.pendingContest) camper.pendingContest = null;
  assert.ok(camper.roundContest, 'the camp is running');
  assert.equal(leaveBlock(camper), 'camp');
  const tired = at(toi1 - 3);
  assert.ok(leaveChance(tired)! > 0);
  tired.player.flags.burnout = 1;
  assert.equal(leaveChance(tired), null);
  assert.equal(leaveBlock(tired), 'burnout');
});

test('公假 is likelier right before a contest than far from one, and with more 好感', () => {
  const regional = SCHEDULE.find((e) => e.type === 'contest' && e.id === 'regional')!.week;
  const near = leaveChance(at(regional - 1));
  const far = leaveChance(at(regional - 8));
  assert.ok(!weekInfo(regional - 1).vacation && !weekInfo(regional - 8).vacation);
  assert.ok(near! > far! + 0.3, `${near} vs ${far}`);
  assert.ok(leaveChance(at(regional))! >= near!);
  assert.ok(leaveChance(at(regional - 1, { teacher: 95, parents: 95 }))! > leaveChance(at(regional - 1, { teacher: 55, parents: 95 }))!);
  for (const w of [regional - 8, regional - 1, regional]) {
    const c = leaveChance(at(w));
    assert.ok(c! >= 0.05 && c! <= 0.95);
  }
});

test('granted 公假: 6 slots that week, 4 again after, grades and 好感 cost', () => {
  const regional = SCHEDULE.find((e) => e.type === 'contest' && e.id === 'regional')!.week;
  let s;
  for (let seed = 0; ; seed++) {
    s = newGame({ seed });
    s.week = regional - 2;
    s.player.favour = { teacher: 90, parents: 90 };
    const before = { ...s.player.favour };
    const r = requestLeave(s);
    assert.deepEqual(r, s.leave);
    assert.ok(s.player.favour.teacher < before.teacher && s.player.favour.parents < before.parents);
    if (r.granted) break;
  }
  assert.equal(slotsFor(s), 6);
  const grades = s.player.grades;
  const msgs = advanceWeek(s, { plan: ['judge', 'judge', 'judge', 'judge', 'judge', 'judge'], focus: 'dp' });
  assert.equal(s.log.at(-1)!.plan!.length, 6);
  assert.ok(msgs.some((m) => m.art === 'leave' && m.zh.includes('公假')));
  assert.ok(s.player.grades < grades - 2.5);
  assert.equal(s.leave, null);
  assert.equal(slotsFor(s), 4);
  // A denied request: 4 slots, a line, cleared.
  s.leave = { week: s.week, granted: false };
  assert.equal(slotsFor(s), 4);
  const out = advanceWeek(s, { plan: ['judge', 'judge', 'judge', 'judge', 'judge', 'judge'], focus: 'dp' });
  assert.equal(s.log.at(-1)!.plan!.length, 4);
  assert.ok(out.some((m) => m.art === 'leave'));
  assert.equal(s.leave, null);
  // A stale request from another week gives nothing.
  s.leave = { week: s.week - 1, granted: true };
  assert.equal(slotsFor(s), 4);
});

test('the grinder asks for 公假 before contests', () => {
  const s = newGame({ seed: 4, backgroundId: 'gifted_math' });
  const plan = makeAutoPlanner('grinder');
  let granted = 0;
  while (!s.ending) {
    const wp = plan(s);
    if (s.leave?.granted) granted++;
    advanceWeek(s, wp);
  }
  assert.ok(granted > 0);
});

test('save migration 4 → 5: parents from the seed, 好感, no request; no rng', () => {
  assert.equal(SAVE_VERSION, 5);
  const s = newGame({ seed: 21, backgroundId: 'cram_kid' });
  const plan = makeAutoPlanner('balanced');
  for (let i = 0; i < 12 && !s.pendingContest; i++) advanceWeek(s, plan(s));
  const old = JSON.parse(JSON.stringify(s));
  old.version = 4;
  delete old.player.parents;
  delete old.player.favour;
  delete old.leave;
  const m = migrateSave(old);
  assert.equal(m.version, SAVE_VERSION);
  assert.deepEqual(m.rng, s.rng);
  assert.equal(m.player.parents, parentsFromSeed(21));
  assert.equal(m.leave, null);
  for (const v of Object.values(m.player.favour)) assert.ok(v >= 0 && v <= 100);
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(m))), m);
});

for (const name of FIXTURES) {
  test(`old fixture ${name} gets parents and 好感 and plays to the end`, () => {
    const s = loadFixture(name);
    assert.ok(TYPES.includes(s.player.parents));
    assert.equal(typeof s.player.favour.teacher, 'number');
    assert.equal(s.leave, null);
    const end = play(s, 'grinder', 6);
    assert.ok(end.ending);
    assert.ok(Number.isFinite(end.player.favour.parents));
  });
}
