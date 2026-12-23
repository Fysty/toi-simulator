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

// Phase 2: a staged contest (rounds dayGap weeks apart, e.g. TOI 一階 一模/二模).
// Load a save just before its first round, play round 1 by hand, check the
// interim screen and the calendar, reload the page between rounds, then play
// the last round and check the result panels label rounds 第 N 場.
const { newGame } = await import(new URL('../src/core/game.js', import.meta.url));
const { CONTESTS } = await import(new URL('../src/data/contests.js', import.meta.url));
const { SCHEDULE } = await import(new URL('../src/data/schedule.js', import.meta.url));
const staged = SCHEDULE.find(ev => ev.type === 'contest' && (CONTESTS[ev.id].dayGap ?? 0) > 0 && (CONTESTS[ev.id].days ?? 1) > 1);
if (staged) {
  const def = CONTESTS[staged.id];
  const s = newGame({ seed: 4321, name: '測試', backgroundId: 'ordinary' });
  s.week = staged.week;
  if (typeof def.entry === 'string' && def.entry !== 'open') s.player.qualifications.push(`${def.entry}@0`);
  for (const k of Object.keys(s.player.skills)) s.player.skills[k] = 60;
  s.player.apcs = { conceptLevel: 5, implLevel: 5, implScore: 400 };
  store['toi-sim-save'] = JSON.stringify(s);
  store['toi-sim-lang'] = 'zh';
  let reloads = 0;
  const reload = async () => { await import(new URL(`../src/ui/app.js?reload=${++reloads}`, import.meta.url)); check('reload ' + reloads); };
  await reload();
  const playRound = () => {
    for (let steps = 0; !app.innerHTML.includes('c:finish'); steps++) {
      const acts = enabled();
      click(acts.find(a => a === 'c:read') ?? acts.find(a => a.startsWith('c:attempt')) ?? acts.find(a => a.startsWith('c:optimize')) ?? 'c:end');
      check('staged step ' + steps);
      if (steps > 500) throw new Error('staged round did not end');
    }
  };
  const expect = (re, what) => { if (!re.test(app.innerHTML)) { console.log(app.innerHTML.slice(0, 3000)); throw new Error('expected ' + what); } };
  click('next'); check('staged week');
  expect(/第 1 場 \/ /, 'round 1 label on the contest screen');
  playRound();
  expect(/第 1 場結束/, 'interim screen');
  expect(/累計/, 'running total');
  expect(/暫列第 \d+ \/ \d+ 名/, 'estimated standing');
  await reload(); // save / load on the interim screen
  expect(/第 1 場結束/, 'interim screen after reload');
  click('c:finish'); check('after interim');
  if (app.innerHTML.includes('"c:')) throw new Error('still in contest after interim');
  expect(/二模/, 'round 2 in the calendar');
  await reload(); // save / load between rounds
  for (let i = 1; i < def.days; i++) {
    for (let w = 0; w < def.dayGap && !app.innerHTML.includes('"c:'); w++) { click('next'); check('between rounds'); }
    expect(new RegExp(`第 ${i + 1} 場 / `), `round ${i + 1} label`);
    click('lang'); expect(new RegExp(`Round ${i + 1} / `), 'English round label'); click('lang');
    playRound();
    if (i + 1 < def.days) click('c:finish');
  }
  expect(/成績揭曉/, 'final results');
  expect(/<h3>第 1 場<\/h3>/, 'round headings on the result screen');
  if (/<h3>Day \d/.test(app.innerHTML)) throw new Error('Day N heading on a staged contest');
  click('c:finish'); check('after staged finish');
  expect(/<h3>第 2 場<\/h3>/, 'round headings on the last-contest panel');
  console.log({ staged: def.id, rounds: def.days, reloads });
} else {
  console.log('no staged contest in the data yet; phase 2 skipped');
}
