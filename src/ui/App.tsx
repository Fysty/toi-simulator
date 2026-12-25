import { About } from './components/About.tsx';
import { Help } from './components/Help.tsx';
import { skipAnimation } from './commands.ts';
import { cx } from './cx.ts';
import { LangContext } from './i18n.ts';
import { Contest } from './screens/contest/Contest.tsx';
import { Ending } from './screens/Ending.tsx';
import { History } from './screens/History.tsx';
import { Intro } from './screens/intro/Intro.tsx';
import { Start } from './screens/Start.tsx';
import { Week } from './screens/week/Week.tsx';
import { currentScreen, ui } from './store.ts';

function Screen() {
  const { game } = ui;
  if (!game) return <Start />;
  switch (currentScreen()) {
    case 'intro':
      return <Intro game={game} />;
    case 'contest':
      return <Contest game={game} />;
    case 'history':
      return <History game={game} />;
    case 'ending':
      return <Ending game={game} />;
    default:
      return <Week game={game} />;
  }
}

/** While the player waits for an animation, a click anywhere only skips it. */
function skipFirst(ev: Event) {
  if (skipAnimation()) ev.stopPropagation();
}

/** Animations play only inside .anim; entrances only inside .fresh (see global.css). */
export const App = () => (
  <LangContext.Provider value={ui.lang}>
    <div key={ui.epoch} class={cx('shell', ui.anim && 'anim', ui.anim && ui.fresh && 'fresh')} onClickCapture={skipFirst}>
      <Screen />
    </div>
    {ui.help && <Help />}
    {ui.about && <About />}
  </LangContext.Provider>
);
