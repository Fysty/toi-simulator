// UI smoke test without a browser: stubs the DOM, imports src/ui/app.js and
// clicks through a whole game. Contests alternate between being played by hand
// (read / 對拍 / rest / attempt / optimize / hack / end) and auto-played. Fails
// on any "undefined", "NaN" or "[object Object]" in the rendered HTML, or if the
// game never reaches its ending.   npm run smoke
const listeners = {};
const app = { innerHTML: '', addEventListener: (t, f) => (listeners[t] = f) };
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: k => delete store[k] };
globalThis.window = { scrollTo() {} };
globalThis.confirm = () => true;
globalThis.document = { getElementById: id => id === 'app' ? app : id === 'name' ? { value: '測試' } : { value: '777' } };
await import(new URL('../src/ui/app.js', import.meta.url));
const click = action => listeners.click({ target: { closest: sel => sel === '[data-action]' ? { dataset: { action } } : null } });
const check = (where) => {
  if (/undefined|NaN|\[object Object\]/.test(app.innerHTML)) { console.log(app.innerHTML.slice(0, 4000)); throw new Error('bad render: ' + where); }
};
const enabled = () => [...app.innerHTML.matchAll(/<button data-action="(c:[^"]+)" (disabled)?/g)].filter(m => !m[2]).map(m => m[1]);
click('start');
let interactive = 0, auto = 0, finals = 0, sawGap = 0, sawReview = 0, sawWait = 0;
const over = () => /再玩一次|Play again/.test(app.innerHTML);
for (let i = 0; i < 400 && !over(); i++) {
  if (i === 30) click('lang');
  if (i === 90) click('lang');
  click('next'); check('week ' + i);
  if (!app.innerHTML.includes('"c:')) continue;
  if ((interactive + auto) % 2 === 0) {
    interactive++;
    let steps = 0;
    while (!app.innerHTML.includes('c:finish')) {
      const acts = enabled();
      const pref = acts.find(a => a === 'c:read') ?? acts.find(a => a.startsWith('c:optimize')) ?? acts.find(a => a.startsWith('c:attempt'))
        ?? acts.find(a => a.startsWith('c:hack')) ?? 'c:end';
      if (steps % 7 === 3 && acts.includes('c:rest')) click('c:rest');
      else if (steps % 5 === 2) { const t = acts.find(a => a.startsWith('c:test')); click(t ?? pref); }
      else click(pref);
      check('contest step ' + steps);
      if (/上傳間隔|submission interval/.test(app.innerHTML)) sawWait++;
      if (++steps > 500) throw new Error('contest did not end');
    }
  } else { auto++; click('c:auto'); check('auto'); }
  finals++;
  if (/差 \d+ 分晉級|points? short of advancing/.test(app.innerHTML)) sawGap++;
  if (/賽後檢討|Review/.test(app.innerHTML)) sawReview++;
  // Reload from localStorage mid-flow is covered by save on each click.
  click('c:finish'); check('after finish');
  if (app.innerHTML.includes('c:')) throw new Error('still in contest after finish');
}
if (!over()) throw new Error('game did not reach its ending');
if (!interactive || !auto) throw new Error('expected both interactive and auto contests');
console.log({ interactive, auto, finals, sawGap, sawReview, sawWait });
console.log(app.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 600));
