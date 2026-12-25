// A whole game on the page, contests by hand and auto-played in turn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { $, $$, browser, button, click, enabled, has, load, saved, text } from './harness.ts';
import { checkTable, checkUnread, gameAt, isLive, leaveTimeOver, tickOne } from './play.ts';

const seen = { byHand: 0, auto: 0, dayBreaks: 0, timeOvers: 0, singleReads: 0, bulkReads: 0, sets: 0, rethinks: 0, unread: 0, gaps: 0, reviews: 0 };

/** One action, varied by the step number so that everything gets used. */
function step(n: number) {
  seen.unread += checkUnread();
  checkTable();
  assert.equal($$('.verdict').length, 1);
  const single = enabled('contest:read:')[0];
  if (single && (n === 0 || (seen.byHand % 3 === 0 && n < 6))) return click(single), seen.singleReads++;
  if (enabled().includes('contest:read')) return click('contest:read'), seen.bulkReads++;
  const stuck = $$('.chip.failed').find((b) => !(b as HTMLButtonElement).disabled);
  if (stuck && (!seen.rethinks || n % 3 === 1)) {
    const { action } = stuck.dataset;
    const i = action!.split(':')[2];
    for (const id of enabled(`contest:toggle:${i}:`)) if (button(id)!.dataset.state === 'picked' && id !== action) click(id);
    if (button(action!)!.dataset.state !== 'picked') click(action!);
    assert.match(button(`contest:attempt:${i}`)!.textContent, /換個角度再想|Rethink/);
    return click(`contest:attempt:${i}`), seen.rethinks++;
  }
  if (n % 7 === 3) return click('contest:rest');
  if (n % 5 === 2 && enabled('contest:test')[0]) {
    click(enabled('contest:test')[0]);
    const choice = enabled('contest:verify:')[0];
    if (choice) return click(choice);
    click('contest:cancelTest');
  }
  if (!enabled('contest:optimize')[0] && !enabled('contest:attempt')[0]) tickOne();
  const act = enabled('contest:optimize')[0] ?? enabled('contest:attempt')[0] ?? enabled('contest:hack')[0] ?? 'contest:end';
  const chips = enabled(`contest:toggle:${act.split(':')[2]}:`);
  if (act.startsWith('contest:attempt') && chips.length >= 2 && n % 2 === 0) {
    // Build a set by hand.
    for (const id of [chips[0], chips.at(-1)!, chips[1]]) click(id);
    if ($$('.chip[data-state="picked"]').length >= 2) seen.sets++;
    return click(enabled('contest:attempt')[0] ?? 'contest:end');
  }
  click(act);
}

function playContest() {
  if ((seen.byHand + seen.auto) % 2 === 1) {
    seen.auto++;
    return click('contest:auto');
  }
  seen.byHand++;
  for (let n = 0; !has('contest:finish'); n++) {
    assert.ok(n < 500, 'the contest does not end');
    if (has('contest:nextDay')) {
      assert.match(text(), /累計|Total/);
      click('contest:nextDay');
      assert.ok(isLive());
      seen.dayBreaks++;
    } else if (has('contest:results')) {
      leaveTimeOver();
      seen.timeOvers++;
    } else step(n);
  }
}

test('a whole game, from the first week to the ending', () => {
  // This replay sees an award and a qualification as well as the prelims.
  load(gameAt(0, { seed: 36, backgroundId: 'early_coder' }));
  for (let week = 0; !saved().ending; week++) {
    if (week === 30 || week === 90) click('lang');
    if (has('card')) click('card');
    browser.scrolledToTop = 0;
    click('next');
    const waiting = has('enter') || has('ending');
    assert.equal(browser.scrolledToTop, waiting ? 1 : 0, 'only a contest or the ending goes back to the top');
    const { apcs } = saved().player;
    assert.match(text('.apcs'), apcs ? new RegExp(`${apcs.conceptLevel}.*${apcs.implLevel}`) : /還沒考|Not taken/);
    if (!has('enter')) continue;
    // A contest waits behind its button, with the journal in view.
    assert.ok(!isLive() && !has('next') && $$('.journal article').length > 0);
    assert.match(text('.banner'), /開始了|begins/);
    click('enter');
    assert.ok(isLive() || has('contest:results'));
    playContest();
    if (/差 [\d.]+ 分晉級|short of advancing/.test(text())) seen.gaps++;
    if (/賽後檢討|Review/.test(text())) seen.reviews++;
    click('contest:finish');
    assert.deepEqual(enabled('contest:'), []);
  }
  assert.ok(has('ending') && !has('next') && $('.journal article'), 'the last week waits behind 看結局');
  if (has('card')) click('card');
  click('ending');
  assert.match(text(), /再玩一次|Play again/);
  assert.ok($$('.photos .photo svg').length > 3 && !$('.photos .waiting'));
  for (const [what, n] of Object.entries(seen)) if (!['dayBreaks', 'gaps'].includes(what)) assert.ok(n > 0, `never seen: ${what}`);
});
