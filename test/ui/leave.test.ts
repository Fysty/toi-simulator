// 請公假 on the week screen: when it can be asked, what it gives, and that the
// parents' type never shows.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo } from '../../src/core/calendar.ts';
import { requestLeave, slotsFor } from '../../src/core/game.ts';
import type { GameState } from '../../src/core/types.ts';
import { $, $$, button, click, closeCards, key, load, root, saved, store, text } from './harness.ts';
import { gameAt, weekOf } from './play.ts';

beforeEach(() => store.clear());

const weekWith = (slots: number, from = 0) => { let week = from; while (slotsFor({ week, leave: null }) !== slots) week++; return week; };
/** A school week whose next week is a school week too. */
const school = () => { let w = weekWith(4, 5); while (slotsFor({ week: w + 1, leave: null }) !== 4) w = weekWith(4, w + 1); return w; };
const slotCount = () => $$('.slots button').length;
const note = () => $('[data-leave]')!;

function game(week: number, favour: number, seed = 99): GameState {
  const g = gameAt(week, { seed });
  g.player.favour = { teacher: favour, parents: favour };
  return g;
}
/** A game on a school week whose request comes out `granted`, found by asking a copy. */
function gameWhere(granted: boolean): GameState {
  for (let seed = 1; seed < 500; seed++) {
    const g = game(school(), 100, seed);
    if (requestLeave(structuredClone(g)).granted === granted) return g;
  }
  throw new Error(`no seed where leave is ${granted ? 'granted' : 'refused'}`);
}

test('no 公假 in a vacation week or without enough 好感', () => {
  load(game(weekWith(6), 100));
  assert.ok(button('leave')!.disabled);
  assert.equal(note().dataset.leave, 'off');
  assert.match(note().textContent, /放假中/);
  key('p');
  assert.equal(saved().leave ?? null, null);

  load(game(school(), 0));
  assert.ok(button('leave')!.disabled);
  assert.match(note().textContent, /老師和家長的好感不夠/);
  key('l');
  assert.match(note().textContent, /do not back you enough/);
});

test('in a camp week or while burned out the note says why', () => {
  const camp = game(weekOf('toi1'), 100);
  camp.player.qualifications.push(`toi1@${weekInfo(camp.week).year}`);
  load(camp);
  assert.ok(button('leave')!.disabled);
  assert.equal(note().dataset.leave, 'off');
  assert.match(note().textContent, /這週本來就不用上課/);
  key('l');
  assert.match(note().textContent, /No school for you this week/);

  const tired = game(school(), 100);
  tired.player.flags.burnout = 1;
  load(tired);
  assert.ok(button('leave')!.disabled);
  assert.match(note().textContent, /Rest first/, 'the language from before');
  key('l');
  assert.match(note().textContent, /先休息吧/);
  assert.doesNotMatch(note().textContent, /好感/);
});

test('with enough 好感 on a school week the button is on, with a feeling for the chance', () => {
  load(game(school(), 100));
  assert.ok(!button('leave')!.disabled);
  assert.equal(note().dataset.leave, 'open');
  assert.match(note().textContent, /感覺：(穩|應該可以|有機會|很難|沒頭緒)$/);
  assert.doesNotMatch(note().textContent, /\d/, 'a feeling, not a number');
});

test('granted: 6 slots this week, saved; 4 again the next week', () => {
  const g = gameWhere(true);
  load(g);
  assert.equal(slotCount(), 4);
  click('leave');
  assert.deepEqual(saved().leave, { week: g.week, granted: true });
  assert.equal(slotCount(), 6);
  assert.equal($$('.slots .gained').length, 2, 'the new ones pop in');
  assert.equal($$('.grid .gained').length, 2);
  assert.equal($$('.grid button').length, 6, 'the timetable shows them too');
  assert.match(note().textContent, /公假准了/);
  assert.ok(button('leave')!.disabled, 'once a week');
  load();
  assert.equal(slotCount(), 6, 'kept on reload');
  assert.ok(!$('.gained'), 'only once');
  key('6');
  key('Enter');
  closeCards();
  assert.equal(saved().week, g.week + 1);
  assert.equal(slotCount(), 4);
  assert.equal(note().dataset.leave, 'open');
});

test('好感 shows what it lost, for a week and right after asking', () => {
  const row = (label: string) => $$('.you > .stat').find((r) => r.textContent.includes(label))!;
  const change = (label: string) => row(label).querySelector('em')!.textContent;
  for (const granted of [true, false]) {
    const g = gameWhere(granted);
    g.startStats!.favour = { teacher: 100, parents: 100 };
    load(g);
    click('anim');
    click('leave');
    assert.deepEqual([change('老師好感'), change('家長好感')], granted ? ['−3', '−1'] : ['−6', '−3']);
    assert.deepEqual($$('.stat.news'), [row('老師好感'), row('家長好感')], 'only these two move');
    click('slot:0');
    assert.ok(!$('.stat.news'), 'only once');
    click('anim');
  }

  const g = game(school(), 63);
  g.startStats!.favour = { ...g.player.favour };
  load(g);
  click('pick:club');
  key('Enter');
  closeCards();
  const { log } = saved();
  const d = Math.round(log.at(-1)!.stats!.favour!.teacher) - 63;
  assert.ok(d !== 0);
  assert.equal(change('老師好感'), `${d > 0 ? '+' : '−'}${Math.abs(d)}`);
});

test('refused, by the keyboard: school as usual, and no second try', () => {
  const g = gameWhere(false);
  load(g);
  key('P');
  assert.deepEqual(saved().leave, { week: g.week, granted: false });
  assert.equal(slotCount(), 4);
  assert.ok(!$('.gained'));
  assert.match(note().textContent, /公假沒有准/);
  assert.ok(button('leave')!.disabled);
  key('p');
  assert.deepEqual(saved().leave, { week: g.week, granted: false });
});

test('好感 is on the player panel; the parents\' type never is', () => {
  for (const parents of ['strict', 'handsOff', 'warming'] as const) {
    const g = game(school(), 63);
    g.player.favour = { teacher: 71, parents: 38 };
    g.player.parents = parents;
    load(g);
    const rows = $$('.you > .stat').map((r) => r.textContent);
    assert.ok(rows.some((r) => /老師好感.*71/.test(r)));
    assert.ok(rows.some((r) => /家長好感.*38/.test(r)));
    for (const lang of ['zh', 'en']) {
      for (const word of ['strict', 'handsOff', 'hands-off', 'warming', '嚴格', '完全不管', '放寬']) {
        assert.ok(!root.innerHTML.includes(word), `${lang}: "${word}" shows`);
      }
      key('?');
      assert.ok(!root.innerHTML.includes(parents));
      key('Escape');
      key('l');
    }
    assert.match(text(), /過完這週/);
  }
});
