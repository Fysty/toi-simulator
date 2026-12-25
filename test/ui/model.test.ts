import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, advanceWeek, slotsFor } from '../../src/core/game.ts';
import { TOTAL_WEEKS } from '../../src/core/calendar.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { ACTIVITIES } from '../../src/core/activities.ts';
import { RANDOM_EVENTS } from '../../src/data/events.ts';
import { BACKGROUNDS } from '../../src/data/backgrounds.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import {
  dateOf, placeOf, weekRange, slotTimes, calendarEvents, routineBlocks, decorBlocks, schoolBreaks, timedBlocks, type TimeSlot,
} from '../../src/ui/calendarModel.ts';
import { shownStats } from '../../src/ui/stats.ts';
import { statsSnapshot } from '../../src/core/history.ts';
import { ICONS, PALETTE, artIcon, iconPicture } from '../../src/ui/pixel/icons.ts';
import { actorPicture, drawActor, MOOD_POSE, moodOf, ORIGIN, poseAt, type Mood, type Pose } from '../../src/ui/pixel/actor.ts';
import { PixelCanvas, type Picture } from '../../src/ui/pixel/canvas.ts';
import { CLIPS, habits, type ClipId, type Place } from '../../src/ui/pixel/clips.ts';
import { roomScene } from '../../src/ui/pixel/rooms.ts';
import { contestScene, picture, portrait } from '../../src/ui/pixel/scenes.ts';
import type { Stage } from '../../src/ui/pixel/stage.ts';
import { screenPicture } from '../../src/ui/pixel/screen.ts';
import { reactionTo } from '../../src/ui/contest/reaction.ts';
import { rankContest } from '../../src/core/contest/ranking.ts';
import { placeAt, scoreBar } from '../../src/ui/contest/standing.ts';
import { isLit, titleClouds, titleLife, titleScene } from '../../src/ui/pixel/title.ts';
import { queueScene, WALK } from '../../src/ui/pixel/queue.ts';
import type { ActivityId, ContestId, FinalizedResult, TopicId } from '../../src/core/types.ts';
import { skyPicture, weatherOf } from '../../src/ui/pixel/sky.ts';
import { DEFAULT_LOOK, HEAD_IDS, lookOf, OUTFIT_IDS, randomLook, readLook } from '../../src/ui/pixel/look.ts';
import { TITLES, titleOf, titleIndex, ratingChart, sparkline, titleRuns } from '../../src/ui/rating.ts';

const PLACES: Place[] = ['class', 'home', 'camp', 'ioi'];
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

test('rating history: recorded per online contest; old saves without it still work', () => {
  const s = newGame({ seed: 1 });
  advanceWeek(s, { plan: ['virtual', 'virtual', 'rest', 'rest', 'rest', 'rest'], focus: 'dp' });
  assert.equal(s.player.ratingHistory!.length, 2);
  assert.equal(s.player.ratingHistory![1].rating, s.player.rating);
  delete s.player.ratingHistory;
  calendarEvents(s);
  advanceWeek(s, { plan: ['virtual'], focus: 'dp' });
  assert.deepEqual(s.player.ratingHistory, [{ week: 1, rating: s.player.rating }]);
});

test('rating titles and graphs', () => {
  assert.equal(titleIndex(1199), 0);
  assert.equal(titleOf(1200).name, 'Pupil');
  assert.deepEqual([2299, 2300, 2400, 2600, 3000].map((r) => titleOf(r).name), ['Master', 'International Master', 'Grandmaster', 'International Grandmaster', 'Legendary Grandmaster']);
  for (const n of [0, 1, 2, 150]) {
    const hist = Array.from({ length: n }, (_, i) => ({ week: i, rating: 900 + i * 9 }));
    assert.equal(sparkline(hist) === null, n < 2);
    if (n) for (const graph of [ratingChart(hist), sparkline(hist)]) {
      JSON.stringify(graph, (key, v) => (assert.ok(key === 'min' || typeof v !== 'number' || Number.isFinite(v), key), v));
    }
  }
});

const drawn = (pic: Picture | Stage) => ('paths' in pic ? pic.paths : [...pic.back.paths, ...pic.front.paths, ...actorPicture(pic.actor.look, MOOD_POSE[pic.actor.mood]).paths]).length > 1 && !/undefined|NaN/.test(JSON.stringify(pic));

test('pixel art: 12×12 icons with known colours, one per activity; every picture draws', () => {
  for (const [id, rows] of Object.entries(ICONS)) {
    assert.equal(rows.length, 12, id);
    for (const r of rows) assert.ok(r.length === 12 && [...r].every((c) => c === '.' || PALETTE[c]), `${id}: ${r}`);
  }
  for (const id of Object.keys(ACTIVITIES)) assert.ok(iconPicture(id), id);
  for (const e of RANDOM_EVENTS) assert.ok(ICONS[artIcon(e.id) ?? ''], `event ${e.id} has no icon`);
  for (const bg of BACKGROUNDS) {
    const p = newGame({ seed: 1, backgroundId: bg.id }).player;
    for (const flags of [{}, { stress: 90 }, { energy: 5 }, { motivation: 95 }, { flags: { burnout: 1 } }]) {
      const q = { ...p, ...flags };
      assert.ok(PLACES.every((place) => [1, 8].every((month) => drawn(roomScene(q, { place, month, week: 3, newYear: month === 1 })))) && drawn(portrait(lookOf(q), moodOf(q))));
    }
    for (const art of ['burnout', 'cut', 'national_team', 'training_invite', 'gsat', 'rank_up', 'award', 'graduation', 'qualify', 'lounge', 'comeback']) assert.ok(drawn(picture(art, p)), art);
  }
  for (const bg of BACKGROUNDS) assert.ok(iconPicture(`bg_${bg.id}`), bg.id);
  for (const id of Object.keys(CONTESTS)) assert.ok(drawn(contestScene(id, { look: DEFAULT_LOOK, left: 0.5 })), id);
});

test('the character shows the activities it is given, one after the other', () => {
  const act = { clip: 'show', at: 1000, shows: ['judge', 'sports', 'games'], step: 200 } as const;
  const prop = (t: number) => poseAt(t, 'normal', { ...act, shows: [...act.shows] }).prop;
  assert.deepEqual([999, 1000, 1199, 1200, 1400, 2700, 2800].map(prop), [undefined, 'judge', 'judge', 'sports', 'games', 'games', undefined]);
  assert.equal(poseAt(2000, 'normal', { clip: 'show', at: 1000, shows: ['book'] }).prop, 'book');
  // nobody holds people, a bed or a classroom in one hand
  for (const id of ['club', 'rest', 'cram'] as const) {
    const pose = poseAt(2000, 'normal', { clip: 'show', at: 1000, shows: [id] });
    assert.ok(!pose.prop && (pose.fx || pose.arms), id);
  }
});

test('the small rating graph knows where the new part begins', () => {
  const hist = [1000, 1100, 1050, 1200].map((rating, week) => ({ week, rating }));
  assert.equal(sparkline(hist, 0)!.rest.toFixed(1), (100 - sparkline(hist)!.end.left).toFixed(1));
  assert.ok(sparkline(hist, 2)!.rest > sparkline(hist, 1)!.rest);
  assert.ok(sparkline(hist, 9)!.rest <= 100);
});

test('every head goes with every outfit, and no two look the same', () => {
  const seen = new Set();
  for (const head of HEAD_IDS) for (const outfit of OUTFIT_IDS) {
    for (const mood of ['normal', 'happy', 'tired', 'worried', 'burnout'] as const) {
      const pic = actorPicture({ head, outfit }, MOOD_POSE[mood]);
      assert.ok(drawn(pic) && drawn(portrait({ head, outfit }, mood)), `${head} ${outfit} ${mood}`);
      seen.add(JSON.stringify(pic.paths));
    }
  }
  assert.equal(seen.size, HEAD_IDS.length * OUTFIT_IDS.length * 5);
});

const MOODS = Object.keys(MOOD_POSE) as Mood[];

test('every pose stays inside its picture and looks different', () => {
  const base = MOOD_POSE.normal;
  const poses: Pose[] = [
    ...(['open', 'blink', 'left', 'right', 'down', 'wide', 'happy', 'tired', 'dizzy'] as const).map((eyes) => ({ ...base, eyes })),
    ...(['smile', 'wavy', 'open'] as const).map((mouth) => ({ ...base, mouth })),
    ...(['typeA', 'typeB', 'writeA', 'writeB', 'cheer', 'headHold', 'chin', 'hold', 'fist'] as const).map((arms) => ({ ...base, arms })),
    { ...base, arms: 'cheer', jump: 2 },
    ...(['sweat', 'zzz', 'sparkle', 'question', 'steam', 'bulb', 'note', 'talk'] as const).map((fx) => ({ ...base, fx })),
    { ...base, arms: 'hold', prop: 'tea' },
    { ...base, arms: 'both', prop: 'games' },
  ];
  for (const head of HEAD_IDS) for (const outfit of OUTFIT_IDS) {
    const look = { head, outfit };
    assert.equal(new Set(poses.map((p) => JSON.stringify(actorPicture(look, p).paths))).size, poses.length, `${head} ${outfit}`);
  }
  // The same on a canvas with 10 pixels to spare on all sides: nothing gets cut off.
  const M = 10;
  for (const head of HEAD_IDS) for (const pose of poses) for (const at of [[-1, 0], [1, 4]] as [number, number][]) {
    const big = new PixelCanvas(46 + 2 * M, 34 + 2 * M);
    drawActor(big, ORIGIN.x + M, ORIGIN.y + M, { head, outfit: 'hoodie' }, { ...pose, head: at });
    for (const [, d] of big.picture().paths) for (const [, x, y, n] of d.matchAll(/M(\d+) (\d+)h(\d+)/g)) {
      assert.ok(+x >= M && +x + +n <= 46 + M && +y >= M && +y < 34 + M, `${head} ${JSON.stringify(pose)}: ${x} ${y}`);
    }
  }
});

test('the character moves by the clock alone: same time, same pose; the face of every mood changes', () => {
  for (const mood of MOODS) {
    const at = (t: number) => JSON.stringify(poseAt(t, mood));
    const seen = new Set<string>();
    for (let t = 0; t < 120000; t += 200) {
      assert.equal(at(t), at(t));
      seen.add(at(t));
      assert.deepEqual(poseAt(t, mood).head, MOOD_POSE[mood].head, 'only the face changes');
      assert.ok(mood !== 'burnout' || poseAt(t, mood).eyes === 'dizzy');
    }
    assert.ok(seen.size > 1, mood);
  }
  const eyes = new Set(Array.from({ length: 600 }, (_, i) => poseAt(i * 200, 'normal').eyes));
  for (const e of ['open', 'blink', 'left', 'right'] as const) assert.ok(eyes.has(e), e);
});

test('a clip plays once and then the character is back to itself', () => {
  const act = { clip: 'dressed', at: 5000 } as const;
  const length = CLIPS.dressed.reduce((n, [ms]) => n + ms, 0);
  assert.equal(poseAt(5000, 'happy', act).eyes, 'blink');
  assert.equal(poseAt(5300, 'happy', act).eyes, 'down');
  for (const t of [4999, 5000 + length]) assert.deepEqual(poseAt(t, 'happy', act), poseAt(t, 'happy'));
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

test('habits fit the place, the mood and last week; doing them stays a now and then', () => {
  const all = (p: Place, m: Mood, plan: ActivityId[] = [], summer = false) => new Set<ClipId>(habits(p, m, plan, summer));
  assert.deepEqual(habits('home', 'burnout', ['games', 'sports']), ['nap']);
  assert.ok(!all('class', 'normal', ['judge', 'virtual', 'rest']).has('type') && all('class', 'normal', ['rest']).has('doze'));
  const typed = (id: ClipId) => CLIPS[id].some(([, pose]) => /^type/.test((pose as Partial<Pose>).arms ?? ''));
  for (const mood of MOODS) assert.ok(!habits('class', mood, Object.keys(ACTIVITIES) as never).some(typed), 'no keyboard at school');
  assert.ok(all('home', 'normal', ['sports']).has('ball') && !all('home', 'normal').has('ball'));
  assert.ok(all('camp', 'tired').has('nap') && all('ioi', 'worried').has('fret'));
  assert.ok(all('home', 'normal', [], true).has('fan') && !all('class', 'normal', [], true).has('fan'));
  const count = (plan: ActivityId[]) => habits('home', 'normal', plan).filter((x) => x === 'games').length;
  assert.ok(count(['games', 'games']) > count([]));

  for (const [id, clip] of Object.entries(CLIPS)) {
    const length = clip.reduce((n, [ms]) => n + ms, 0);
    assert.ok(length >= 1800 && length <= 4500, `${id}: ${length}`);
    for (const [, pose] of clip) {
      const { prop, head } = pose as Partial<Pose>;
      assert.ok(!prop || ICONS[prop], id);
      assert.ok(!head || id === 'nap' || id === 'tle', `${id}: the head only goes down for a nap or a TLE`);
    }
  }
  let busy = 0;
  const starts: number[] = [];
  const quiet = (t: number) => JSON.stringify(poseAt(t, 'normal')) === JSON.stringify(poseAt(t, 'normal', null, ['drink']));
  for (let t = 0, was = true; t < 600000; t += 100) {
    const q = quiet(t);
    if (!q) busy++;
    if (was && !q && t - (starts.at(-1) ?? -5000) >= 4000) starts.push(t);
    was = q;
  }
  assert.ok(busy / 6000 > 0.2 && busy / 6000 < 0.45, `${busy / 60}% busy`);
  assert.equal(starts.length, 60);
});

test('contest reactions follow the verdict alone; the screen says nothing while judging', () => {
  const run = (...solved: boolean[]) => ({ progress: [{ solved }] }) as never;
  const to = (events: object[], r = run(true, false)) => reactionTo(r, events as never);
  assert.equal(to([{ kind: 'ac', problem: 0 }]), 'fist');
  assert.equal(to([{ kind: 'wait' }, { kind: 'ac', problem: 0 }, { kind: 'event' }], run(true, true)), 'cheer');
  assert.equal(to([{ kind: 'wa' }]), 'wa');
  assert.equal(to([{ kind: 'tle' }]), 'tle');
  assert.deepEqual([to([{ kind: 'hack', points: 7 }]), to([{ kind: 'hack', points: 0 }])], ['smirk', 'whistle']);
  assert.deepEqual([to([{ kind: 'stuck' }]), to([{ kind: 'debugfail' }]), to([])], ['stuck', 'stuck', null]);
  assert.deepEqual([to([{ kind: 'draft' }]), to([{ kind: 'repair' }]), to([{ kind: 'test', mismatch: false }])], ['written', 'found', 'stuck']);
  const tested = (status: string) => to([{ kind: 'test', problem: 0, mismatch: true }], { progress: [{ status }] } as never);
  assert.deepEqual([tested('idle'), tested('wa')], ['bug', 'found']);
  const nervous = CLIPS.nervous.reduce((n, [ms]) => n + ms, 0);
  assert.ok(nervous >= 3200, 'lasts as long as judging can');
  for (const show of ['write', 'judge', 'test', 'tle'] as const) {
    const at = (ms: number) => JSON.stringify(screenPicture({ w: 24, h: 13, show }, ms));
    assert.ok(new Set([0, 200, 400, 600, 5000].map(at)).size > 2, show);
  }
});

test('the weather moves and stays inside the window', () => {
  assert.equal(weatherOf(3, 8, true), 'typhoon');
  assert.equal(weatherOf(24, 1, false), 'cloudy');
  assert.equal(weatherOf(12, 10, false), 'leaves');
  for (const weather of ['sunny', 'cloudy', 'leaves', 'rain', 'typhoon'] as const) {
    const at = (frame: number) => JSON.stringify(skyPicture({ x: 5, y: 5, w: 34, h: 21, weather }, frame));
    assert.ok(new Set(Array.from({ length: 40 }, (_, i) => at(i))).size > 4, weather);
  }
});

test('the look: only for show, follows the background when it is missing or unknown', () => {
  const look = { head: 'curly', outfit: 'hoodie' } as const;
  const plain = newGame({ seed: 3, backgroundId: 'cram_kid' });
  const dressed = newGame({ seed: 3, backgroundId: 'cram_kid', look });
  assert.ok(!('look' in plain.player));
  assert.deepEqual(lookOf(plain.player), { head: 'bangs', outfit: 'yellow' });
  assert.deepEqual(lookOf(dressed.player), look);
  assert.deepEqual({ ...dressed, player: { ...dressed.player, look: undefined } }, { ...plain, player: { ...plain.player, look: undefined } });
  assert.deepEqual(lookOf({ backgroundId: 'science_class', look: { head: 'nope', outfit: 'hoodie' } as never }), { head: 'black', outfit: 'coat' });
  for (const bad of [null, undefined, 'x', {}, { head: 'curly' }]) assert.equal(readLook(bad), null);
  for (let i = 0; i < 50; i++) {
    const r = randomLook(look);
    assert.ok(readLook(r) && r.head !== look.head && r.outfit !== look.outfit);
  }
});

test('stat changes: nothing moved shows 0, and skills never seem to drop', () => {
  const p = newGame({ seed: 1 }).player;
  Object.assign(p, { speed: 12.46, grades: 70.49, energy: 50.5 });
  p.skills.greedy = 12.46; // stored as 12.5
  const { delta } = shownStats(p, statsSnapshot(p));
  const all = Object.values({ ...delta, ...delta.skills }).filter((x) => typeof x === 'number');
  assert.ok(all.every((d) => d === 0), JSON.stringify(delta));
  assert.deepEqual(shownStats(p, null).delta, {});
  const s = newGame({ seed: 8, backgroundId: 'early_coder' });
  while (!s.ending) {
    const before = (s.log.at(-1)?.stats ?? s.startStats)!;
    advanceWeek(s, autoPlan(s, 'grinder'));
    const { now, delta: d } = shownStats(s.player, before);
    for (const [id, x] of Object.entries(d.skills!) as [TopicId, number][]) {
      assert.ok(x >= 0, `week ${s.week}: ${id} ${x}`);
      assert.equal(Math.round(now.skills[id]) - Math.round(before.skills[id]), x);
    }
  }
});

test('the rating line changes colour exactly where it crosses a threshold', () => {
  const runs = titleRuns([1100, 1300, 1300, 1500, 1150]);
  assert.deepEqual(runs.map((r) => TITLES[r.title].name), ['Newbie', 'Pupil', 'Specialist', 'Pupil', 'Newbie']);
  assert.deepEqual(runs[0].pts, [[0, 1100], [0.5, 1200]]);
  for (let i = 1; i < runs.length; i++) assert.deepEqual(runs[i].pts[0], runs[i - 1].pts.at(-1), 'no gap in the line');
  for (const { title, pts } of runs) for (const [, r] of pts) assert.ok(r >= TITLES[title].min && r <= TITLES[title + 1].min);
  assert.deepEqual(titleRuns([1200, 1300, 1200, 1100]).map((r) => TITLES[r.title].name), ['Pupil', 'Newbie']);
  assert.equal(titleRuns([1500, 1500]).length, 1);
});

test('the bars of the results: at or above a line exactly when you got what it is for', () => {
  const seen: Record<string, number> = {};
  const check = (id: ContestId, r: Pick<FinalizedResult, 'score' | 'maxScore' | 'cutoff' | 'selection' | 'award' | 'qualified'>, totals: number[]) => {
    const def = CONTESTS[id];
    const bar = scoreBar(def, r, totals);
    for (const { kind, score } of bar.lines) {
      assert.ok(score >= 0 && score <= bar.max);
      const tiers = def.awards.map((a) => a.tier);
      const got = kind === 'cutoff' ? !!r.qualified : !!r.award && tiers.indexOf(r.award.tier) <= tiers.indexOf(kind);
      if (bar.score > 0 && bar.score !== score) assert.equal(bar.score > score, got, `${id} ${kind}`);
      else if (bar.score > 0 && !bar.weighted) assert.ok(got);
      seen[`${id} ${kind} ${got}`] = 1;
    }
    return bar.lines.map((x) => x.kind).join();
  };
  for (let score = 0; score <= 300; score += 7) {
    const totals = Array.from({ length: 299 }, (_, i) => (i * 37) % 280);
    for (const id of ['apio', 'ioi'] as const) assert.equal(check(id, rankContest(CONTESTS[id], score, totals, 300), totals), 'gold,silver,bronze');
    for (const id of ['regional', 'nhspc'] as const) assert.equal(check(id, rankContest(CONTESTS[id], score, totals, 300), totals), 'cutoff');
    assert.equal(check('ioicamp', rankContest(CONTESTS.ioicamp, score, totals, 300), totals), '');
  }
  for (const id of ['apio gold', 'ioi bronze', 'regional cutoff', 'nhspc cutoff']) assert.ok(seen[`${id} true`] && seen[`${id} false`], id);
  // the 複選 goes by its own score
  for (let seed = 1; seed <= 12; seed++) {
    const g = newGame({ seed });
    for (const k of Object.keys(g.player.skills) as TopicId[]) g.player.skills[k] = 20 + seed * 5;
    while (!g.ending) advanceWeek(g, autoPlan(g));
    for (const r of g.results as unknown as FinalizedResult[]) if (r.selection?.stage === 'prelim') check('toi1', r, []);
  }
  assert.ok(seen['toi1 cutoff true'] && seen['toi1 cutoff false']);
  assert.deepEqual([[1, 101], [101, 101], [51, 101], [1, 1]].map(([rank, fieldSize]) => placeAt({ rank, fieldSize })), [100, 0, 50, 0]);
});

test('the queue: everyone else has another head, and you end up inside', () => {
  for (const head of HEAD_IDS) {
    const q = queueScene('regional', { head, outfit: 'coat' });
    assert.equal(q.people.filter((p) => p.you).length, 1);
    const you = q.people.find((p) => p.you)!;
    assert.ok(you.x + ORIGIN.x > 0 && you.x + ORIGIN.x + WALK >= 122);
    assert.ok(q.people.at(-1)!.x + ORIGIN.x + WALK <= 0, 'it does not end while you see it');
  }
});

test('a new certificate comes to the wall by itself, and stays where it was put', () => {
  const p = newGame({ seed: 1 }).player;
  const room = (place: 'class' | 'home' | 'camp', newAward?: boolean) => roomScene(p, { place, week: 5, month: 9, newAward });
  assert.equal(room('class', true).arrival, undefined, 'nothing without an award');
  p.awards.push({ contestId: 'nhspc', year: 1, tier: 'gold', zh: '', en: '' } as never);
  for (const place of ['class', 'home'] as const) {
    assert.equal(room(place).arrival, undefined);
    assert.equal(room(place, true).arrival!.how, 'slap');
    assert.notDeepEqual(room(place, true).back, room(place).back);
  }
  assert.equal(room('camp', true).arrival, undefined);
  assert.equal(picture('rank_up', p).arrival!.how, 'rise');
});

test('the start screen: things move, the computer room stays lit, and lights go on and off', () => {
  const { far, near } = titleScene();
  assert.ok(far.paths.length && near.paths.length);
  assert.notDeepEqual(titleClouds(0), titleClouds(200));
  let lit = 0;
  for (let frame = 0; frame < 3000; frame += 7) {
    assert.ok(titleLife(frame).paths.some(([fill]) => fill === '#9df0c0'));
    lit += Number(isLit(1, 3, frame));
  }
  assert.ok(lit > 10 && lit < 300, String(lit));
});
