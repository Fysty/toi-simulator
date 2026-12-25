// Runs the real app on jsdom: components, CSS modules and all, compiled by Vite.
// Tests press its buttons by command (data-action, see commandId in
// src/ui/commands.ts) and send keys, like a player would.
import assert from 'node:assert/strict';
import { after } from 'node:test';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import type { GameState } from '../../src/core/types.ts';

const dom = new JSDOM('<!doctype html><div id="app"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
const { window } = dom;
/** What the page asked of the browser. */
export const browser = { scrolledToTop: 0, confirms: [] as string[], confirmAnswer: true };
// jsdom has HTMLDialogElement but does not implement the native modal methods.
window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
window.HTMLDialogElement.prototype.close = function () { this.open = false; };
window.scrollTo = () => void browser.scrolledToTop++;
Object.assign(globalThis, {
  window, document: window.document, localStorage: window.localStorage,
  HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
  confirm: (what: string) => (browser.confirms.push(what), browser.confirmAnswer),
});

const server = await createServer({
  configFile: new URL('../../vite.config.ts', import.meta.url).pathname,
  root: new URL('../..', import.meta.url).pathname,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  css: { modules: { generateScopedName: '[local]' } }, // so that tests can name the classes
});
const { mount } = (await server.ssrLoadModule('/src/ui/mount.tsx')) as typeof import('../../src/ui/mount.tsx');

export const root = window.document.getElementById('app')!;
let unmount: (() => void) | null = null;
after(async () => {
  unmount?.();
  await server.close();
  window.close();
});

export const SAVE = 'toi-sim-save';
export const store = window.localStorage;
export const saved = (): GameState => JSON.parse(store.getItem(SAVE)!);

/** Nothing on the page may look like a bug. */
export function checkPage(where = '') {
  const bad = /.{0,60}(undefined|NaN|\[object Object\]).{0,60}/.exec(root.innerHTML);
  assert.ok(!bad, `bad render ${where}: ${bad?.[0]}`);
}

/** Load the page again, with another save if given (null: none). Animations are off unless a test turns them on. */
export function load(game?: GameState | null, preview?: Parameters<typeof mount>[1]) {
  unmount?.();
  if (game) store.setItem(SAVE, JSON.stringify(game));
  if (game === null) store.removeItem(SAVE);
  if (!store.getItem('toi-sim-anim')) store.setItem('toi-sim-anim', 'off');
  unmount = mount(root, preview);
  checkPage('after loading');
}

export const $ = (selector: string) => root.querySelector<HTMLElement>(selector);
export const $$ = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
export const text = (selector?: string) => (selector ? ($(selector)?.textContent ?? '') : root.textContent);

export const button = (command: string) => $(`button[data-action="${command}"]`) as HTMLButtonElement | null;
export const has = (command: string) => !!button(command);
/** The commands of all buttons that can be pressed, optionally only those starting with `prefix`. */
export const enabled = (prefix = '') =>
  ($$('button[data-action]') as HTMLButtonElement[]).filter((b) => !b.disabled).map((b) => b.dataset.action!).filter((id) => id.startsWith(prefix));

export function click(command: string) {
  const b = button(command);
  assert.ok(b, `no button ${command}`);
  assert.ok(!b.disabled, `disabled: ${command}`);
  b.click();
  checkPage(`after ${command}`);
}

/** Press a key; it goes to `on`, else to whatever has the focus. */
export function key(k: string, { on = window.document.activeElement ?? window.document.body, ...init }: KeyboardEventInit & { on?: Element } = {}) {
  on.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
  checkPage(`after key ${k}`);
}
export const pointer = (type: string, on: Element, pointerType = 'mouse') => {
  on.dispatchEvent(Object.assign(new window.MouseEvent(type, { bubbles: type === 'pointerover' }), { pointerType }));
};
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Put event cards away until there is none. */
export const closeCards = () => { while (has('card')) click('card'); };
