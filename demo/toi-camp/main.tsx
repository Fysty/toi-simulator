import { render } from 'preact';
import { mount } from '../../src/ui/mount.tsx';
import { resetUi, ui, update } from '../../src/ui/store.ts';
import { campWeekPreview, nextMock, nextSeed, startCamp } from './paper.ts';
import '../school/preview.css';

const params = new URLSearchParams(location.search);
const entries = ['一階一模', '一階二模', '二階一模', '二階二模'];
const levels = [58, 64, 70, 76, 84];
const entry = [1, 2, 3, 4].find(n => n === Number(params.get('mock'))) ?? 1;
const stage = entry > 2 ? 'toi2' : 'toi1';
const level = levels.find(n => n === Number(params.get('level'))) ?? (stage === 'toi1' ? 64 : 70);
const value = params.get('paper') ?? '';
const seed = /^\d{1,6}$/.test(value) ? Number(value) : Math.floor(Math.random() * 1_000_000);
const code = (n: number) => String(n).padStart(6, '0');
const mode = params.get('start');
const weekly = entry % 2 === 1 && (mode === 'review' || mode === 'play');
const url = (mock: number, paper: number, skill: number, start = weekly ? mode : null) =>
  '?mock=' + mock + '&paper=' + code(paper) + '&level=' + skill + (mock % 2 === 1 && start ? '&start=' + start : '');
const game = weekly ? campWeekPreview(stage, seed, level, mode === 'review') : startCamp(stage, seed, level, entry % 2 === 0);
history.replaceState(null, '', url(entry, seed, level));
document.title = entries[entry - 1] + ' · 試玩卷 ' + code(seed);

function changePaper() {
  const next = nextSeed(stage, seed);
  if (next !== null) location.assign(url(entry, next, level));
  else document.getElementById('notice')!.textContent = '沒抽到全新的題組，請再試一次。';
}

// In preview, continue from the interim standings without playing the
// intervening school week. The live state may be a copy after animation.
function restart() {
  const current = ui.game!;
  if (!current.pendingContest?.awaitingRound) return location.reload();
  nextMock(current);
  resetUi({ game: current, restart });
  update({ fresh: true, top: true });
}

render(
  <nav class="school-preview row" aria-label="選訓營試玩" onKeyDown={e => e.stopPropagation()}>
    <strong>模考試玩</strong>
    <label>從 <select value={entry} onChange={e => location.assign(url(Number(e.currentTarget.value), seed, level))}>
      {entries.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
    </select> 開始</label>
    <span>{stage === 'toi1' ? '30 人取 12' : '12 人決選 · 一階已模擬晉級'}
      {weekly ? ' · 含講評與場間排程' : entry % 2 === 0 ? ' · 本階一模已代打' : ' · 略過場間一週'}</span>
    <span id="notice" role="status" />
    <label>能力 <select value={level} onChange={e => location.assign(url(entry, seed, Number(e.currentTarget.value)))}>
      {levels.map(n => <option key={n} value={n}>{n}</option>)}
    </select></label>
    <span class="paper-code">卷號 {code(seed)}</span>
    {entry % 2 === 1 && <button onClick={() => location.assign(url(entry, seed, level, mode === 'review' ? 'play' : 'review'))}>
      {mode === 'review' ? '自己打一模' : '直接試講評'}
    </button>}
    <button onClick={() => location.reload()}>重新試玩</button>
    <button class="primary" onClick={changePaper}>換一組</button>
  </nav>,
  document.getElementById('preview')!,
);
mount(document.getElementById('app')!, weekly
  ? { game, restart: () => location.reload(), weeklyPlan: ['upsolve', 'club', 'rest', 'club'] }
  : { game, restart });
