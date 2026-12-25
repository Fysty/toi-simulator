// The pixel art: icons, rooms, scenes and the character's looks and moves (src/ui/pixel/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../../src/core/game.ts';
import { ACTIVITIES } from '../../src/core/activities.ts';
import { RANDOM_EVENTS } from '../../src/data/events.ts';
import { BACKGROUNDS } from '../../src/data/backgrounds.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { ICONS, PALETTE, artIcon, iconPicture } from '../../src/ui/pixel/icons.ts';
import { actorPicture, drawActor, MOOD_POSE, moodOf, ORIGIN, poseAt, type Mood, type Pose } from '../../src/ui/pixel/actor.ts';
import { PixelCanvas, type Picture } from '../../src/ui/pixel/canvas.ts';
import { CLIPS, habits, type ClipId, type Place } from '../../src/ui/pixel/clips.ts';
import { roomScene } from '../../src/ui/pixel/rooms.ts';
import { contestScene, picture, portrait } from '../../src/ui/pixel/scenes.ts';
import type { Stage } from '../../src/ui/pixel/stage.ts';
import { isLit, titleClouds, titleLife, titleScene } from '../../src/ui/pixel/title.ts';
import { queueScene, WALK } from '../../src/ui/pixel/queue.ts';
import type { ActivityId } from '../../src/core/types.ts';
import { skyPicture, weatherOf } from '../../src/ui/pixel/sky.ts';
import { DEFAULT_LOOK, HEAD_IDS, lookOf, OUTFIT_IDS, randomLook, readLook } from '../../src/ui/pixel/look.ts';

const PLACES: Place[] = ['class', 'home', 'camp', 'ioi'];
const drawn = (pic: Picture | Stage) => ('paths' in pic ? pic.paths : [...pic.back.paths, ...pic.front.paths, ...actorPicture(pic.actor.look, MOOD_POSE[pic.actor.mood]).paths]).length > 1 && !/undefined|NaN/.test(JSON.stringify(pic));
const MOODS = Object.keys(MOOD_POSE) as Mood[];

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
