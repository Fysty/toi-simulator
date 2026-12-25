// Stress and school have a cost, and the strongest fields play like their
// level (the playtest in DESIGN.md §3.3: 只刷題 dominated, stress and grades
// did nothing, IOI gold was easy).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.ts';
import { createPlayer } from '../../src/core/player.ts';
import { learnGain, grow, stressFactor, STRESS_LEARN_FROM, STRESS_LEARN_MIN } from '../../src/core/learning.ts';
import { ACTIVITIES, performActivity } from '../../src/core/activities.ts';
import { effectiveSkill, makeNpc, NERVES_FROM, NPC_GENERAL } from '../../src/core/contest.ts';
import { weekInfo } from '../../src/core/calendar.ts';
import { evaluateEnding } from '../../src/core/ending.ts';
import { newGame, advanceWeek, slotsFor, makeUpThisWeek, awayOnBreak } from '../../src/core/game.ts';
import { weeklyDrift, motivationTarget, CREDIT_FAIL_SCORE, MAKE_UP_WEEKS } from '../../src/core/game/week.ts';
import { MAKE_UP_SLOTS } from '../../src/core/game/schedule.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { TOPIC_IDS } from '../../src/data/topics.ts';
import type { Ctx, Entity, ParentType, Player, Skills } from '../../src/core/types.ts';

const ctx = { rng: createRng(3), focus: 'dp', say() {}, state: { week: 10 } } as unknown as Ctx;
const player = (o: Partial<Player> = {}) => Object.assign(createPlayer({ rng: createRng(1) }), { talent: 1, energy: 100, motivation: 60 }, o);

test('high stress lowers learning: topics and speed / debug / impl', () => {
  assert.equal(stressFactor(0), 1);
  assert.equal(stressFactor(STRESS_LEARN_FROM), 1);
  assert.ok(stressFactor(75) < 1 && stressFactor(75) > STRESS_LEARN_MIN);
  assert.equal(stressFactor(100), STRESS_LEARN_MIN);
  const calm = player({ stress: 20 });
  const tense = player({ stress: 90 });
  assert.ok(learnGain(tense, 'dp', 4) < 0.7 * learnGain(calm, 'dp', 4));
  assert.equal(learnGain(player({ stress: STRESS_LEARN_FROM }), 'dp', 4), learnGain(calm, 'dp', 4));
  grow(calm, 'speed', 1);
  grow(tense, 'speed', 1);
  assert.ok(tense.speed - 10 < 0.7 * (calm.speed - 10), `${tense.speed} ${calm.speed}`);
});

test('contest nerves start at 45 stress', () => {
  const e: Entity = { skills: Object.fromEntries(TOPIC_IDS.map((id) => [id, 50])) as Skills, speed: 50, debug: 50, impl: 50, stress: NERVES_FROM, form: 0 };
  const pr = { topics: [{ id: 'dp' as const, w: 1 }] };
  const at = (stress: number) => effectiveSkill({ ...e, stress }, pr, { brute: false });
  assert.equal(at(NERVES_FROM), 50);
  assert.equal(at(70), 45);
  assert.ok(at(100) < at(70));
});

test('刷題 trains the focus topic; 線上比賽 speed and 練對拍 debug grow several times faster', () => {
  const gain = (id: 'judge' | 'virtual' | 'stresstest') => {
    const p = player({ stress: 0, rating: 1200 });
    const before = { speed: p.speed, debug: p.debug, impl: p.impl, dp: p.skills.dp };
    performActivity(p, id, ctx);
    return { speed: p.speed - before.speed, debug: p.debug - before.debug, impl: p.impl - before.impl, dp: p.skills.dp - before.dp };
  };
  const judge = gain('judge');
  assert.ok(judge.dp > 1);
  assert.ok(gain('virtual').speed > 5 * judge.speed);
  assert.ok(gain('stresstest').debug > 10 * judge.debug);
  assert.ok(gain('stresstest').impl > 4 * judge.impl);
  // 刷題 is the most stressful practice per slot short of a contest.
  assert.ok(ACTIVITIES.judge.stress! >= 6 && ACTIVITIES.virtual.stress! > ACTIVITIES.judge.stress!);
});

test('low grades cost stress and motivation each school week, the same for every parent type', () => {
  const school = weekInfo(5);
  assert.equal(school.vacation, false);
  const after = (grades: number, parents: ParentType) => {
    const p = player({ grades, stress: 30, parents });
    weeklyDrift(p, school);
    return { stress: p.stress, motivation: p.motivation };
  };
  const ok = after(70, 'strict');
  const bad = after(10, 'strict');
  assert.ok(bad.stress > ok.stress + 2, `${bad.stress} vs ${ok.stress}`);
  assert.ok(bad.motivation < ok.motivation);
  assert.ok(motivationTarget(0) < motivationTarget(60) && motivationTarget(60) === motivationTarget(90));
  for (const parents of ['handsOff', 'warming'] as const) assert.deepEqual(after(10, parents), bad, parents);
  // Vacation weeks: no school worries.
  const p = player({ grades: 10, stress: 30 });
  weeklyDrift(p, weekInfo(0));
  assert.ok(p.stress < 30);
});

test('a failed final costs a credit and half of the next break (重補修); three end as 暑修常客', () => {
  const finalWeek = SCHEDULE.find((ev) => ev.type === 'exam' && ev.final)!.week;
  assert.ok(weekInfo(finalWeek + 1).vacation);
  const s = newGame({ seed: 4 });
  s.week = finalWeek;
  Object.assign(s.player, { grades: CREDIT_FAIL_SCORE - 30 });
  advanceWeek(s, { plan: ['rest', 'rest', 'rest', 'rest'], focus: 'dp' });
  assert.equal(s.player.flags.creditsFailed, 1);
  assert.equal(s.player.flags.makeUpWeeks, MAKE_UP_WEEKS);
  assert.equal(slotsFor(s), MAKE_UP_SLOTS);
  assert.ok(s.log.at(-1)!.messages.some((m) => m.art === 'credit_failed' && m.zh && m.en));
  advanceWeek(s, { plan: Array(6).fill('rest'), focus: 'dp' });
  assert.equal(s.log.at(-1)!.plan!.length, MAKE_UP_SLOTS);
  assert.equal(s.player.flags.makeUpWeeks, MAKE_UP_WEEKS - 1);
  // A passed final costs nothing.
  const t = newGame({ seed: 4 });
  t.week = finalWeek;
  t.player.grades = 90;
  advanceWeek(t, { plan: ['rest', 'rest', 'rest', 'rest'], focus: 'dp' });
  assert.equal(t.player.flags.makeUpWeeks, undefined);
  assert.equal(slotsFor(t), 6);
  // Any student, not only 科學班.
  const end = newGame({ seed: 4 });
  end.player.flags.creditsFailed = 3;
  assert.equal(evaluateEnding(end).id, 'credit_trouble');
});

// Play `n` weeks of rest; per week: [slots, make-up weeks left after, logged 重補修].
function playRest(s: ReturnType<typeof newGame>, n: number) {
  const out: [number, number | undefined, boolean][] = [];
  for (let i = 0; i < n; i++) {
    const slots = slotsFor(s);
    const before = s.player.flags.makeUpWeeks ?? 0;
    const makeUp = makeUpThisWeek(s);
    advanceWeek(s, { plan: Array(6).fill('rest'), focus: 'dp' });
    const entry = s.log.at(-1)!;
    assert.equal(entry.plan!.length, slots, `week ${entry.week}`);
    const logged = entry.messages.some((m) => m.art === 'make_up');
    // The count and the slots agree: a make-up week is used up exactly when it has MAKE_UP_SLOTS.
    assert.equal(logged, makeUp);
    assert.equal(slots === MAKE_UP_SLOTS, makeUp);
    if (makeUp) assert.equal(s.player.flags.makeUpWeeks, before - 1);
    out.push([slots, s.player.flags.makeUpWeeks, logged]);
  }
  return out;
}

test('重補修 skips break weeks away at 國培 / IOI and moves to the next free break weeks', () => {
  const finalWeek = SCHEDULE.find((ev) => ev.type === 'exam' && ev.final && ev.week === 46)!.week;
  const s = newGame({ seed: 4 });
  s.week = finalWeek;
  s.player.qualifications.push(`ioi@${weekInfo(finalWeek).year}`);
  s.player.grades = CREDIT_FAIL_SCORE - 30;
  advanceWeek(s, { plan: Array(4).fill('rest'), focus: 'dp' });
  assert.equal(s.player.flags.makeUpWeeks, MAKE_UP_WEEKS);
  for (let w = 47; w <= 50; w++) assert.ok(awayOnBreak({ week: w, player: s.player }), `week ${w}`);
  assert.ok(!awayOnBreak({ week: 51, player: s.player }));
  const weeks = playRest(s, 9); // weeks 47–55
  // 國培 ×3 and the IOI keep 6 slots; weeks 51–54 (the summer break goes on into the next year) are the make-up.
  assert.deepEqual(weeks.map((w) => w[0]), [6, 6, 6, 6, 3, 3, 3, 3, 6]);
  assert.equal(s.player.flags.makeUpWeeks, 0);
  // Without the IOI team the make-up is weeks 47–50 as before.
  const t = newGame({ seed: 4 });
  t.week = finalWeek;
  t.player.grades = CREDIT_FAIL_SCORE - 30;
  advanceWeek(t, { plan: Array(4).fill('rest'), focus: 'dp' });
  assert.deepEqual(playRest(t, 5).map((w) => w[0]), [3, 3, 3, 3, 6]);
});

test('重補修 skips IOICamp; make-up weeks left when school starts expire', () => {
  const finalWeek = SCHEDULE.find((ev) => ev.type === 'exam' && ev.final && ev.week === 23)!.week;
  const s = newGame({ seed: 4 });
  s.week = finalWeek;
  s.player.apcs = { conceptLevel: 5, implLevel: 5, implScore: 400 };
  s.player.grades = CREDIT_FAIL_SCORE - 30;
  advanceWeek(s, { plan: Array(4).fill('rest'), focus: 'dp' });
  assert.equal(s.player.flags.makeUpWeeks, MAKE_UP_WEEKS);
  const weeks = playRest(s, 5); // weeks 24–28
  assert.deepEqual(weeks.map((w) => w[0]), [3, 3, 6, 3, 4]);
  assert.equal(weeks[3][1], 1);
  assert.equal(s.player.flags.makeUpWeeks, undefined);
});

test('NPCs at the TOI camps, APIO and IOI have speed / debug / impl level with their topics', () => {
  for (const id of ['toi1', 'toi2', 'apio', 'ioi'] as const) assert.equal(CONTESTS[id].field.general, 1, id);
  assert.equal(CONTESTS.nhspc.field.general, undefined);
  const avg = (general?: number) => {
    const rng = createRng(11);
    let lvl = 0;
    let gen = 0;
    for (let i = 0; i < 400; i++) {
      const e = makeNpc(rng, { mean: 60, sd: 0, general });
      lvl += Object.values(e.skills).reduce((a, b) => a + b, 0) / TOPIC_IDS.length;
      gen += (e.speed + e.debug + e.impl) / 3;
    }
    return { lvl: lvl / 400, gen: gen / 400 };
  };
  const top = avg(1);
  assert.ok(Math.abs(top.gen - top.lvl) < 1.5, `${top.gen} vs ${top.lvl}`);
  const school = avg();
  assert.ok(Math.abs(school.gen - NPC_GENERAL * 60) < 1.5, `${school.gen}`);
});
