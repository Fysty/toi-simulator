// The 📜 紀錄 screen, from everywhere it opens, and the downloads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeAutoPlanner } from '../../src/core/autoplay.ts';
import { advanceWeek, newGame } from '../../src/core/game.ts';
import type { GameState } from '../../src/core/types.ts';
import { $, $$, button, click, closeCards, has, key, load, saved, text } from './harness.ts';
import { weekOf } from './play.ts';

function played(seed: number, weeks: number) {
  const plan = makeAutoPlanner('grinder');
  const s = newGame({ seed, name: '測試', backgroundId: 'early_coder' });
  while (!s.ending && s.week < weeks) advanceWeek(s, plan(s));
  return s;
}
const inHistory = () => has('historyBack');
function checkHistory(s: GameState) {
  assert.ok(inHistory() && has('download:text') && has('download:json') && !has('next'));
  assert.equal($$('details.week').length, s.log.length);
  assert.equal($$('div.contest > div > strong').length, s.results.length);
  if (s.results.some((r) => r.days)) assert.match(text(), /題目與評測紀錄|Problems and verdicts/);
  assert.equal(!!$('.chart polyline'), s.log.some((e) => e.stats));
}

test('mid-game: every week and contest, both languages', () => {
  const s = played(55, 70);
  load(s);
  click('history');
  checkHistory(s);
  for (const e of s.log) assert.ok(text().includes(e.label.zh));
  assert.match(text(), /計畫：.*專注/s);
  assert.match(text(), /(壓力|體力|動力) [+−]\d/);
  assert.match(text('table'), /高一上學期/);
  click('lang');
  checkHistory(s);
  assert.match(text(), /fall term/);
  click('lang');
  key('Escape');
  assert.ok(has('next'));
  key('h');
  assert.ok(inHistory());
  key('H');
  assert.ok(has('next'));
});

test('downloads: one file per click', async (t) => {
  const s = played(55, 30);
  load(s);
  click('history');
  const files: { name: string; blob: Blob }[] = [];
  let blob: Blob;
  t.mock.method(URL, 'createObjectURL', (b: Blob) => ((blob = b), 'blob:test'));
  t.mock.method(URL, 'revokeObjectURL', () => {});
  t.mock.method(window.HTMLAnchorElement.prototype, 'click', function (this: HTMLAnchorElement) { files.push({ name: this.download, blob }); });
  click('download:text');
  click('download:json');
  assert.deepEqual(files.map((f) => f.name), [`toi-sim-${s.seed}-zh.txt`, `toi-sim-${s.seed}.json`]);
  const [txt, json] = await Promise.all(files.map((f) => f.blob.text()));
  for (const e of s.log) assert.ok(txt.includes(e.label.zh));
  assert.doesNotMatch(txt, /undefined|NaN|\[object Object\]/);
  assert.equal(JSON.parse(json).log.length, s.log.length);
});

test('opens before a contest, but not inside one', () => {
  load(played(56, weekOf('regional')));
  click('next');
  closeCards();
  assert.ok(has('enter'));
  key('h');
  checkHistory(saved());
  key('Escape');
  click('enter');
  key('h');
  assert.ok(!inHistory() && !button('history'));
  click('contest:auto');
  click('contest:finish');
  closeCards();
  click('history');
  checkHistory(saved());
});

test('before and on the ending screen', () => {
  const s = played(57, 999);
  load(s);
  key('h');
  checkHistory(s);
  assert.match(text(), /高三下學期/);
  key('Escape');
  click('ending');
  assert.match(text(), /再玩一次/);
  click('history');
  checkHistory(s);
  key('Enter');
  assert.ok(inHistory());
  click('historyBack');
  assert.match(text(), /再玩一次/);
});

test('old saves without details, and a brand-new game', () => {
  const old = played(58, 60);
  delete old.startStats;
  for (const e of old.log) { delete e.plan; delete e.focus; delete e.stats; }
  for (const r of old.results) { delete r.days; delete r.dayEvent; delete r.weeks; }
  load(old);
  click('history');
  checkHistory(old);
  load(newGame({ seed: 59 }));
  click('history');
  assert.match(text(), /還沒有紀錄/);
});
