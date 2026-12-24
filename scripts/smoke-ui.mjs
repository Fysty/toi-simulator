// UI smoke test without a browser: stubs the DOM, imports src/ui/app.js and
// clicks through a whole game. Contests alternate between being played by hand
// (read one / read the rest / pick subtask chips / attempt a set / 對拍 / rest /
// debug / optimize / hack / end) and auto-played. Fails on any "undefined",
// "NaN" or "[object Object]" in the rendered HTML, if an unread problem's row
// shows subtasks, guesses or topic names, or if the game never reaches its
// ending. Also checks the live table's shape (every row has as many cells as the
// header, no <td> is itself a flex box) and rethinks stuck subtasks.   npm run smoke
const listeners = {};
const app = { innerHTML: '', addEventListener: (t, f) => (listeners[t] = f) };
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: k => delete store[k] };
globalThis.window = { scrollTo() {} };
globalThis.confirm = () => true;
const docListeners = {};
const helpEl = { innerHTML: '', hidden: true, addEventListener: (t, f) => (helpListeners[t] = f) };
const helpListeners = {};
globalThis.document = {
  getElementById: id => id === 'app' ? app : id === 'help' ? helpEl : id === 'name' ? { value: '測試' } : { value: '777' },
  addEventListener: (t, f) => (docListeners[t] = f),
};
await import(new URL('../src/ui/app.js', import.meta.url));
const click = action => listeners.click({ target: { closest: sel => sel === '[data-action]' ? { dataset: { action } } : null } });
const check = (where) => {
  if (/undefined|NaN|\[object Object\]/.test(app.innerHTML)) { console.log(app.innerHTML.slice(0, 4000)); throw new Error('bad render: ' + where); }
};
const enabled = () => [...app.innerHTML.matchAll(/<button data-action="(c:[^"]+)" (disabled)?/g)].filter(m => !m[2]).map(m => m[1]);
const { TOPICS } = await import(new URL('../src/data/topics.js', import.meta.url));
const topicWords = TOPICS.flatMap(t => [t.zh, t.en]);
const rows = () => [...app.innerHTML.matchAll(/<tr(?: class="([^"]*)")? data-problem="(\d+)">([\s\S]*?)<\/tr>/g)].map(m => ({ unread: /\bunread\b/.test(m[1] ?? ''), focus: /\bfocus\b/.test(m[1] ?? ''), i: Number(m[2]), html: m[3] }));
// An unread problem shows its label, title and a read button, nothing else.
let unreadChecked = 0;
const checkUnread = (where) => {
  const run = JSON.parse(store['toi-sim-save']).pendingContest?.run;
  for (const r of rows()) {
    if (!r.unread) continue;
    const name = run.problems[r.i].name;
    const text = r.html.split(name.zh).join('').split(name.en).join('');
    const leak = topicWords.find(w => text.includes(w));
    if (/c:sel:|c:attempt|c:test|c:hack|class="sub|beliefs|≈/.test(r.html) || leak || !r.html.includes(`c:read:${r.i}`)) {
      console.log(r.html); throw new Error(`unread row leaks info (${leak ?? 'chips/actions'}): ${where}`);
    }
    unreadChecked++;
  }
};
// Live problem table: same cell count in every row as the header, and the
// action cell stays a table cell (flex lives on an inner div), so row lines align.
let tablesChecked = 0;
const checkTable = (where) => {
  const t = /<table class="problems">([\s\S]*?)<\/table>/.exec(app.innerHTML);
  if (!t) return;
  const trs = [...t[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m => m[1]);
  const ths = (trs[0].match(/<th[\s>]/g) ?? []).length;
  for (const r of trs.slice(1)) {
    const tds = (r.match(/<td[\s>]/g) ?? []).length;
    if (tds !== ths) { console.log(r); throw new Error(`row has ${tds} cells, header ${ths}: ${where}`); }
  }
  if (/<td[^>]*class="[^"]*\bc-actions\b/.test(t[1])) throw new Error('a <td> carries c-actions directly: ' + where);
  tablesChecked++;
};
// Enabled chips of subtasks that got stuck before (selectable again for a rethink).
const failedChips = () => [...app.innerHTML.matchAll(/<button data-action="(c:sel:(\d+):\d+)"  class="sub failed( sel)?/g)].map(m => ({ a: m[1], i: m[2], sel: !!m[3] }));
click('start');
let rethinks = 0, rethinkTries = 0;
let interactive = 0, auto = 0, finals = 0, sawGap = 0, sawReview = 0, sawWait = 0, singleReads = 0, bulkReads = 0, multiSets = 0, chipClicks = 0;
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
      checkUnread('contest step ' + steps);
      checkTable('contest step ' + steps);
      const acts = enabled();
      const stuckChip = steps % 3 === 1 ? failedChips()[0] : null;
      const single = acts.find(a => /^c:read:\d+$/.test(a));
      // Read one problem first, then sometimes read the rest in bulk.
      if (single && (steps === 0 || (interactive % 3 === 0 && steps < 6))) { click(single); singleReads++; }
      else if (acts.includes('c:read') && steps < 6) { click('c:read'); bulkReads++; }
      else if (single) { click(single); singleReads++; }
      else if (stuckChip && rethinkTries < 200) {
        // Pick a stuck subtask again (just it) and rethink it.
        rethinkTries++;
        const others = [...app.innerHTML.matchAll(new RegExp(`data-action="(c:sel:${stuckChip.i}:\\d+)"  class="sub (?:failed )?sel"`, 'g'))].map(m => m[1]);
        if (!stuckChip.sel) { click(stuckChip.a); chipClicks++; }
        for (const o of others) if (o !== stuckChip.a) { click(o); chipClicks++; }
        check('rethink chip');
        const m = new RegExp(`<button data-action="c:attempt:${stuckChip.i}"  class="primary"[^>]*>(換個角度再想|Rethink)`).exec(app.innerHTML);
        if (!m) { console.log(app.innerHTML.slice(0, 4000)); throw new Error('stuck subtask selected but no rethink button'); }
        click(`c:attempt:${stuckChip.i}`); rethinks++;
      }
      else if (steps % 7 === 3 && acts.includes('c:rest')) click('c:rest');
      else if (steps % 5 === 2 && acts.some(a => a.startsWith('c:test'))) click(acts.find(a => a.startsWith('c:test')));
      else {
        const pref = acts.find(a => a.startsWith('c:optimize')) ?? acts.find(a => a.startsWith('c:attempt')) ?? acts.find(a => a.startsWith('c:hack')) ?? 'c:end';
        const m = /^c:attempt:(\d+)$/.exec(pref);
        const chips = m ? acts.filter(a => a.startsWith(`c:sel:${m[1]}:`)) : [];
        if (chips.length >= 2 && steps % 2 === 0) {
          // Build a set by hand: drop the default pick, add two others.
          const before = app.innerHTML;
          for (const c of [chips[0], chips[chips.length - 1], chips[1]]) { click(c); chipClicks++; check('chip ' + c); }
          if (app.innerHTML === before) throw new Error('chip clicks did not re-render');
          const sel = (app.innerHTML.match(new RegExp(`data-action="c:sel:${m[1]}:\\d+" +class="sub sel"`, 'g')) ?? []).length;
          if (sel >= 2) multiSets++;
          const a = enabled().find(x => x === pref);
          click(a ?? enabled().find(x => x.startsWith('c:attempt')) ?? 'c:end');
        } else click(pref);
      }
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
if (!singleReads || !bulkReads || !chipClicks || !multiSets || !unreadChecked) throw new Error('expected single reads, bulk reads, chip clicks, a multi-subtask set and unread rows');
if (!tablesChecked) throw new Error('live table never checked');
// Rethinking needs the engine to allow failed subtasks again; until then, warn.
if (!rethinks) console.log('WARNING: no rethink happened (failed subtasks not selectable?)');
console.log({ interactive, auto, finals, sawGap, sawReview, sawWait, singleReads, bulkReads, chipClicks, multiSets, unreadChecked, rethinks, tablesChecked });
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
      checkUnread('staged step ' + steps);
      click(acts.find(a => a === 'c:read') ?? acts.find(a => a.startsWith('c:attempt')) ?? acts.find(a => a.startsWith('c:optimize')) ?? acts.find(a => /^c:read:/.test(a)) ?? 'c:end');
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

// Phase 3: keyboard shortcuts and the remembered weekly plan.
{
  const PLAN_KEY = 'toi-sim-plan-v1';
  const DEFAULT_PLAN = ['judge', 'judge', 'virtual', 'rest', 'book', 'rest'];
  const { slotsFor } = await import(new URL('../src/core/game.js', import.meta.url));
  const body = { tagName: 'BODY' };
  const key = (k, o = {}) => docListeners.keydown({ key: k, shiftKey: !!o.shift, ctrlKey: !!o.ctrl, metaKey: false, altKey: false, repeat: false, target: o.target ?? body, preventDefault() {} });
  const change = (slot, value) => listeners.change({ target: { dataset: { slot: String(slot) }, value } });
  const nSlots = () => (app.innerHTML.match(/<select data-slot=/g) ?? []).length;
  const shown = () => Array.from({ length: nSlots() }, (_, i) => /<option value="(\w+)" selected>/.exec(new RegExp(`<select data-slot="${i}">([\\s\\S]*?)</select>`).exec(app.innerHTML)[1])?.[1]);
  const saved = () => JSON.parse(store['toi-sim-save'] ?? 'null');
  const fail = (what) => { console.log(app.innerHTML.slice(0, 3000)); throw new Error('phase 3: ' + what); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let reloads = 100;
  const reload = async () => { await import(new URL(`../src/ui/app.js?reload=${++reloads}`, import.meta.url)); check('phase 3 reload'); };
  const stats = { keyWeeks: 0, keyContestActs: 0 };

  // A first-ever player: no save, no remembered plan.
  delete store['toi-sim-save']; delete store[PLAN_KEY]; store['toi-sim-lang'] = 'zh';
  await reload();
  if (!/開始高中生活/.test(app.innerHTML)) fail('start screen');
  key('Enter', { target: { tagName: 'INPUT' } }); // typing in the name field: ignored
  if (!/開始高中生活/.test(app.innerHTML)) fail('Enter in an input started the game');
  key('Enter'); check('key start');
  if (!saved()) fail('Enter did not start the game');
  const n0 = nSlots();
  if (n0 !== slotsFor(saved())) fail('slot count');
  if (!same(shown(), DEFAULT_PLAN.slice(0, n0))) fail('first plan is not the default: ' + shown());

  // Edit a slot: it is remembered under its slot count.
  change(0, 'games'); check('change slot');
  if (shown()[0] !== 'games') fail('slot change not shown');
  if (JSON.parse(store[PLAN_KEY]).plans[n0][0] !== 'games') fail('plan not written to storage');
  // Arrow keys on a focused slot cycle its activity (and are remembered).
  const sel0 = { tagName: 'SELECT', dataset: { slot: '0' } };
  key('ArrowRight', { target: sel0 }); check('arrow');
  const next = shown()[0];
  if (next === 'games') fail('ArrowRight did not change slot 1');
  key('ArrowLeft', { target: sel0 });
  if (shown()[0] !== 'games') fail('ArrowLeft did not go back');
  // L toggles the language, ? the help panel (Esc closes it), Ctrl+key is ignored.
  key('l'); if (!/Play week/.test(app.innerHTML)) fail('L did not switch to English'); key('L');
  if (!/過完這週/.test(app.innerHTML)) fail('L did not switch back');
  key('?'); if (helpEl.hidden || !/快捷鍵/.test(helpEl.innerHTML)) fail('help did not open');
  check('help'); if (/undefined|NaN|\[object Object\]/.test(helpEl.innerHTML)) fail('bad help render');
  key('Escape'); if (!helpEl.hidden) fail('Esc did not close help');
  const w0 = saved().week;
  key('Enter', { ctrl: true }); if (saved().week !== w0) fail('Ctrl+Enter played a week');
  key('Enter'); check('key week'); stats.keyWeeks++;
  if (saved().week !== w0 + 1) fail('Enter did not play the week');

  // Survives "new game" and a reload.
  click('reset');
  if (!app.innerHTML.includes('id="name" value="測試"')) fail('name not remembered on new game');
  key('Enter'); check('new game');
  if (shown()[0] !== 'games') fail('plan lost on new game: ' + shown());
  await reload();
  if (shown()[0] !== 'games') fail('plan lost on reload: ' + shown());

  // 4-slot school weeks and 6-slot breaks are remembered separately; an
  // activity not open this week shows as rest without being forgotten.
  const { newGame: ng } = await import(new URL('../src/core/game.js', import.meta.url));
  const at = (week) => { const s = ng({ seed: 99, name: '測試', backgroundId: 'ordinary' }); s.week = week; store['toi-sim-save'] = JSON.stringify(s); return s; };
  let school = 5; while (slotsFor({ week: school }) !== 4) school++;
  let brk = 0; while (slotsFor({ week: brk }) !== 6) brk++;
  at(school); await reload();
  if (nSlots() !== 4 || !same(shown(), DEFAULT_PLAN.slice(0, 4))) fail('4-slot week should start from the default: ' + shown());
  change(0, 'book');
  const p = JSON.parse(store[PLAN_KEY]); p.plans[4][1] = 'project'; store[PLAN_KEY] = JSON.stringify(p); // science class only
  await reload();
  if (shown()[0] !== 'book' || shown()[1] !== 'rest') fail('unavailable pick should show rest: ' + shown());
  change(2, 'club');
  if (JSON.parse(store[PLAN_KEY]).plans[4][1] !== 'project') fail('fallback overwrote the remembered pick');
  at(brk); await reload();
  if (nSlots() !== 6 || shown()[0] !== 'games') fail('6-slot week lost its own plan: ' + shown());
  at(school); await reload();
  if (!same(shown(), ['book', 'rest', 'club', 'rest'])) fail('4-slot plan: ' + shown());
  key('2'); key('Enter'); check('enter after digit'); stats.keyWeeks++; // digit only moves DOM focus
  // Corrupt storage falls back to the default.
  for (const junk of ['{oops', '"x"', '{"plans":{"4":["zzz",42,null]},"focus":"nope"}', '{"plans":[1,2]}']) {
    store[PLAN_KEY] = junk; at(school); await reload();
    if (!same(shown(), DEFAULT_PLAN.slice(0, 4))) fail(`corrupt plan ${junk}: ${shown()}`);
    if (!/<option value="impl" selected>/.test(app.innerHTML)) fail('corrupt focus not reset');
  }

  // A contest driven from the keyboard: pick by letter, r reads, a digit ticks
  // a chip, Enter writes; Shift+R reads the rest, Shift+B rests, Esc unpicks.
  const reg = SCHEDULE.find(ev => ev.type === 'contest' && CONTESTS[ev.id].entry === 'open');
  const cs = at(reg.week);
  for (const k of Object.keys(cs.player.skills)) cs.player.skills[k] = 55;
  store['toi-sim-save'] = JSON.stringify(cs);
  await reload();
  key('Enter'); check('contest week');
  if (!app.innerHTML.includes('c:read')) fail('expected the contest screen');
  const run = () => saved().pendingContest.run;
  const nEvents = () => run().events.length;
  const focusRow = () => rows().find(r => r.focus);
  const ev0 = nEvents();
  key('t'); key('Enter'); if (nEvents() !== ev0) fail('keys acted with no problem picked');
  key('a'); check('focus a');
  if (focusRow()?.i !== 0 || !focusRow().unread) fail('a did not pick problem A');
  if (!/<kbd>R<\/kbd>/.test(focusRow().html)) fail('no key hint on the picked row');
  key('t'); if (nEvents() !== ev0) fail('t on an unread problem acted (no enabled button)');
  key('r'); check('key read'); stats.keyContestActs++;
  if (focusRow()?.unread !== false || !run().events.some(e => e.kind === 'read' && e.problem === 0)) fail('r did not read A');
  checkUnread('key read'); checkTable('key read');
  const chips = enabled().filter(a => a.startsWith('c:sel:0:')).map(a => Number(a.split(':')[3]));
  if (!chips.length) fail('no chips on A');
  const j = chips[chips.length - 1];
  const chipCls = () => new RegExp(`data-action="c:sel:0:${j}" [^>]*class="([^"]*)"`).exec(app.innerHTML)[1];
  const before = chipCls();
  key(String(j + 1)); check('key chip');
  if (chipCls() === before) fail(`digit ${j + 1} did not toggle chip`);
  if (!/\bsel\b/.test(chipCls())) key(String(j + 1)); // make sure something is ticked
  const e0 = nEvents();
  if (enabled().includes('c:attempt:0')) {
    key('Enter'); check('key write'); stats.keyContestActs++;
    if (nEvents() <= e0) fail('Enter did not write A');
  }
  key('R', { shift: true }); check('shift R'); stats.keyContestActs++;
  if (rows().some(r => r.unread)) fail('Shift+R did not read the rest');
  const e1 = nEvents();
  key('B', { shift: true }); check('shift B');
  if (enabled().length && nEvents() <= e1 && !saved().pendingContest.finished) fail('Shift+B did not rest');
  key('b'); if (focusRow()?.i !== 1) fail('b did not pick problem B');
  key('Escape'); if (focusRow()) fail('Esc did not unpick');
  // Finish with the mouse, then Enter continues past the result screen.
  for (let s = 0; s < 500 && !app.innerHTML.includes('c:finish'); s++) click('c:end');
  key('Enter'); check('key finish');
  if (app.innerHTML.includes('"c:')) fail('Enter did not continue past the results');
  console.log({ phase3: 'ok', ...stats });
}
