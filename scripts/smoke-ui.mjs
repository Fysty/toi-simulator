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
globalThis.document = { getElementById: id => id === 'app' ? app : id === 'name' ? { value: '測試' } : { value: '777' } };
await import(new URL('../src/ui/app.js', import.meta.url));
const click = action => listeners.click({ target: { closest: sel => sel === '[data-action]' ? { dataset: { action } } : null } });
const check = (where) => {
  if (/undefined|NaN|\[object Object\]/.test(app.innerHTML)) { console.log(app.innerHTML.slice(0, 4000)); throw new Error('bad render: ' + where); }
};
const enabled = () => [...app.innerHTML.matchAll(/<button data-action="(c:[^"]+)" (disabled)?/g)].filter(m => !m[2]).map(m => m[1]);
const { TOPICS } = await import(new URL('../src/data/topics.js', import.meta.url));
const topicWords = TOPICS.flatMap(t => [t.zh, t.en]);
const rows = () => [...app.innerHTML.matchAll(/<tr( class="unread")? data-problem="(\d+)">([\s\S]*?)<\/tr>/g)].map(m => ({ unread: !!m[1], i: Number(m[2]), html: m[3] }));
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
