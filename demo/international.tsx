import { render } from 'preact';
import { mount } from '../src/ui/mount.tsx';
import type { GameState } from '../src/core/types.ts';
import './school/preview.css';

interface Preview {
  name: string;
  description: string;
  levels: number[];
  defaultLevel: number;
  nextSeed: (seed: number) => number | null;
  start: (seed: number, level: number) => GameState;
}

export function preview({ name, description, levels, defaultLevel, nextSeed, start }: Preview) {
  const params = new URLSearchParams(location.search);
  const level = levels.find(n => n === Number(params.get('level'))) ?? defaultLevel;
  const value = params.get('paper') ?? '';
  const seed = /^\d{1,6}$/.test(value) ? Number(value) : Math.floor(Math.random() * 1_000_000);
  const code = (n: number) => String(n).padStart(6, '0');
  const url = (paper: number, skill: number) => '?paper=' + code(paper) + '&level=' + skill;
  history.replaceState(null, '', url(seed, level));
  document.title = name + ' · 試玩卷 ' + code(seed);

  function changePaper() {
    const next = nextSeed(seed);
    if (next !== null) location.assign(url(next, level));
    else document.getElementById('notice')!.textContent = '沒抽到全新的題組，請再試一次。';
  }

  render(
    <nav class="school-preview row" aria-label={name + ' 試玩'} onKeyDown={e => e.stopPropagation()}>
      <strong>{name} 試玩</strong>
      <span>{description} · 不影響生涯存檔</span>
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
  mount(document.getElementById('app')!, { game: start(seed, level), restart: () => location.reload() });
}
