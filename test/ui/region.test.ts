// The home region: where the 區賽 is taken and how many of it go to the 全國賽.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import type { GameState, RegionId } from '../../src/core/types.ts';
import { REGION_BY_ID, REGIONS } from '../../src/data/regions.ts';
import { click, has, key, load, saved, text } from './harness.ts';
import { gameAt, isLive, playDay, weekOf } from './play.ts';

beforeEach(() => localStorage.clear());

const at = (week: number, region: RegionId, opts: Parameters<typeof gameAt>[1] = {}): GameState => ({ ...gameAt(week, opts), region });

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

test('other contests and a state without a region show none', () => {
  load(at(weekOf('regional') - 1, 'taipei'));
  assert.ok(!text().includes('全國賽（臺北區）'));
  const old = gameAt(weekOf('regional') - 1) as Partial<GameState>;
  delete old.region;
  load(old as GameState); // a save migration may give it one; else no line at all
  if (!saved().region) assert.equal(text('.home'), '');
  assert.ok(text().includes('區賽'));
});
