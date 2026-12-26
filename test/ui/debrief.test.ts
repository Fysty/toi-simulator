import assert from 'node:assert/strict';
import test from 'node:test';
import { campWeekPreview } from '../../demo/toi-camp/paper.ts';
import { $, $$, button, click, closeCards, load, saved, store, text } from './harness.ts';
import { gameAt } from './play.ts';

function choose(i: number, index: number) {
  const select = $$('.notebook select')[i] as HTMLSelectElement;
  select.selectedIndex = index;
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
  return select.value;
}

test('the selected lesson and this week’s problems survive reloads, but never carry over to another week', () => {
  store.clear();
  load(campWeekPreview('toi1', 3, 58, true));
  assert.match(text('.lesson'), /國手回來分享/);
  assert.match(text('table'), /沒寫完/);
  click('contest:lesson:1:true');
  assert.equal(saved().player.experience, undefined);
  load();
  assert.equal(button('contest:lesson:1:true')?.getAttribute('aria-pressed'), 'true');
  click('lang');
  assert.match(text('.lesson'), /classmate/);
  click('lang');
  click('contest:finish');
  assert.equal(saved().player.experience!.days, 1);
  assert.match(text('.notebook'), /補題題單（2 題）/);
  click('pick:upsolve');
  click('pick:upsolve');
  const id = choose(0, 1);
  assert.ok(id);
  assert.equal(($$('.notebook select')[1] as HTMLSelectElement).options[1].disabled, true);
  load();
  assert.equal(($('.notebook select') as HTMLSelectElement).value, id);
  click('slot:0');
  click('pick:rest');
  assert.equal(saved().upsolves?.[0], undefined);
  assert.equal(choose(0, 1), id);
  click('next');
  assert.ok(saved().pendingContest);
  assert.ok(!saved().player.notebook!.some(q => q.id === id));
  assert.equal(saved().upsolves, undefined);
  assert.equal(saved().pendingContest!.lesson, undefined);
  closeCards();
  click('enter');
  click('contest:auto');
  assert.match(text('.lesson'), /模考講評/);
  click('contest:finish');
  assert.equal(saved().player.experience!.days, 2);
  assert.equal(($('.notebook select') as HTMLSelectElement).value, '');
});

test('the weekly camp demo keeps both lesson and notebook out of the career save', () => {
  store.clear();
  const career = gameAt(3);
  load(career, { game: campWeekPreview('toi1', 3, 58, true), restart: () => {}, weeklyPlan: ['upsolve', 'club', 'rest', 'club'] });
  click('contest:lesson:1:true');
  click('contest:finish');
  choose(0, 2);
  click('next');
  closeCards();
  click('enter');
  assert.match(text('header'), /第 2 場/);
  assert.deepEqual(saved(), career);
});
