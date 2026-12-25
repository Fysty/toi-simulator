// Stat tuning (user's notes on 「各項數值的變化方式」): 實作 matters more,
// every skill caps at 100, the online rating gets the teacher's notice and
// opens the 培訓班, 公假 needs less 好感, and 讀演算法書 / 資訊社社課
// are worth a slot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.ts';
import { clampPlayer, createPlayer, SKILL_MAX } from '../../src/core/player.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { RANDOM_EVENTS, TRAINING_IMPL, TRAINING_RATING } from '../../src/data/events.ts';
import { bugChance, makeNpc, solveMinutes, simulateRun } from '../../src/core/contest.ts';
import { drawSchool } from '../../src/core/contest/school.ts';
import { grown } from '../../src/core/selection.ts';
import { ACTIVITIES, RATING_MILESTONES, RATING_FAVOUR, bookBase, performActivity } from '../../src/core/activities.ts';
import { favourAfterContest } from '../../src/core/parents.ts';
import { advanceWeek, newGame, migrateSave, LEAVE_MIN_FAVOUR, SAVE_VERSION } from '../../src/core/game.ts';
import { learnGain } from '../../src/core/learning.ts';
import type { ActivityId, Ctx, Entity, Message, Skills, TopicId, WeekInfo } from '../../src/core/types.ts';

type Said = Pick<Message, 'zh' | 'en' | 'tone'>;
const ctx = (focus: TopicId = 'dp', messages: Said[] = []) =>
  ({ rng: createRng(3), focus, say: (zh: string, en: string, tone: Message['tone']) => messages.push({ zh, en, tone }), state: { week: 10 } }) as unknown as Ctx;
const entity = (lvl: number, d: Partial<Record<'speed' | 'debug' | 'impl', number>> = {}): Entity => ({
  skills: Object.fromEntries(TOPIC_IDS.map((id) => [id, lvl])) as Skills,
  speed: lvl * 0.9 + (d.speed ?? 0), debug: lvl * 0.9 + (d.debug ?? 0), impl: lvl * 0.9 + (d.impl ?? 0),
  stress: 40, form: 0,
});

test('every skill of the player caps at 100 after clampPlayer', () => {
  const p = createPlayer({ rng: createRng(1) });
  for (const id of TOPIC_IDS) p.skills[id] = 130;
  Object.assign(p, { speed: 125, debug: 118, impl: 140 });
  clampPlayer(p);
  assert.equal(SKILL_MAX, 100);
  for (const id of TOPIC_IDS) assert.equal(p.skills[id], 100, id);
  assert.deepEqual([p.speed, p.debug, p.impl], [100, 100, 100]);
});

test('NPCs cap at 100 too: a strong field, and a grown camp cohort', () => {
  const rng = createRng(7);
  for (let i = 0; i < 200; i++) {
    const e = makeNpc(rng, { mean: 95, sd: 15 });
    for (const v of [...Object.values(e.skills), e.speed, e.debug, e.impl]) assert.ok(v >= 0 && v <= 100, `${v}`);
    const g = grown(e, 20);
    for (const v of [...Object.values(g.skills), g.speed, g.debug, g.impl]) assert.ok(v <= 100, `${v}`);
  }
});

test('100 is the best: speed, debug and impl gain nothing past it', () => {
  const st = { req: 40, points: 25 };
  const at = (v: number) => ({ ...entity(50), speed: v, debug: v, impl: v });
  assert.equal(solveMinutes(at(100), st, 50), solveMinutes(at(130), st, 50));
  assert.equal(bugChance(at(100)), bugChance(at(130)));
  assert.ok(solveMinutes(at(90), st, 50) > solveMinutes(at(100), st, 50));
  assert.ok(bugChance(at(90)) > bugChance(at(100)));
});

test('old saves with skills over 100 are clamped on load (no rng)', () => {
  const s = newGame({ seed: 12 });
  const old = JSON.parse(JSON.stringify(s));
  old.version = 5;
  Object.assign(old.player, { speed: 112, debug: 120, impl: 101 });
  old.player.skills.dp = 108;
  const m = migrateSave(old);
  assert.equal(m.version, SAVE_VERSION);
  assert.deepEqual([m.player.speed, m.player.debug, m.player.impl, m.player.skills.dp], [100, 100, 100, 100]);
  assert.deepEqual(m.rng, s.rng);
});

test('5 → 6 also clamps a contest in progress and the camp cohort, idempotently', () => {
  const s = newGame({ seed: 12 });
  const old = JSON.parse(JSON.stringify(s));
  old.version = 5;
  const e = () => ({ skills: { dp: 130 } as Skills, speed: 125, debug: 50, impl: 130, stress: 40, form: 0 });
  old.pendingContest = { entity: e(), run: { me: e() } };
  old.roundContest = { entity: e(), run: { me: e() } };
  old.selection = { npcs: [{ e: e() }] };
  const once = migrateSave(JSON.parse(JSON.stringify(old)));
  const pending = once.pendingContest!, round = once.roundContest!;
  for (const x of [pending.entity, pending.run!.me, round.entity, round.run!.me, once.selection!.npcs[0].e]) {
    assert.deepEqual([x.skills.dp, x.speed, x.impl, x.debug], [100, 100, 100, 50]);
  }
  const twice = migrateSave(JSON.parse(JSON.stringify({ ...once, version: 5 })));
  assert.deepEqual(twice.pendingContest, once.pendingContest);
  assert.deepEqual(twice.selection, once.selection);
});

test('5 → 6 marks rating milestones already passed as noticed', () => {
  const old = JSON.parse(JSON.stringify(newGame({ seed: 12 })));
  old.version = 5;
  old.player.rating = 1750;
  assert.equal(migrateSave(old).player.flags.ratingNoticed, 1700);
  const fresh = JSON.parse(JSON.stringify(newGame({ seed: 12 })));
  fresh.version = 5;
  assert.equal(migrateSave(fresh).player.flags.ratingNoticed, undefined);
});

test('+10 實作 is worth about as much as +10 除錯 at NHSPC', () => {
  const score = (d: Parameters<typeof entity>[1]) => {
    let tot = 0;
    for (let i = 0; i < 60; i++) {
      const rng = createRng(1000 + i);
      tot += simulateRun(entity(50, d), drawSchool(CONTESTS.nhspc, rng), CONTESTS.nhspc.duration, rng).score;
    }
    return tot / 60;
  };
  const base = score({});
  const impl = score({ impl: 10 }) - base;
  const debug = score({ debug: 10 }) - base;
  assert.ok(impl > 0 && debug > 0, `${impl} ${debug}`);
  assert.ok(impl > 0.6 * debug && impl < 1.6 * debug, `impl +${impl.toFixed(1)} vs debug +${debug.toFixed(1)}`);
});

test('實作 grows from 練對拍 (+0.8), only a little from 刷題 (+0.15)', () => {
  const p = createPlayer({ rng: createRng(1) });
  Object.assign(p, { talent: 1, impl: 0 });
  performActivity(p, 'stresstest', ctx());
  assert.ok(Math.abs(p.impl - 0.8) < 1e-9, `${p.impl}`);
  p.impl = 0;
  p.energy = 100;
  performActivity(p, 'judge', ctx());
  assert.ok(Math.abs(p.impl - 0.15) < 1e-9, `${p.impl}`);
});

test('rating milestones: the teacher notices each one once', () => {
  assert.deepEqual([...RATING_MILESTONES], [1400, 1700, 2000]);
  const p = createPlayer({ rng: createRng(1) });
  p.favour.teacher = 50;
  const messages: Said[] = [];
  // A strong player whose rating goes up past 1400 and then wobbles around it.
  Object.assign(p, { speed: 100, impl: 100, rating: 1390 });
  for (const id of TOPIC_IDS) p.skills[id] = 60;
  let noticed = 0;
  for (let i = 0; i < 12; i++) {
    p.energy = 100;
    const before = p.favour.teacher;
    performActivity(p, 'virtual', ctx('dp', messages));
    if (p.favour.teacher > before) noticed += (p.favour.teacher - before) / RATING_FAVOUR;
    if (i === 3) p.rating = 1390; // drops back below 1400, then crosses again
  }
  const lines = messages.filter((m) => m.tone === 'good');
  const reached = RATING_MILESTONES.filter((m) => (p.rating ?? 0) >= m || (p.flags.ratingNoticed ?? 0) >= m).length;
  assert.ok(lines.length >= 1);
  assert.equal(lines.length, noticed);
  assert.equal(lines.length, reached, 'each milestone once');
  assert.equal(new Set(lines.map((l) => l.en)).size, lines.length);
  for (const l of lines) assert.ok(l.zh && l.en);
});

test('the 培訓班 invite also comes with a rating of 1500', () => {
  const ev = RANDOM_EVENTS.find((e) => e.id === 'training_invite')!;
  const info = {} as WeekInfo;
  const s = newGame({ seed: 3 });
  Object.assign(s.player, { motivation: 80, impl: TRAINING_IMPL - 5, rating: TRAINING_RATING - 1 });
  assert.equal(TRAINING_RATING, 1500);
  assert.ok(!ev.when!(s, info));
  s.player.rating = TRAINING_RATING;
  assert.ok(ev.when!(s, info));
  Object.assign(s.player, { rating: null, impl: TRAINING_IMPL });
  assert.ok(ev.when!(s, info));
});

test('公假 needs 好感 40; awards and 晉級 give the teacher +6 each', () => {
  assert.equal(LEAVE_MIN_FAVOUR, 40);
  const p = createPlayer({ rng: createRng(1) });
  p.favour = { teacher: 40, parents: 40 };
  favourAfterContest(p, true, true);
  assert.deepEqual(p.favour, { teacher: 52, parents: 46 });
});

test('讀演算法書 gives more on a new topic than before; 社課 grows debug and impl', () => {
  assert.ok(bookBase(10) > 5.5);
  assert.ok(bookBase(35) > bookBase(60) && bookBase(35) < bookBase(10));
  const p = createPlayer({ rng: createRng(1) });
  Object.assign(p, { talent: 1, debug: 20, impl: 20 });
  performActivity(p, 'club', ctx());
  assert.ok(p.debug > 20 && p.impl > 20);
  for (const id of ['book', 'club'] as ActivityId[]) {
    assert.match(ACTIVITIES[id].desc.zh, /↑/);
    assert.match(ACTIVITIES[id].desc.en, /↑/);
  }
});

test('a second book in a week is weaker than practice, even with a rest between readings', () => {
  assert.ok(bookBase(15) <= 4);
  assert.equal(bookBase(0, true), bookBase(0) / 4);
  for (const level of [0, 15, 30, 45]) assert.ok(bookBase(level, true) < 4);
  const s = newGame({ seed: 2 }); // two quiet weeks without a random skill bonus
  const p = s.player;
  Object.assign(p, { energy: 80, stress: 30, talent: 1 });
  p.skills.math = 0;
  const expected = structuredClone(p);
  expected.skills.math += learnGain(expected, 'math', bookBase(0));
  expected.skills.math += learnGain(expected, 'math', bookBase(expected.skills.math, true));
  advanceWeek(s, { plan: ['book', 'rest', 'book'], focus: 'math' });
  assert.equal(p.skills.math, expected.skills.math);
  const full = p.skills.math + learnGain(p, 'math', bookBase(p.skills.math));
  advanceWeek(s, { plan: ['book'], focus: 'math' });
  assert.equal(p.skills.math, full);
});

test('falling asleep with a book does not consume the first reading', () => {
  const s = newGame({ seed: 1 });
  const p = s.player;
  Object.assign(p, { energy: 0, stress: 30, talent: 1 });
  p.skills.math = 0;
  const gain = learnGain({ ...p, energy: 22 }, 'math', bookBase(0));
  advanceWeek(s, { plan: ['book', 'rest', 'book'], focus: 'math' });
  assert.equal(p.skills.math, gain);
});
