import './styles/global.css';
import { render } from 'preact';
import { App } from './App.tsx';
import { onKeyDown } from './keyboard.ts';
import { onUpdate, resetUi, stopTimers, update, type ContestPreview } from './store.ts';

/** Show the game in `root`, from what localStorage holds. Returns how to take it down again. */
export function mount(root: HTMLElement, preview?: ContestPreview) {
  resetUi(preview);
  onUpdate(() => render(<App />, root));
  document.addEventListener('keydown', onKeyDown);
  update({ fresh: true });
  return () => {
    stopTimers();
    document.removeEventListener('keydown', onKeyDown);
    render(null, root);
  };
}
