import { render } from 'preact';
import { mount } from '../../src/ui/mount.tsx';
import { REGIONS } from '../../src/data/regions.ts';
import { clubPlan, code, defaultLevel, nextSeed, startPaper, startTerm, type Event } from './paper.ts';
import './preview.css';

const params = new URLSearchParams(location.search);
const target = params.get('contest');
const region = REGIONS.find(r => r.id === target) ?? REGIONS[0];
const event = target === 'nhspc' ? target : region.id;
const term = event !== 'nhspc' && params.get('start') === 'term';
const levels = [35, 47, 48, 60, 75];
const level = levels.find(n => n === Number(params.get('level'))) ?? defaultLevel(event);
const value = params.get('paper') ?? '';
const randomSeed = () => Math.floor(Math.random() * 1_000_000);
const seed = /^\d{1,6}$/.test(value) ? Number(value) : randomSeed();
const game = term ? startTerm(region.id, seed) : startPaper(event, seed, level);
const session = game.pendingContest;
const names = session?.problemsByDay[0].map(p => p.name.zh) ?? [];
const title = event === 'nhspc' ? '全國賽' : region.zh;
const advance = event === 'nhspc' ? '前 10 名免初選' : '前 ' + region.quota + ' 名晉級';
const url = (id: Event, n: number, skill: number, school = term) =>
  '?contest=' + id + '&paper=' + code(n) +
  (school ? '&start=term' : skill === defaultLevel(id) ? '' : '&level=' + skill);
const restart = () => location.reload();
history.replaceState(null, '', url(event, seed, level));
document.title = title + (term ? ' · 開學試玩 ' : ' · 試玩卷 ') + code(seed);

function changeEvent(id: string) {
  const next = id === 'nhspc' ? id : REGIONS.find(r => r.id === id)!.id;
  location.assign(url(next, seed, level === defaultLevel(event) ? defaultLevel(next) : level));
}

function nextPaper() {
  const next = term ? randomSeed() : nextSeed(event, names);
  if (next !== null) location.assign(url(event, next, level));
  else document.getElementById('notice')!.textContent = '這次沒抽到全新題組，已保留本場，可再換一次。';
}

render(
  <nav class="school-preview row" aria-label="題庫試玩" onKeyDown={e => e.stopPropagation()}>
    <strong>{term ? '開學試玩' : '題庫試玩'}</strong>
    <select aria-label="賽事" value={event} onChange={e => changeEvent(e.currentTarget.value)}>
      <optgroup label="區賽">
        {REGIONS.map(r => <option key={r.id} value={r.id}>{r.zh}</option>)}
      </optgroup>
      {!term && <option value="nhspc">全國賽</option>}
    </select>
    {session ? <span>{names.length} 題 · {session.npcTotals.length + 1} 人 · {advance}</span>
      : <span>高一開學起跑 · 不寫入生涯存檔</span>}
    <span id="notice" role="status" />
    {!term && <label title="所有主題、實作、速度和除錯皆使用這個數值">
      能力 <select value={level} onChange={e => location.assign(url(event, seed, Number(e.currentTarget.value)))}>
        {levels.map(n => <option key={n} value={n}>{n}</option>)}
      </select>
    </label>}
    <span class="paper-code">{term ? '種子' : '卷號'} {code(seed)}</span>
    {event !== 'nhspc' && <button onClick={() => location.assign(url(event, seed, level, !term))}>
      {term ? '直接比賽' : '從開學開始'}
    </button>}
    <button onClick={restart}>{term ? '重新開學' : '重開本場'}</button>
    <button class="primary" onClick={nextPaper}>{term ? '換一局' : '換一卷'}</button>
  </nav>,
  document.getElementById('preview')!,
);
mount(document.getElementById('app')!, { game, restart, weeklyPlan: term ? clubPlan : undefined });
