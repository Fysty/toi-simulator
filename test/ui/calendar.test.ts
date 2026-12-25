// Dates, the week calendar and where the character is (src/ui/calendarModel.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advanceWeek, slotsFor } from '../../src/core/game.ts';
import { TOTAL_WEEKS } from '../../src/core/calendar.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { dateOf, placeOf, weekRange, slotTimes, calendarEvents, routineBlocks, decorBlocks, schoolBreaks, timedBlocks, type TimeSlot } from '../../src/ui/calendarModel.ts';

const WEEKS = Array.from({ length: TOTAL_WEEKS }, (_, w) => w);
const overlap = (a: TimeSlot, b: TimeSlot) => a.day === b.day && a.from < b.to && b.from < a.to;

test('dates start on Monday 2026-08-03 and move 7 days a week', () => {
  assert.deepEqual(dateOf(0), { y: 2026, m: 8, d: 3 });
  assert.equal(new Date('2026-08-03').getUTCDay(), 1);
  assert.equal(weekRange(12), '2026/10/26 – 11/1');
});

test('slots are in time order, one per engine slot', () => {
  for (const w of WEEKS) for (const seed of [1, 2, 3]) {
    const t = slotTimes({ week: w, seed });
    assert.equal(t.length, slotsFor({ week: w }));
    for (let i = 1; i < t.length; i++) assert.ok(t[i].day * 24 + t[i].from >= t[i - 1].day * 24 + t[i - 1].to);
  }
});

test('over a whole game nothing covers a slot, and drawing the calendar changes nothing', () => {
  const s = newGame({ seed: 5, backgroundId: 'science_class' });
  while (!s.ending) {
    const before = JSON.stringify(s);
    const events = calendarEvents(s).filter((e) => e.week === s.week);
    const decor = decorBlocks(s, events);
    const timed = timedBlocks(events);
    const routine = routineBlocks(s.week, events);
    const fixed = [...routine, ...timed, ...decor];
    for (const t of timed) for (const b of routine) if (b.kind === 'camp') assert.ok(!overlap(t, b), `week ${s.week}: the camp covers ${t.name.zh}`);
    const slots = slotTimes(s, events);
    assert.equal(slots.length, slotsFor(s));
    // Whatever you train this week happens before the exam or contest it leads to.
    for (const e of events) if (e.eligible && e.kind !== 'flavor') assert.ok(slots.every((t) => t.day < e.to), `week ${s.week}: a slot after ${e.name.zh}`);
    for (const slot of slots) for (const b of fixed) assert.ok(!overlap(slot, b), `week ${s.week}: ${b.name?.zh} covers a slot`);
    assert.ok(decor.length >= 1 && decor.length <= 3);
    assert.deepEqual(decorBlocks(s, events), decor, 'same seed and week, same decoration');
    assert.equal(JSON.stringify(s), before);
    advanceWeek(s, { ...autoPlan(s) });
  }
});

test('IOICamp fills Wednesday to Sunday; the six slots are on Monday and Tuesday', () => {
  const s = newGame({ seed: 5 });
  s.week = 26;
  s.player.apcs = { conceptLevel: 4, implLevel: 4, implScore: 0 };
  const events = calendarEvents(s).filter((e) => e.week === 26);
  assert.deepEqual(slotTimes(s, events).map((t) => [t.day, t.from]), [[0, 9], [0, 14], [0, 19], [1, 9], [1, 14], [1, 19]]);
  const camp = routineBlocks(26, events).filter((b) => b.kind === 'camp');
  assert.deepEqual(camp.map((b) => [b.day, b.from, b.to]), [2, 3, 4, 5, 6].map((d) => [d, 9, 22]));
});

test('TOI camps: Monday to the second Saturday, 一模 on the first Sunday, 二模 on the last day', () => {
  for (const [id, week] of [['toi1', 33], ['toi2', 37]] as const) {
    const s = newGame({ seed: 5 });
    s.week = week;
    s.player.qualifications.push(`${id}@0`);
    const rounds = calendarEvents(s).filter((e) => e.id === id && e.week < 52);
    assert.deepEqual(
      rounds.map((e) => [e.week, e.eligible, e.from, e.to, e.mock!.day, e.mock!.name.zh]),
      [[week, true, 0, 6, 6, '一模'], [week + 1, true, 0, 5, 5, '二模']],
    );
    // The camp's daytime is never free, on its weekends either.
    assert.ok(slotTimes(s, rounds.slice(0, 1)).every((t) => t.day < 6 && t.from === 19));
  }
});

test('school breaks: the current one with its end, and the next', () => {
  const at = (w: number) => { const { now, next } = schoolBreaks(w); return [now && [now.zh, now.to], next && [next.zh, next.from, next.to]]; };
  assert.deepEqual(at(1), [['暑假', 3], ['寒假', 24, 27]]);
  assert.deepEqual(at(4), [null, ['寒假', 24, 27]]);
  assert.deepEqual(at(27), [['寒假', 27], ['暑假', 47, 55]]); // one summer, across two school years
  assert.deepEqual(at(50), [['暑假', 55], ['寒假', 76, 79]]);
  assert.deepEqual(at(TOTAL_WEEKS - 1), [['暑假', TOTAL_WEEKS - 1], null]);
});

test('the place: a camp you may go to, then vacation, then school', () => {
  const at = (week: number, quals: string[] = []) => {
    const s = newGame({ seed: 5 });
    s.week = week;
    s.player.qualifications.push(...quals);
    return placeOf(s, week, calendarEvents(s));
  };
  assert.equal(at(0), 'home');
  assert.equal(at(10), 'class');
  assert.equal(at(27), 'home');
  for (const week of [33, 34, 37]) assert.equal(at(week), 'class', 'not qualified');
  assert.equal(at(33, ['toi1@0']), 'camp');
  assert.equal(at(47), 'home');
  assert.equal(at(47, ['ioi@0']), 'camp');
  assert.equal(at(50, ['ioi@0']), 'ioi');
  // Waiting to go in: the calendar has already moved on to the next week.
  assert.equal(placeOf({ pendingContest: { contestId: 'toi1' } as never }, 33, []), 'camp');
  assert.equal(placeOf({ pendingContest: { contestId: 'regional' } as never }, 12, []), 'class');
});
