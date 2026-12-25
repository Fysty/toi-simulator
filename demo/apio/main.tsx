import { render } from 'preact';
import { mount } from '../../src/ui/mount.tsx';
import { nextSeed, startApio } from './paper.ts';
import '../school/preview.css';

const params = new URLSearchParams(location.search);
const levels = [58, 64, 68, 74, 80, 86, 92];
const level = levels.find(n => n === Number(params.get('level'))) ?? 74;
const value = params.get('paper') ?? '';
const seed = /^\d{1,6}$/.test(value) ? Number(value) : Math.floor(Math.random() * 1_000_000);
const code = (n: number) => String(n).padStart(6, '0');
const url = (paper: number, skill: number) => '?paper=' + code(paper) + '&level=' + skill;
history.replaceState(null, '', url(seed, level));
document.title = 'APIO · 試玩卷 ' + code(seed);

function changePaper() {
  const next = nextSeed(seed);
  if (next !== null) location.assign(url(next, level));
  else document.getElementById('notice')!.textContent = '沒抽到全新的題組，請再試一次。';
}

render(
  <nav class="school-preview row" aria-label="APIO 試玩" onKeyDown={e => e.stopPropagation()}>
    <strong>APIO 試玩</strong>
    <span>單場國際排名 · 不影響生涯存檔</span>
    <span id="notice" role="status" />
    <label>能力 <select value={level} onChange={e => location.assign(url(seed, Number(e.currentTarget.value)))}>
      {levels.map(n => <option key={n} value={n}>{n}</option>)}
    </select></label>
    <span class="paper-code">卷號 {code(seed)}</span>
    <button onClick={() => location.reload()}>重新試玩</button>
    <button class="primary" onClick={changePaper}>換一卷</button>
  </nav>,
  document.getElementById('preview')!,
);
mount(document.getElementById('app')!, { game: startApio(seed, level), restart: () => location.reload() });
