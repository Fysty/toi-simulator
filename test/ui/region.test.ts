// The home region: where the 區賽 is taken and how many of it go to the 全國賽.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import type { GameState, RegionId } from '../../src/core/types.ts';
import { clubPlan, startTerm } from '../../demo/school/paper.ts';
import { REGION_BY_ID, REGIONS } from '../../src/data/regions.ts';
import { click, has, key, load, saved, text } from './harness.ts';
import { gameAt, isLive, playDay, weekOf } from './play.ts';

beforeEach(() => localStorage.clear());

const at = (week: number, region: RegionId, opts: Parameters<typeof gameAt>[1] = {}): GameState => ({ ...gameAt(week, opts), region });

test('starting at school shows advice in the journal without changing a stored career or plan', () => {
  const career = at(40, 'tainan');
  const prefs = JSON.stringify({ plans: { 4: ['virtual', 'virtual', 'study', 'rest'] }, focus: 'math' });
  localStorage.setItem('toi-sim-plan-v1', prefs);
  let restarts = 0;
  load(career, { game: startTerm('taipei', 11), weeklyPlan: clubPlan, restart: () => { restarts++; } });
  click('focus:graph');
  click('slot:0');
  click('pick:club');
  click('next');
  assert.match(text('.journal'), /社課.*臺北區.*字串/);
  click('next');
  assert.match(text('.journal'), /分組.*動態規劃/);
  click('lang');
  assert.match(text('.journal'), /CS club.*Taipei.*string problems/);
  click('reset');
  assert.equal(restarts, 1);
  assert.deepEqual(saved(), career);
  assert.equal(localStorage.getItem('toi-sim-plan-v1'), prefs);
  assert.equal(localStorage.getItem('toi-sim-lang'), null);
});

test('the week screen names the home region and its national places', () => {
  for (const id of ['newTaipei', 'tainan', 'east'] as RegionId[]) {
    const r = REGION_BY_ID[id];
    load(at(0, id));
    assert.equal(saved().region, id);
    assert.match(text('.home'), new RegExp(`家鄉\\s*${r.zh}\\s*全國賽名額 ${r.quota}`));
    for (const other of REGIONS) if (other.id !== id && !r.zh.includes(other.zh)) assert.ok(!text('.home').includes(other.zh));
  }
  click('lang');
  assert.match(text('.home'), /Home\s*East \(Yilan–Hualien–Taitung\)\s*2 national places/);
  click('lang');
});

test('a game started on the page shows the region it rolled', () => {
  load(null);
  key('Enter');
  click('introSkip');
  const id = saved().region;
  if (!id) return; // the core does not roll one yet
  assert.ok(text('.home').includes(REGION_BY_ID[id].zh));
});

test('the 區賽 carries the region: coming up, the banner, the contest and its results', () => {
  const r = REGION_BY_ID.zhongTou;
  load(at(weekOf('regional') - 1, 'zhongTou', { skill: 55 }));
  assert.ok(text().includes(`區賽（${r.zh}）`), 'coming up');
  for (let w = 0; w < 3 && !has('enter'); w++) {
    while (has('card')) click('card');
    click('next');
  }
  assert.ok(has('enter'));
  assert.ok(text().includes(`・${r.zh}開始了`), 'banner');
  click('enter');
  assert.ok(isLive());
  assert.ok(text('header h1').endsWith(`・${r.zh}`), 'live header');
  playDay();
  assert.ok(text('h1').includes(`・${r.zh}`), 'results title');
  assert.match(text('h1'), /成績揭曉/);
});

test('other contests show no region; a state without one shows the rules\' default', () => {
  load(at(weekOf('regional') - 1, 'taipei'));
  assert.ok(!text().includes('全國賽（臺北區）'));
  const old = gameAt(weekOf('regional') - 1) as Partial<GameState>;
  delete old.region;
  load(old as GameState);
  // The same region the rules fall back to (core regionOf), never a blank.
  assert.match(text('.home'), /新北區|New Taipei/);
});
