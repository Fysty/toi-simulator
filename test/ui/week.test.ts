// The start and week screens: saves, the remembered plan, keyboard, animation.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo } from '../../src/core/calendar.ts';
import { slotsFor } from '../../src/core/game.ts';
import { TOPICS } from '../../src/data/topics.ts';
import { moodOf, poseAt } from '../../src/ui/pixel/actor.ts';
import { $, $$, button, click, closeCards, has, key, load, pointer, root, SAVE, saved, sleep, store, text } from './harness.ts';
import { gameAt } from './play.ts';

const PLAN = 'toi-sim-plan-v1';
const BACKUP = 'toi-sim-save-backup';
const DEFAULT_PLAN = ['judge', 'judge', 'virtual', 'rest', 'book', 'rest'];
const prefs = () => JSON.parse(store.getItem(PLAN)!);
beforeEach(() => store.clear());

/** The planned activities, by the colours and names on the slot row. */
const names = Object.fromEntries((await import('../../src/core/activities.ts').then((m) => Object.entries(m.ACTIVITIES))).map(([id, a]) => [a.zh, id]));
const plan = () => $$('.slots button').map((b) => names[b.lastElementChild!.textContent]);
const slot = () => $$('.slots button').findIndex((b) => b.getAttribute('aria-pressed') === 'true');
const setSlot = (i: number, activity: string) => { click(`slot:${i}`); click(`pick:${activity}`); };
const weekWith = (slots: number, from = 0) => { let week = from; while (slotsFor({ week }) !== slots) week++; return week; };

test('a save that cannot be read is backed up once, and a new game starts', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const broken = '{"version":1,"pendingContest":5}';
  store.setItem(SAVE, broken);
  load();
  assert.ok(has('start'));
  assert.equal(store.getItem(BACKUP), broken);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0].arguments[0]), /migration 1 → 2 failed.*a copy was kept/);

  store.removeItem(BACKUP);
  const proto = Object.getPrototypeOf(store);
  const { setItem } = proto;
  t.mock.method(proto, 'setItem', function (this: Storage, k: string, v: string) {
    if (k === BACKUP) throw new Error('QuotaExceededError');
    setItem.call(this, k, v);
  });
  load();
  assert.ok(has('start'));
  assert.match(String(warn.mock.calls[1].arguments[0]), /backup could not be kept \(QuotaExceededError\)/);
});

test('starting a game: name, background and seed; remembered for the next one', () => {
  load(null);
  const type = (id: string, value: string) => {
    const input = $(`#${id}`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  };
  assert.equal(($('#name') as HTMLInputElement).value, '小明');
  type('name', '阿<b>明');
  type('seed', '4711');
  click('background:science_class');
  assert.equal(($('#name') as HTMLInputElement).value, '阿<b>明');
  assert.equal(($('#seed') as HTMLInputElement).value, '4711');
  key('Enter', { on: $('#name')! });
  assert.ok(has('start'), 'Enter in a field starts nothing');
  key('Enter');
  key('Escape'); // the opening
  assert.deepEqual([saved().player.name, saved().player.backgroundId, saved().seed], ['阿<b>明', 'science_class', 4711]);
  assert.equal(text('h1'), '阿<b>明');
  assert.deepEqual(plan(), DEFAULT_PLAN.slice(0, slotsFor(saved())));
  setSlot(0, 'games');
  click('reset');
  assert.equal(($('#name') as HTMLInputElement).value, '阿<b>明');
  assert.equal(button('background:science_class')!.getAttribute('aria-pressed'), 'true');
  key('Enter');
  click('introSkip');
  assert.equal(plan()[0], 'games');
});

test('the look is picked apart from the background, saved with the game and remembered', () => {
  load(null);
  const picked = () => $$('button[data-action][aria-pressed="true"]').map((b) => b.dataset.action).filter((x) => !['anim'].includes(x!));
  assert.deepEqual(picked(), ['head:brown', 'outfit:green_uniform', 'background:ordinary']);
  click('head:curly');
  click('outfit:hoodie');
  click('background:cram_kid');
  assert.deepEqual(picked(), ['head:curly', 'outfit:hoodie', 'background:cram_kid']);
  load(); // the page again, before starting
  assert.deepEqual(prefs().look, { head: 'curly', outfit: 'hoodie' });
  assert.equal(picked()[0], 'head:curly');
  click('start');
  click('introSkip');
  assert.deepEqual(saved().player.look, { head: 'curly', outfit: 'hoodie' });
  click('reset');
  click('randomLook');
  assert.ok(!picked().includes('head:curly') && !picked().includes('outfit:hoodie'));
  store.setItem(PLAN, '{"look":{"head":"gone","outfit":"hoodie"}}');
  load();
  assert.equal(picked()[0], 'head:brown');
});

test('planning with the mouse and the keyboard', () => {
  load(gameAt(0));
  setSlot(0, 'games');
  assert.equal(plan()[0], 'games');
  assert.equal(prefs().plans[plan().length][0], 'games');
  assert.equal(slot(), 1, 'on to the next slot');
  key('1');
  assert.equal(slot(), 0);
  key('ArrowRight');
  assert.notEqual(plan()[0], 'games');
  key('ArrowLeft');
  assert.equal(plan()[0], 'games');
  const { selectedIndex } = $('select') as HTMLSelectElement;
  key('ArrowRight', { on: $('select')! });
  assert.equal(plan()[0], 'games', 'arrows in the topic list are its own');
  assert.equal(($('select') as HTMLSelectElement).selectedIndex, selectedIndex);

  // The focus topic: skill list, drop-down, Shift + arrows (wrapping).
  click('focus:graph');
  assert.equal(prefs().focus, 'graph');
  assert.equal(button('focus:graph')!.getAttribute('aria-pressed'), 'true');
  const select = $('select') as HTMLSelectElement;
  assert.equal(select.value, 'graph');
  select.value = TOPICS[0].id;
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(prefs().focus, TOPICS[0].id);
  key('ArrowUp', { shiftKey: true });
  assert.equal(prefs().focus, TOPICS.at(-1)!.id);
  key('ArrowDown', { shiftKey: true });
  assert.equal(prefs().focus, TOPICS[0].id);
  assert.equal(plan()[0], 'games');
});

test('實作 is a general skill next to speed and debugging, not a focus topic', () => {
  store.setItem(PLAN, JSON.stringify({ plans: {}, focus: 'impl' })); // remembered from when 實作 was a topic
  const game = gameAt(0);
  game.player.impl = 37;
  load(game);
  const select = $('select') as HTMLSelectElement;
  assert.equal(select.value, TOPICS[0].id, 'an old focus falls back to the default');
  assert.ok(![...select.options].some((o) => o.value === 'impl' || o.textContent === '實作'));
  assert.equal(button('focus:impl'), null);
  assert.deepEqual($$('[data-action^="focus:"]').map((b) => b.dataset.action), TOPICS.map((t) => `focus:${t.id}`));
  const general = $$('.skills > div').map((d) => d.textContent);
  assert.equal(general.length, 3);
  assert.match(general[0], /實作.*37/);
  assert.match(general[1], /手速/);
  assert.match(general[2], /除錯/);
});

test('up and down move by a row of the activity grid', (t) => {
  load(gameAt(0));
  // jsdom has no layout: five in a row.
  const ids = $$('[data-activity]').map((b) => b.dataset.activity!);
  t.mock.getter(window.HTMLElement.prototype, 'offsetTop', function (this: HTMLElement) { return Math.floor(ids.indexOf(this.dataset.activity!) / 5); });
  setSlot(0, ids[6]);
  key('1');
  key('ArrowUp');
  assert.equal(plan()[0], ids[1]);
  key('ArrowUp');
  assert.equal(plan()[0], ids[1], 'stops at the edge');
  key('ArrowDown');
  assert.equal(plan()[0], ids[6]);
});

test('plans are remembered by slot count; what is not open shows as rest', () => {
  load(gameAt(weekWith(6)));
  setSlot(0, 'games');
  const school = gameAt(weekWith(4, 5));
  load(school);
  assert.deepEqual(plan(), DEFAULT_PLAN.slice(0, 4));
  setSlot(0, 'book');
  const p = prefs();
  p.plans[4][1] = 'project'; // science class only
  store.setItem(PLAN, JSON.stringify(p));
  load();
  assert.deepEqual(plan().slice(0, 2), ['book', 'rest']);
  setSlot(2, 'club');
  assert.equal(prefs().plans[4][1], 'project');
  load(gameAt(weekWith(6)));
  assert.equal(plan()[0], 'games');
  for (const junk of ['{oops', '"x"', '{"plans":{"4":["zzz",42,null]},"focus":"nope"}', '{"plans":[1,2]}']) {
    store.setItem(PLAN, junk);
    load(school);
    assert.deepEqual(plan(), DEFAULT_PLAN.slice(0, 4), junk);
    assert.equal(($('select') as HTMLSelectElement).value, TOPICS[0].id);
  }
});

test('drawer, help, language and other keys', () => {
  load(gameAt(0));
  key('g');
  assert.ok($('.drawer'));
  key('Enter');
  assert.equal(saved().week, 0, 'no week is played behind a drawer');
  key('Escape');
  assert.ok(!$('.drawer'));
  key('l');
  assert.match(text(), /Play the week/);
  key('L');
  assert.match(text(), /過完這週/);
  key('?');
  assert.match(text('.help'), /快捷鍵.*紀錄/s);
  key('Escape');
  assert.ok(!$('.help'));
  click('timetable');
  assert.ok(!$('.noTimetable'));
  assert.match(text('.breaks'), /暑假到 8\/30.*寒假/s);
  key('Enter', { ctrlKey: true });
  key('Enter', { repeat: true });
  assert.equal(saved().week, 0);
  key('Enter');
  assert.equal(saved().week, 1);
});

test('after a mouse click Enter is still the shortcut, not another click', () => {
  load(gameAt(0));
  const b = button('slot:2')!;
  b.focus();
  Object.assign(b, { matches: () => false }); // focused by the mouse, so not :focus-visible
  b.click();
  assert.equal(document.activeElement, document.body);
  key('Enter');
  assert.equal(saved().week, 1);
});

test('new messages are written in once', () => {
  load(gameAt(0));
  key('Enter');
  assert.ok($('.msg.new'));
  closeCards();
  for (const k of ['g', 'Escape', 'h', 'Escape', '1']) {
    key(k);
    assert.ok(!$('.msg.new'), `written again after ${k}`);
  }
});

test('the week animation: saved at once, the old week stays until it is over', async () => {
  store.setItem('toi-sim-anim', 'on');
  load(gameAt(0, { seed: 5 }));
  const shown = () => /第 (\d+) \/ 156 週/.exec(text())![1];
  click('next');
  assert.ok(saved().week === 1 && shown() === '1' && $('.playing'), 'the click that starts it does not skip it');
  key('Enter', { repeat: true });
  assert.equal(shown(), '1');
  button('history')!.click();
  assert.ok(shown() === '2' && saved().week === 1 && !has('historyBack'), 'a click only skips it');
  closeCards();
  key('Enter');
  key('x');
  assert.ok(shown() === '3' && saved().week === 2);
  closeCards();
  key('Enter');
  await sleep(1200);
  assert.ok(shown() === '4' && saved().week === 3 && !$('.playing'));
  closeCards();
  click('anim');
  assert.equal(store.getItem('toi-sim-anim'), 'off');
  key('Enter');
  assert.equal(shown(), '5');
  assert.ok(!root.querySelector('.anim'));
});

test('the character moves even with animations off, but not when the system asks for less motion', async (t) => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const actor = () => $('[data-actor]')!.innerHTML;
  load(gameAt(3));
  const mood = moodOf(saved().player);
  let later = 0; // when the face has changed
  const pose = (at: number) => JSON.stringify(poseAt(at, mood)); // its habits start after 1.5 s
  while (pose(later) === pose(0)) later += 200;
  assert.ok(later < 1500);
  const [still, room] = [actor(), $('.room g path')];
  now = later;
  await sleep(250);
  assert.notEqual(actor(), still);
  assert.equal($('.room g path'), room, 'the room is not drawn again');
  now = 0;
  await sleep(250);
  assert.equal(actor(), still);

  Object.assign(globalThis, { matchMedia: () => ({ matches: true }) });
  t.after(() => Reflect.deleteProperty(globalThis, 'matchMedia'));
  load();
  const calm = actor();
  now = later;
  await sleep(250);
  assert.equal(actor(), calm);
  // The week the player waits for is acted out all the same, if they turned 動畫 on.
  click('anim');
  click('next');
  assert.notEqual(actor(), calm);
  key('x');
  click('anim');
});

test('the description follows the mouse over the activities, else it is the picked one', async () => {
  load(gameAt(3));
  setSlot(0, 'book');
  click('slot:0'); // a pick goes on to the next slot
  const about = () => names[$('.description strong')!.textContent];
  const point = async (id: string, type?: string) => { pointer('pointerover', button(`pick:${id}`)!.querySelector('span')!, type); await sleep(10); };
  assert.equal(about(), 'book');
  await point('games');
  assert.equal(about(), 'games');
  assert.equal(plan()[0], 'book', 'pointing picks nothing');
  pointer('pointerleave', $('.activities')!);
  await sleep(10);
  assert.equal(about(), 'book');
  await point('games', 'touch');
  assert.equal(about(), 'book', 'touching is not pointing');
  await point('games');
  click('pick:games');
  assert.equal(slot(), 1);
  assert.equal(about(), 'games', 'still under the mouse');
  key('ArrowRight');
  await sleep(10);
  assert.equal(about(), plan()[slot()], 'a pick by keyboard shows, though the mouse is still there');
});

test('small animations: a pick hops into its slot, a finished week moves the numbers once', async () => {
  load(gameAt(3));
  click('pick:games');
  assert.ok(!$('.slots .hop'), 'not with animations off');
  click('anim');
  click('slot:0');
  click('pick:book');
  const hopping = () => $$('.slots button').map((b) => !!b.querySelector('.hop'));
  assert.deepEqual(hopping().slice(0, 2), [true, false]);
  const icon = $('.slots .hop');
  click('focus:dp');
  assert.equal($('.slots .hop'), icon, 'it does not hop again');
  click('slot:0');
  key('ArrowRight');
  assert.ok(hopping()[0] && $('.slots .hop') !== icon);

  for (let week = 0; week < 12; week++) {
    setSlot(0, 'virtual');
    key('Enter');
    key('Enter'); // skip
    if (has('card')) {
      assert.ok(!$('.news'), 'the numbers wait behind the card');
      closeCards();
    }
    assert.ok($('.you.news'));
    assert.ok(!$('.slots .hop'));
    const bars = $$('.you .stat').map((x) => {
      const { width } = x.querySelector<HTMLElement>('.bar i')!.style;
      const from = x.querySelector<HTMLElement>('.bar i')!.style.getPropertyValue('--from');
      return [parseFloat(width) - parseFloat(from), Number(x.querySelector('em')!.textContent.replace('−', '-') || 0)];
    });
    for (const [grown, delta] of bars) assert.ok(Math.abs(grown - delta) <= 1, `${grown} ${delta}`);
    if (has('enter')) break;
  }
  await sleep(750);
  const p = saved().player;
  assert.equal($('.rating strong')!.textContent, String(p.rating), 'the count ends at the rating');
  key('g');
  assert.ok(!$('.news'), 'only once');
});

test('burned out: the colours go while the card is up', () => {
  store.setItem('toi-sim-anim', 'on');
  let seen = false;
  for (let seed = 1; seed < 10 && !seen; seed++) {
    const g = gameAt(20, { seed });
    g.player.stress = 99;
    g.player.energy = 5;
    load(g);
    for (let i = 0; i < 4; i++) setSlot(i, 'judge');
    key('Enter');
    key('Enter');
    while (has('card')) {
      const burnt = text('[role="dialog"]').includes('燃燒殆盡');
      assert.equal(!!$('.drained'), burnt);
      seen ||= burnt;
      key('Enter');
    }
    assert.ok(!$('.drained'));
  }
  assert.ok(seen);
  click('anim');
});

test('a new place slides in, once, after the cards', () => {
  store.setItem('toi-sim-anim', 'on');
  const week = Array.from({ length: 60 }, (_, w) => w).find((w) => w > 10 && !weekInfo(w).vacation && weekInfo(w + 1).vacation)!;
  load(gameAt(week - 1));
  const play = () => {
    key('Enter');
    key('Enter');
    while (has('card')) {
      assert.ok(!$('.sliding'));
      key('Enter');
    }
  };
  play();
  assert.ok(!$('.page'), 'still at school');
  play();
  assert.ok($('.page.sliding'), 'the holidays begin');
  key('g');
  assert.ok(!$('.page'), 'only once');
  key('Escape');
  click('anim');
  play();
  assert.ok(!$('.page'));
});

test('a new activity is marked until it is picked', () => {
  store.setItem('toi-sim-anim', 'on');
  let seen = false;
  for (let seed = 1; seed < 40 && !seen; seed++) {
    const g = gameAt(30, { seed });
    g.player.motivation = 95;
    g.player.impl = 40;
    load(g);
    assert.ok(!has('pick:training') && !$('.badge'));
    for (let week = 0; week < 6 && !seen && has('next'); week++) {
      key('Enter');
      key('Enter');
      closeCards();
      seen = has('pick:training');
    }
  }
  assert.ok(seen);
  assert.equal(button('pick:training')!.querySelector('.badge')!.textContent, '新');
  assert.equal($$('.badge').length, 1);
  click('pick:games');
  assert.ok($('.badge'));
  click('pick:training');
  assert.ok(!$('.badge'));
});

test('a skill that goes past 20 lights up', () => {
  const before = gameAt(4, { skill: 19 });
  before.player.impl = 19.4; // a general skill, not a topic
  load(before);
  for (let i = 0; i < 4; i++) setSlot(i, 'judge');
  click('focus:dp');
  click('next');
  closeCards();
  const after = saved().player.skills;
  assert.ok(Math.round(after.dp) >= 20);
  for (const [id, v] of Object.entries(after)) assert.equal(button(`focus:${id}`)!.classList.contains('reached'), Math.round(v) >= 20, id);
  assert.ok(Math.round(saved().player.impl) >= 20);
  assert.ok($$('.skills > div')[0].classList.contains('reached'), '實作');
});

test('About shows the version, on the start and week screens; the keys do nothing behind it', () => {
  load(null);
  click('about:true');
  assert.match(text('.about'), /版本：testing build/, 'CI did not build it');
  key('Enter');
  assert.ok(has('start'), 'no game starts behind it');
  click('about:false');
  assert.ok(!$('.about'));

  load(gameAt(3));
  click('about:true');
  key('Enter');
  assert.equal(saved().week, 3, 'no week is played behind it');
  key('Escape');
  assert.ok(!$('.about'));
});
