// 重補修 on the week screen: a make-up week is tagged next to 放假中 and has
// fewer slots; a break week away at 國培 is not.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { weekInfo } from '../../src/core/calendar.ts';
import { MAKE_UP_WEEKS } from '../../src/core/game.ts';
import { MAKE_UP_SLOTS } from '../../src/core/game/schedule.ts';
import { $$, load, store } from './harness.ts';
import { gameAt } from './play.ts';

beforeEach(() => store.clear());

const tags = () => $$('header .tag').map((t) => t.textContent);

test('a 重補修 week is tagged next to 放假中 and has MAKE_UP_SLOTS slots', () => {
  const g = gameAt(47);
  g.player.flags.makeUpWeeks = MAKE_UP_WEEKS;
  load(g);
  assert.deepEqual(tags(), ['放假中', '重補修']);
  assert.equal($$('.slots button').length, MAKE_UP_SLOTS);
});

test('no 重補修 tag on a plain break week or one away at 國培', () => {
  load(gameAt(47));
  assert.deepEqual(tags(), ['放假中']);
  const g = gameAt(47);
  g.player.flags.makeUpWeeks = MAKE_UP_WEEKS;
  g.player.qualifications.push(`ioi@${weekInfo(47).year}`);
  load(g);
  assert.deepEqual(tags(), ['放假中']);
  assert.equal($$('.slots button').length, 6);
});
