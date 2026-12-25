// One clock for everything that moves all the time. It ticks only while
// something on the page listens and the page can be seen. It has nothing to do
// with the 動畫 toggle, which is for animations the player waits for.
const TICK_MS = 100;

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

/** Milliseconds on the clock; it goes on over redraws, so motion does too. */
export const clockNow = () => performance.now();

/** Call `f` every tick. Returns the function that stops it. */
export function onTick(f: () => void) {
  listeners.add(f);
  timer ??= setInterval(() => {
    if (!document.hidden) for (const g of [...listeners]) g();
  }, TICK_MS);
  return () => {
    listeners.delete(f);
    if (listeners.size) return;
    clearInterval(timer);
    timer = undefined;
  };
}

/**
 * The system asks for less motion: nothing moves on its own. What the player
 * waits for still does while 動畫 is on, which then was their own choice.
 */
export const wantsStill = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
