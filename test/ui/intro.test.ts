// The opening of a new game, and the roadmap it shows.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { HEADS } from '../../src/ui/pixel/look.ts';
import { INTRO } from '../../src/ui/screens/intro/lines.ts';
import { $, $$, click, has, key, load, saved, store, text } from './harness.ts';
import { gameAt, weekOf } from './play.ts';

beforeEach(() => store.clear());

const NAME = '阿明';
function start() {
  store.setItem('toi-sim-plan-v1', JSON.stringify({ name: NAME }));
  load(null);
  click('start');
}

test('the opening: every line in order, then the game', () => {
  start();
  for (const [i, line] of INTRO.entries()) {
    assert.ok(text('.dialog').includes(line.text(NAME).zh), `line ${i}`);
    assert.equal(!!$('.name'), line.who === 'guide');
    assert.equal(!!$('.dim'), line.who === 'guide', 'the background steps back');
    assert.equal(!!$('.board'), !!line.board);
    assert.ok(has('introSkip'), 'can be skipped at any time');
    assert.ok(!has('next'));
    if (i % 2) key('Enter');
    else click('introNext');
  }
  assert.ok(has('next'));
  assert.equal(saved().week, 0, 'no week went by');
});

test('the opening shows the whole road, without a status', () => {
  start();
  while (!$('.road')) key('Enter');
  assert.deepEqual($$('[data-stop]').map((x) => x.dataset.stop), ['regional', 'nhspc', 'toiPrelim', 'toi1', 'toi2', 'apio', 'ioi']);
  assert.ok($$('[data-stop]').every((x) => !x.dataset.status));
  key('l');
  assert.match(text('.board'), /The road to the IOI/);
});

test('skipped from the first line, by button or Esc; a reload goes on with the game', () => {
  start();
  click('introSkip');
  assert.ok(has('next'));
  start();
  key('Escape');
  assert.ok(has('next'));
  start();
  load();
  assert.ok(has('next'));
});

test('the 學長 never looks like you, and has short hair', async () => {
  const { randomGuide } = await import('../../src/ui/pixel/look.ts');
  const seen = new Set<string>();
  for (let i = 0; i < 300; i++) {
    const g = randomGuide({ head: 'brown', outfit: 'hoodie' });
    assert.ok(g.head !== 'brown' && g.outfit !== 'hoodie');
    assert.ok(!['long', 'ponytail', 'bangs'].includes(HEADS[g.head].extra ?? ''));
    seen.add(g.head);
  }
  assert.ok(seen.size > 1);
});

test('the roadmap in the game: R or the button, with what is reached', () => {
  const g = gameAt(weekOf('toiPrelim') - 1, { qualified: ['nhspc@0'] });
  load(g);
  key('r');
  const status = (id: string) => $(`[data-stop="${id}"]`)!.dataset.status;
  assert.equal(status('toiPrelim'), 'ready');
  assert.equal(status('toi1'), 'locked');
  assert.match(text('[data-stop="toiPrelim"]'), /可以參加.*還有 1 週.*✓晉級全國賽.*✕APCS 實作 3 級以上/);
  key('Enter');
  assert.equal(saved().week, g.week, 'no week is played behind it');
  key('Escape');
  assert.ok(!$('.road'));
  click('drawer:roadmap');
  assert.ok($('.road'));
  key('g');
  assert.ok(!$('.road') && $('.chart, .drawer'));
});
