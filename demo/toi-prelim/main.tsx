/** @jsxImportSource preact */
import { render } from 'preact';
import { mount } from '../../src/ui/mount.tsx';
import { code, draw, freshSeed, startPaper } from './paper.ts';

const params = new URLSearchParams(location.search);
const id = params.get('paper') ?? '';
const root = document.getElementById('app')!;
const seed = /^\d{1,6}$/.test(id) ? Number(id) : freshSeed();
if (seed === null) {
  root.textContent = '目前沒有符合初選題型限制的試卷。';
} else {
  preview(seed);
}

function preview(seed: number) {
  const debug = params.get('debug') === '15' ? 15 : 56;
  const url = (n: number, d = debug) => '?paper=' + code(n) + (d === 15 ? '&debug=15' : '');
  history.replaceState(null, '', url(seed));
  document.title = 'TOI 初選 · 題庫卷 ' + code(seed);
  const restart = () => location.reload();
  const nextPaper = () => {
    const next = freshSeed(draw(seed));
    if (next === null) {
      document.getElementById('notice')!.textContent = '沒有符合限制且五題全換的試卷，已保留本場。';
      return;
    }
    location.assign(url(next));
  };
  const game = startPaper(seed, debug);

  render(
    <div class="preview row small">
      <span id="notice" role="status" />
      <strong>初選試玩 · 題庫卷 {code(seed)} · 除錯 {debug}</strong>
      <a href={url(seed, debug === 15 ? 56 : 15)}>同卷改用除錯 {debug === 15 ? 56 : 15}</a>
      <button onClick={restart}>重開本場</button>
      <button onClick={nextPaper} title="下一卷的五題都會換掉">換一卷</button>
    </div>,
    document.getElementById('preview')!,
  );
  root.replaceChildren();
  mount(root, { game, restart });
}
