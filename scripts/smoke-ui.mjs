// UI smoke test without a browser: stubs the DOM, imports src/ui/app.js and
// clicks through a whole game. Contests alternate between being played by hand
// (read one / read the rest / pick subtask chips / attempt a set / 對拍 / rest /
// debug / optimize / hack / end) and auto-played. Fails on any "undefined",
// "NaN" or "[object Object]" in the rendered HTML, if an unread problem's row
// shows subtasks, guesses or topic names, or if the game never reaches its
// ending. Also checks the live table's shape (every row has as many cells as the
// header, no <td> is itself a flex box) and rethinks stuck subtasks. Nothing
// changes screen on its own: a contest waits behind 進入比賽 on the week screen
// (with the week's log visible), multi-day contests stop at 下一天, and the last
// week waits behind 看結局.   npm run smoke
const listeners = {};
const app = { innerHTML: '', addEventListener: (t, f) => (listeners[t] = f) };
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: k => delete store[k] };
let toTop = 0; // times the page was scrolled back to the top
globalThis.window = { scrollTo() { toTop++; } };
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
// Nothing is ticked by default. With nothing else to write, tick a subtask
// (a fresh one if there is one), like a player would. Returns the enabled actions.
let picked = 0;
const pickOne = () => {
  const acts = enabled();
  if (acts.some(a => /^c:(attempt|optimize)/.test(a))) return acts;
  const stuck = new Set(failedChips().map(c => c.a));
  const chips = acts.filter(a => a.startsWith('c:sel:'));
  const chip = chips.find(a => !stuck.has(a)) ?? chips[0];
  if (!chip) return acts;
  const i = chip.split(':')[2];
  const button = () => new RegExp(`data-action="c:attempt:${i}"[^>]*>([\\s\\S]*?)</button>`).exec(app.innerHTML)[1];
  if (!/先選要寫的子題|Pick subtasks/.test(app.innerHTML)) throw new Error('no hint to pick subtasks');
  click(chip); picked++; check('pick ' + chip);
  if (/\d/.test(button())) throw new Error('numbers in the write button: ' + button());
  if (!/<div class="plan-line small">(約 \d+ 分鐘・.+・\+\d+ 分|~\d+ min · .+ · \+\d+ pts)/.test(app.innerHTML)) throw new Error('no estimate next to the subtasks');
  return enabled();
};
click('start');
let timeOvers = 0, rethinks = 0, rethinkTries = 0;
// The pre-contest screen: the week screen with its journal and a 進入比賽
// button, not the contest view.
let banners = 0, dayBreaks = 0, endingBanners = 0;
const checkBanner = (where) => {
  if (!app.innerHTML.includes('data-action="enter"')) return false;
  if (app.innerHTML.includes('"c:') || /time-bar|class="problems"/.test(app.innerHTML)) { console.log(app.innerHTML.slice(0, 3000)); throw new Error('contest view shown before entering: ' + where); }
  if (!/週記|Journal/.test(app.innerHTML) || !/log-week/.test(app.innerHTML) || !/開始了|begins/.test(app.innerHTML)) { console.log(app.innerHTML.slice(0, 3000)); throw new Error('week log not visible before the contest: ' + where); }
  if (app.innerHTML.includes('data-action="next"')) throw new Error('plan controls shown with a contest pending: ' + where);
  banners++;
  return true;
};
const enter = (where) => { if (!checkBanner(where)) { console.log(app.innerHTML.slice(0, 3000)); throw new Error('expected 進入比賽: ' + where); } click('enter'); check('enter ' + where); };
let interactive = 0, auto = 0, finals = 0, sawGap = 0, sawReview = 0, singleReads = 0, bulkReads = 0, multiSets = 0, chipClicks = 0;
const over = () => /再玩一次|Play again/.test(app.innerHTML);
const seeEnding = (where) => {
  if (!app.innerHTML.includes('data-action="ending"')) return false;
  if (over() || !/log-week/.test(app.innerHTML) || app.innerHTML.includes('data-action="next"')) { console.log(app.innerHTML.slice(0, 3000)); throw new Error('bad end-of-game screen: ' + where); }
  endingBanners++;
  click('ending'); check('ending ' + where);
  if (!over()) throw new Error('看結局 did not show the ending');
  return true;
};
for (let i = 0; i < 400 && !over(); i++) {
  if (i === 30) click('lang');
  if (i === 90) click('lang');
  if (seeEnding('main')) break;
  toTop = 0;
  click('next'); check('week ' + i);
  // Only a contest or the ending goes back to the top; an ordinary week stays put.
  const { apcs } = JSON.parse(store['toi-sim-save']).player;
  const line = /<div class="apcs-line">([\s\S]*?)<\/div>/.exec(app.innerHTML)?.[1] ?? '';
  if (apcs ? !line.includes(`<strong>${apcs.implLevel}</strong>`) : !/還沒考|Not taken/.test(line)) throw new Error('APCS levels not shown in week ' + i);
  if (toTop !== (/data-action="(enter|ending)"/.test(app.innerHTML) ? 1 : 0)) throw new Error('scroll position after week ' + i);
  if (seeEnding('main')) break;
  if (!checkBanner('week ' + i)) continue;
  click('enter'); check('enter week ' + i);
  if (!app.innerHTML.includes('"c:')) throw new Error('進入比賽 did not open the contest');
  if ((interactive + auto) % 2 === 0) {
    interactive++;
    let steps = 0;
    while (!app.innerHTML.includes('c:finish')) {
      if (app.innerHTML.includes('c:nextday')) {
        if (!/結束|done/.test(app.innerHTML) || !/累計|Total/.test(app.innerHTML)) throw new Error('bad day-end screen');
        dayBreaks++; click('c:nextday'); check('next day');
        if (app.innerHTML.includes('c:nextday')) throw new Error('下一天 did not start the next day');
        continue;
      }
      if ((app.innerHTML.match(/class="verdict /g) ?? []).length !== 1 || !app.innerHTML.includes('time-bar')) throw new Error('verdict strip or time bar missing');
      if (app.innerHTML.includes('c:results')) {
        // Out of time: the screen stays, everything is disabled, and only the arrow leads on.
        if (!/TIME OVER!/.test(app.innerHTML)) throw new Error('no TIME OVER');
        const left = enabled().filter(a => a !== 'c:results');
        if (left.length) throw new Error('still enabled after time over: ' + left);
        const st = store['toi-sim-save'];
        click('c:open:0'); check('look around after time over'); click('c:over'); click('c:rest');
        if (store['toi-sim-save'] !== st) throw new Error('acting after time over changed the game');
        click('c:results'); check('results'); timeOvers++;
        continue;
      }
      checkUnread('contest step ' + steps);
      checkTable('contest step ' + steps);
      const acts = pickOne();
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
          // Build a set by hand: toggle three chips.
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
      if (++steps > 500) throw new Error('contest did not end');
    }
  } else { auto++; click('c:auto'); check('auto'); }
  finals++;
  if (/差 \d+ 分晉級|points? short of advancing/.test(app.innerHTML)) sawGap++;
  if (/賽後檢討|Review/.test(app.innerHTML)) sawReview++;
  // Reload from localStorage mid-flow is covered by save on each click.
  click('c:finish'); check('after finish');
  if (app.innerHTML.includes('c:')) throw new Error('still in contest after finish');
  seeEnding('after finish');
}
if (!over()) throw new Error('game did not reach its ending');
if (!interactive || !auto) throw new Error('expected both interactive and auto contests');
if (!singleReads || !bulkReads || !chipClicks || !multiSets || !unreadChecked) throw new Error('expected single reads, bulk reads, chip clicks, a multi-subtask set and unread rows');
if (!picked) throw new Error('never had to tick a subtask');
if (!tablesChecked) throw new Error('live table never checked');
// Rethinking needs the engine to allow failed subtasks again; until then, warn.
if (!rethinks) console.log('WARNING: no rethink happened (failed subtasks not selectable?)');
if (!timeOvers) throw new Error('never saw TIME OVER');
if (!banners || !endingBanners) throw new Error('expected 進入比賽 and 看結局 screens');
console.log({ timeOvers, banners, dayBreaks, endingBanners, interactive, auto, finals, sawGap, sawReview, singleReads, bulkReads, chipClicks, multiSets, unreadChecked, rethinks, tablesChecked });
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
      const acts = pickOne();
      checkUnread('staged step ' + steps);
      click((app.innerHTML.includes('c:results') ? 'c:results' : null) ?? acts.find(a => a === 'c:read') ?? acts.find(a => a.startsWith('c:attempt')) ?? acts.find(a => a.startsWith('c:optimize')) ?? acts.find(a => /^c:read:/.test(a)) ?? 'c:end');
      check('staged step ' + steps);
      if (steps > 500) throw new Error('staged round did not end');
    }
  };
  const expect = (re, what) => { if (!re.test(app.innerHTML)) { console.log(app.innerHTML.slice(0, 3000)); throw new Error('expected ' + what); } };
  click('next'); check('staged week');
  expect(/第 1 場開始了/, 'round 1 banner');
  await reload(); // save / load before entering: still the banner
  enter('staged round 1');
  expect(/第 1 場 \/ /, 'round 1 label on the contest screen');
  playRound();
  expect(/第 1 場結束/, 'interim screen');
  expect(/累計/, 'running total');
  expect(/暫列第 \d+ \/ \d+ 名/, 'estimated standing');
  await reload(); // save / load on the interim screen
  expect(/第 1 場結束/, 'interim screen after reload');
  click('c:finish'); check('after interim');
  if (app.innerHTML.includes('"c:')) throw new Error('still in contest after interim');
  expect(/二模/, 'round 2 in the coming-up list');
  await reload(); // save / load between rounds
  for (let i = 1; i < def.days; i++) {
    for (let w = 0; w < def.dayGap && !app.innerHTML.includes('data-action="enter"'); w++) { click('next'); check('between rounds'); }
    expect(new RegExp(`第 ${i + 1} 場開始了`), `round ${i + 1} banner`);
    enter('staged round ' + (i + 1));
    expect(new RegExp(`第 ${i + 1} 場 / `), `round ${i + 1} label`);
    click('lang'); expect(new RegExp(`Round ${i + 1} / `), 'English round label'); click('lang');
    playRound();
    if (i + 1 < def.days) click('c:finish');
  }
  expect(/成績揭曉/, 'final results');
  if (def.id === 'toi1') {
    expect(/複選成績 = 模擬競試 [\d.]+（\d+ \+ \d+ \/ \d+）× 80% \+ 平時 [\d.]+ × 20% = [\d.]+ 分/, '複選 breakdown on the result screen');
    expect(/平時成績 [\d.]+ = 基本/, '平時 explanation');
    expect(/錄取線 [\d.]+ 分/, 'weighted cutoff');
  }
  expect(/<h3>第 1 場<\/h3>/, 'round headings on the result screen');
  if (/<h3>Day \d/.test(app.innerHTML)) throw new Error('Day N heading on a staged contest');
  click('c:finish'); check('after staged finish');
  if (/<h3>第 2 場<\/h3>/.test(app.innerHTML)) throw new Error('contest details are back on the main screen');
  click('history'); check('history after a staged contest');
  expect(/<h3>第 2 場[ <]/, 'round headings in the history');
  if (def.id === 'toi1') expect(/複選成績 = 模擬競試/, '複選 breakdown in the history');
  click('history-back');
  console.log({ staged: def.id, rounds: def.days, reloads });

  // Phase 2b: 二階 → APIO → 決選 by hand (auto-played contests). A strong
  // player is played headless through 一階 until one makes 二階, then the
  // save is loaded just before 二階.
  {
    const { advanceWeek } = await import(new URL('../src/core/game.js', import.meta.url));
    const { autoPlan } = await import(new URL('../src/core/autoplay.js', import.meta.url));
    const week = (id) => SCHEDULE.find(e => e.id === id).week;
    let g = null;
    for (let seed = 1; seed < 80 && !g; seed++) {
      const t = newGame({ seed, name: '測試', backgroundId: 'ordinary' });
      t.week = week('toi1');
      t.player.qualifications.push('toi1@0');
      for (const k of Object.keys(t.player.skills)) t.player.skills[k] = 80;
      t.player.speed = t.player.debug = 80;
      while (t.week < week('toi2')) advanceWeek(t, autoPlan(t));
      if (t.player.qualifications.includes('toi2@0')) g = t;
    }
    if (!g) throw new Error('phase 2b: no player made 二階');
    store['toi-sim-save'] = JSON.stringify(g);
    await reload();
    const autoContest = (where) => { enter(where); click('c:auto'); check(where + ' auto'); };
    // 二階: two rounds, the team is not decided yet.
    for (let w = 0; w < 6 && !app.innerHTML.includes('data-action="enter"'); w++) { click('next'); check('to 二階'); }
    autoContest('二階 round 1'); click('c:finish'); check('二階 interim');
    for (let w = 0; w < 3 && !app.innerHTML.includes('data-action="enter"'); w++) { click('next'); check('to 二階 round 2'); }
    autoContest('二階 round 2');
    expect(/第二階段（目前）= 模擬競試 [\d.]+（\d+ \+ \d+ \/ \d+）× 75% \+ 平時 [\d.]+ × 15% \+ APIO（待公布）× 10%/, '第二階段 so far');
    expect(/國手名單：APIO 之後的決選公布/, 'team pending');
    expect(/暫列第 \d+ \/ 12 名/, 'estimated 決選 standing');
    await reload();
    click('c:finish'); check('after 二階');
    expect(/TOI 決選結果公布/, '決選 in the calendar');
    if (JSON.parse(store['toi-sim-save']).player.qualifications.some(q => q.startsWith('ioi@'))) throw new Error('IOI flag before APIO');
    // APIO, then the 決選 on the week screen.
    for (let w = 0; w < 6 && !app.innerHTML.includes('data-action="enter"'); w++) { click('next'); check('to APIO'); }
    autoContest('APIO');
    expect(/公布 TOI 決選結果/, 'APIO result points at the 決選');
    click('c:finish'); check('after APIO');
    // Event cards from the APIO week (e.g. a 培訓班 invite) can come before the 決選 card.
    for (let i = 0; i < 5 && !/📋 TOI 決選/.test(app.innerHTML) && app.innerHTML.includes('data-action="card"'); i++) { click('card'); check('earlier card'); }
    expect(/📋 TOI 決選/, '決選 panel');
    expect(/決選成績 = 複選 [\d.]+ × 40% \+ 第二階段 [\d.]+ × 60% = [\d.]+ 分/, '決選 formula');
    expect(/<table class="final-table">/, '決選 table');
    expect(/<tr class="you( team-line)?">/, 'your row highlighted');
    expect(/class="[^"]*team-line/, 'top-4 line');
    expect(/入選國手|差 [\d.]+ 分入選國手/, '決選 gap line');
    const saved = JSON.parse(store['toi-sim-save']);
    const fin = saved.results.find(r => r.contestId === 'toiFinal');
    if (!fin || fin.selection.rows.length !== 12) throw new Error('決選 not recorded');
    if (saved.player.qualifications.includes('ioi@0') !== fin.rank <= 4) throw new Error('IOI flag does not match the 決選');
    click('lang'); expect(/TOI Final Selection/, 'English 決選 panel'); expect(/Final = stage 1/, 'English formula'); click('lang');
    click('history'); check('history with 決選');
    expect(/📋 TOI 決選/, '決選 in the history');
    click('history-back');
    console.log({ phase2b: 'ok', finalRank: fin.rank, team: fin.rank <= 4 });
  }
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
  const change = (slot, value) => { click(`slot:${slot}`); click(`pick:${value}`); };
  const shown = () => [...app.innerHTML.matchAll(/data-action="slot:\d+" data-act="(\w+)"/g)].map(m => m[1]);
  const nSlots = () => shown().length;
  const picked = () => Number(/aria-pressed="true"/.test(app.innerHTML) && /class="blk slot \w+ on" data-action="slot:(\d+)"/.exec(app.innerHTML)[1]);
  const saved = () => JSON.parse(store['toi-sim-save'] ?? 'null');
  const fail = (what) => { console.log(app.innerHTML.slice(0, 3000)); throw new Error('phase 3: ' + what); };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let reloads = 100;
  const reload = async () => { await import(new URL(`../src/ui/app.js?reload=${++reloads}`, import.meta.url)); check('phase 3 reload'); };
  const stats = { keyWeeks: 0, keyContestActs: 0 };

  // A save that can't be loaded (a migration throws): a new game, the save backed up.
  const broken = '{"version":1,"pendingContest":5}';
  store['toi-sim-save'] = broken; delete store['toi-sim-save-backup'];
  const warn = console.warn; let warns = []; console.warn = (m) => warns.push(String(m));
  try { await reload(); } finally { console.warn = warn; }
  if (!/開始高中生活/.test(app.innerHTML)) fail('broken save did not start a new game');
  if (store['toi-sim-save-backup'] !== broken || warns.length !== 1) fail('broken save not backed up once');
  if (!/migration 1 → 2 failed/.test(warns[0]) || !/a copy was kept/.test(warns[0])) fail('warning lacks the reason or the backup: ' + warns[0]);
  delete store['toi-sim-save-backup'];

  // The same, but storing the backup throws (quota): still a new game, and the warning says so.
  const setItem = localStorage.setItem; warns = [];
  localStorage.setItem = (k, v) => { if (k === 'toi-sim-save-backup') throw new Error('QuotaExceededError'); return setItem(k, v); };
  console.warn = (m) => warns.push(String(m));
  try { await reload(); } finally { console.warn = warn; localStorage.setItem = setItem; }
  if (!/開始高中生活/.test(app.innerHTML)) fail('broken save with a full storage did not start a new game');
  if ('toi-sim-save-backup' in store || warns.length !== 1 || !/backup could not be kept \(QuotaExceededError\)/.test(warns[0])) fail('failed backup not reported: ' + warns[0]);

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
  if (picked() !== 1) fail('picking an activity did not move on to the next slot');
  // A digit picks a slot; arrow keys cycle its activity (and are remembered).
  key('1'); if (picked() !== 0) fail('1 did not pick slot 1');
  key('ArrowRight', { target: { tagName: 'SELECT', dataset: { action: 'focus' } } });
  if (shown()[0] !== 'games') fail('an arrow key in the topic list changed a slot');
  // The slot row under the timetable picks slots too.
  if ((app.innerHTML.match(/class="pslot slot /g) ?? []).length !== n0) fail('slot row');
  // Up and down move by a row of five.
  const ids = [...app.innerHTML.matchAll(/data-action="pick:(\w+)"/g)].map(m => m[1]);
  const at0 = ids.indexOf('games');
  key('ArrowUp'); if (shown()[0] !== ids[at0 - 5]) fail('ArrowUp'); key('ArrowDown'); if (shown()[0] !== 'games') fail('ArrowDown');
  // Clicking a topic in the skill list focuses it.
  click('focus:graph'); if (JSON.parse(store[PLAN_KEY]).focus !== 'graph' || !/class="skill on" title="圖論"/.test(app.innerHTML)) fail('clicking a topic');
  click('focus:impl');
  // Shift + up / down moves the focus topic (wrapping) and leaves the plan alone.
  const foc = () => JSON.parse(store[PLAN_KEY]).focus;
  key('ArrowDown', { shift: true }); if (foc() !== TOPICS[1].id) fail('Shift+ArrowDown');
  key('ArrowUp', { shift: true }); key('ArrowUp', { shift: true }); if (foc() !== TOPICS.at(-1).id) fail('Shift+ArrowUp should wrap');
  key('ArrowDown', { shift: true }); if (foc() !== 'impl' || shown()[0] !== 'games') fail('Shift+arrows changed the plan');
  key('ArrowRight'); check('arrow');
  const next = shown()[0];
  if (next === 'games') fail('ArrowRight did not change slot 1');
  key('ArrowLeft');
  if (shown()[0] !== 'games') fail('ArrowLeft did not go back');
  // The rating drawer: G opens, Esc closes, and Enter does not play a week behind it.
  for (const [k, id] of [['g', 'rating']]) {
    key(k); check('drawer ' + id);
    if (!app.innerHTML.includes(`drawer panel ${id}`)) fail(`${k} did not open ${id}`);
    const w = saved().week; key('Enter'); if (saved().week !== w) fail('Enter played a week behind a drawer');
    key('Escape'); if (app.innerHTML.includes('drawer panel')) fail('Esc did not close ' + id);
  }
  // Skills stay on the main screen, with the focus topic marked.
  for (const t of TOPICS) if (!app.innerHTML.includes(`title="${t.zh}"`)) fail('skill missing: ' + t.zh);
  listeners.change({ target: { dataset: { action: 'focus' }, value: 'dp' } });
  if (!/class="skill on" title="動態規劃"/.test(app.innerHTML)) fail('focus topic not marked');
  listeners.change({ target: { dataset: { action: 'focus' }, value: 'impl' } });
  // The animation toggle is remembered.
  click('anim'); const a0 = store['toi-sim-anim']; click('anim');
  if (!['on', 'off'].includes(a0) || store['toi-sim-anim'] === a0) fail('animation toggle');
  // L toggles the language, ? the help panel (Esc closes it), Ctrl+key is ignored.
  key('l'); if (!/Play the week/.test(app.innerHTML)) fail('L did not switch to English'); key('L');
  if (!/過完這週/.test(app.innerHTML)) fail('L did not switch back');
  key('?'); if (helpEl.hidden || !/快捷鍵/.test(helpEl.innerHTML)) fail('help did not open');
  check('help'); if (/undefined|NaN|\[object Object\]/.test(helpEl.innerHTML)) fail('bad help render');
  key('Escape'); if (!helpEl.hidden) fail('Esc did not close help');
  if (!/class="plain breaks">\s*<li>.*暑假.*到 8\/30.*寒假/s.test(app.innerHTML)) fail('school breaks');
  click('timetable'); if (!app.innerHTML.includes('show-tt')) fail('timetable toggle'); click('timetable');
  const w0 = saved().week;
  key('Enter', { ctrl: true }); if (saved().week !== w0) fail('Ctrl+Enter played a week');
  key('Enter'); check('key week'); stats.keyWeeks++;
  // The journal is written in once: opening things does not play it again.
  while (/data-action="card"/.test(app.innerHTML)) key('Enter');
  for (const k of ['g', 'Escape', 'h', 'Escape', '1']) { key(k); if (/class="msg [^"]*new/.test(app.innerHTML)) fail('the journal is written again after ' + k); }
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
  if (!checkBanner('keyboard contest')) fail('expected the 進入比賽 banner');
  key('Enter'); check('key enter');
  if (!app.innerHTML.includes('c:read')) fail('expected the contest screen');
  const run = () => saved().pendingContest.run;
  const nEvents = () => run().events.length;
  const focusRow = () => rows().find(r => r.focus);
  const ev0 = nEvents();
  key('t'); key('Enter'); if (nEvents() !== ev0) fail('keys acted with no problem picked');
  // An unread problem's page and its entry in the task list leak nothing either.
  for (let i = 0; i < run().problems.length; i++) {
    click(`c:open:${i}`); check('unread page');
    const name = run().problems[i].name;
    const html = /<div class="task-page unread-page">[\s\S]*?<details/.exec(app.innerHTML)?.[0] + /<nav class="tasks">[\s\S]*?<\/nav>/.exec(app.innerHTML)?.[0];
    const text = run().problems.reduce((t, pr) => t.split(pr.name.zh).join('').split(pr.name.en).join(''), html);
    if (!html.includes(name.zh) || /c:sel:|c:attempt|beliefs|≈|class="t-subs"><i/.test(html) || topicWords.some(w => text.includes(w))) fail('unread page leaks: ' + html);
  }
  click('c:over'); key('Escape');
  key('a'); check('focus a');
  if (focusRow()?.i !== 0 || !focusRow().unread) fail('a did not pick problem A');
  if (!/<kbd>W<\/kbd>/.test(focusRow().html)) fail('no key hint on the picked row');
  key('t'); if (nEvents() !== ev0) fail('t on an unread problem acted (no enabled button)');
  key('r'); if (nEvents() !== ev0) fail('r still reads');
  key('w'); check('key read'); stats.keyContestActs++;
  if (focusRow()?.unread !== false || !run().events.some(e => e.kind === 'read' && e.problem === 0)) fail('w did not read A');
  checkUnread('key read'); checkTable('key read');
  const chips = enabled().filter(a => a.startsWith('c:sel:0:')).map(a => Number(a.split(':')[3]));
  if (!chips.length) fail('no chips on A');
  const j = chips[chips.length - 1];
  const chipCls = () => new RegExp(`data-action="c:sel:0:${j}" [^>]*class="([^"]*)"`).exec(app.innerHTML)[1];
  const before = chipCls();
  if (/class="sub (failed )?sel/.test(app.innerHTML)) fail('a subtask is ticked by default');
  const idle = nEvents(); key('w'); if (nEvents() !== idle) fail('w wrote with nothing ticked');
  key(String(j + 1)); check('key chip');
  if (chipCls() === before) fail(`digit ${j + 1} did not toggle chip`);
  if (!/\bsel\b/.test(chipCls())) key(String(j + 1)); // make sure something is ticked
  const e0 = nEvents();
  if (enabled().includes('c:attempt:0')) {
    key('w'); check('key write'); stats.keyContestActs++;
    if (nEvents() <= e0) fail('w did not write A');
  }
  key('R', { shift: true }); check('shift R'); stats.keyContestActs++;
  if (rows().some(r => r.unread)) fail('Shift+R did not read the rest');
  const e1 = nEvents();
  key('B', { shift: true }); check('shift B');
  if (enabled().length && nEvents() <= e1 && !saved().pendingContest.finished) fail('Shift+B did not rest');
  key('b'); if (focusRow()?.i !== 1) fail('b did not pick problem B');
  // Problem pages: the contest opens on the overview, Enter opens the picked problem, Backspace goes back.
  if (!app.innerHTML.includes('class="problems"')) fail('the contest does not open on the overview');
  key('v'); check('problem page');
  if (app.innerHTML.includes('class="problems"') || !app.innerHTML.includes('task-page')) fail('v did not open the problem page');
  key('a'); if (!/<h2>A\. /.test(app.innerHTML)) fail('a letter did not switch the open problem');
  key('b'); const e2 = nEvents(); key('Enter'); if (nEvents() !== e2 || !app.innerHTML.includes('task-page')) fail('Enter did something on a problem page');
  if (!/class="task over [^>]*>.*?<kbd>Backspace<\/kbd><\/button>/.test(app.innerHTML)) fail('no key hint on 總覽');
  key('Backspace'); check('key back');
  if (!app.innerHTML.includes('class="problems"') || focusRow()?.i !== 1) fail('Backspace did not go back to the overview');
  if (!/<p class="key-line/.test(app.innerHTML)) fail('no key line');
  key('Enter'); if (!/<h2>B\. /.test(app.innerHTML)) fail('Enter did not open the picked problem');
  key('Escape');
  if (!app.innerHTML.includes('class="problems"') || focusRow()?.i !== 1) fail('Esc did not go back to the overview');
  key('ArrowDown'); if (focusRow()?.i !== 2) fail('ArrowDown did not pick the next problem'); key('b');
  key('Escape'); if (focusRow()) fail('Esc did not unpick');
  // Finish with the mouse, then Enter continues past the result screen.
  for (let s = 0; s < 500 && !app.innerHTML.includes('c:finish'); s++) click('c:end');
  key('Enter'); check('key finish');
  if (app.innerHTML.includes('"c:')) fail('Enter did not continue past the results');
  console.log({ phase3: 'ok', ...stats });
}

// Phase 4: a same-week multi-day contest (IOI) by hand: banner, a 下一天 screen
// after each day but the last (survives a reload, Enter presses it), then the
// results. And the last week of the game: its journal stays up behind 看結局.
{
  const { newGame } = await import(new URL('../src/core/game.js', import.meta.url));
  const { roundGap } = await import(new URL('../src/core/contestSession.js', import.meta.url));
  const { weekInfo, TOTAL_WEEKS } = await import(new URL('../src/core/calendar.js', import.meta.url));
  const body = { tagName: 'BODY' };
  const key = (k) => docListeners.keydown({ key: k, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, repeat: false, target: body, preventDefault() {} });
  const fail = (what) => { console.log(app.innerHTML.slice(0, 3000)); throw new Error('phase 4: ' + what); };
  let reloads = 200;
  const reload = async () => { await import(new URL(`../src/ui/app.js?reload=${++reloads}`, import.meta.url)); check('phase 4 reload'); };
  const ev = SCHEDULE.find(e => e.type === 'contest' && (CONTESTS[e.id].days ?? 1) > 1 && roundGap(CONTESTS[e.id]) === 0 && typeof CONTESTS[e.id].entry === 'string');
  if (!ev) fail('no same-week multi-day contest in the data');
  const def = CONTESTS[ev.id];
  const s = newGame({ seed: 4242, name: '測試', backgroundId: 'ordinary' });
  s.week = ev.week;
  const year = weekInfo(ev.week).year;
  if (def.entry !== 'open') s.player.qualifications.push(`${def.entry}@${year}`);
  store['toi-sim-save'] = JSON.stringify(s);
  store['toi-sim-lang'] = 'zh';
  await reload();
  click('next'); check('multi-day week');
  await reload();
  key('Enter'); check('key enter multi-day');
  if (!app.innerHTML.includes('c:end')) fail('Enter did not enter the contest');
  let breaks = 0;
  for (let d = 0; d < def.days; d++) {
    for (let k = 0; k < 500 && !/c:nextday|c:finish/.test(app.innerHTML); k++) click('c:end');
    if (d + 1 < def.days) {
      if (!app.innerHTML.includes('c:nextday')) fail(`no 下一天 after day ${d + 1}`);
      if (!new RegExp(`Day ${d + 1} 結束`).test(app.innerHTML) || !/累計/.test(app.innerHTML) || !/你的猜測/.test(app.innerHTML)) fail('day-end screen content');
      if (JSON.parse(store['toi-sim-save']).pendingContest.dayOver !== true) fail('day break not saved');
      await reload();
      if (!app.innerHTML.includes('c:nextday')) fail('day break lost on reload');
      key('Enter'); check('key next day'); breaks++;
      if (!new RegExp(`Day ${d + 2} / ${def.days}`).test(app.innerHTML)) fail(`Day ${d + 2} did not start`);
    }
  }
  if (!/成績揭曉/.test(app.innerHTML)) fail('no results after the last day');
  click('c:finish'); check('multi-day finish');
  if (breaks !== def.days - 1) fail('day breaks');

  // The last week.
  const e = newGame({ seed: 4343, name: '測試', backgroundId: 'ordinary' });
  e.week = TOTAL_WEEKS - 1;
  store['toi-sim-save'] = JSON.stringify(e);
  await reload();
  click('next'); check('last week');
  for (let k = 0; k < 5 && app.innerHTML.includes('data-action="enter"'); k++) {
    click('enter'); click('c:auto'); click('c:finish');
  }
  if (!app.innerHTML.includes('data-action="ending"') || /再玩一次/.test(app.innerHTML)) fail('the ending did not wait for 看結局');
  if (!/log-week/.test(app.innerHTML) || !/高中三年結束了/.test(app.innerHTML)) fail('last week log / banner');
  await reload();
  if (!app.innerHTML.includes('data-action="ending"')) fail('看結局 lost on reload');
  key('Enter'); check('key ending');
  if (!/再玩一次/.test(app.innerHTML)) fail('Enter did not show the ending');
  console.log({ phase4: 'ok', contest: def.id, breaks });
}

// Phase 5: the 📜 紀錄 (history) screen. Mid-game (button, H and Esc, both
// downloads: no-ops on this stub, real with a fake Blob / <a download>), from
// the 進入比賽 banner, never inside a live contest, on the ending screen and
// with an old save whose log has only messages.
{
  const { newGame, advanceWeek, seeEnding } = await import(new URL('../src/core/game.js', import.meta.url));
  const { makeAutoPlanner } = await import(new URL('../src/core/autoplay.js', import.meta.url));
  const { weekInfo } = await import(new URL('../src/core/calendar.js', import.meta.url));
  const body = { tagName: 'BODY' };
  const key = (k, o = {}) => docListeners.keydown({ key: k, shiftKey: !!o.shift, ctrlKey: false, metaKey: false, altKey: false, repeat: false, target: body, preventDefault() {} });
  const fail = (what) => { console.log(app.innerHTML.slice(0, 3000)); throw new Error('phase 5: ' + what); };
  let reloads = 300;
  const reload = async () => { await import(new URL(`../src/ui/app.js?reload=${++reloads}`, import.meta.url)); check('phase 5 reload'); };
  const inHistory = () => app.innerHTML.includes('data-action="history-back"');
  const stats = { opened: 0, downloads: 0, contestsShown: 0 };
  const checkHistory = (s, where) => {
    check('history ' + where);
    if (!inHistory() || !/📜/.test(app.innerHTML)) fail('history screen not shown: ' + where);
    for (const a of ['dl-text', 'dl-json']) if (!app.innerHTML.includes(`data-action="${a}"`)) fail(`no ${a} button: ${where}`);
    for (const e of s.log) if (!app.innerHTML.includes(e.label.zh) && !app.innerHTML.includes(e.label.en)) fail(`week ${e.week} missing: ${where}`);
    const nContests = (app.innerHTML.match(/class="hcontest"/g) ?? []).length;
    if (nContests !== s.results.length) fail(`${nContests} contests shown, ${s.results.length} played: ${where}`);
    if (s.results.some((r) => r.days) && !/<details><summary>(題目與評測紀錄|Problems and verdicts)/.test(app.innerHTML)) fail('no expandable contest detail: ' + where);
    if (s.log.some((e) => e.stats) && !/<polyline class="skill"/.test(app.innerHTML)) fail('no trend chart: ' + where);
    if (/"c:/.test(app.innerHTML) || app.innerHTML.includes('data-action="next"')) fail('week / contest controls on the history screen: ' + where);
    stats.opened++;
    stats.contestsShown += nContests;
  };
  const headless = (seed, weeks) => {
    const plan = makeAutoPlanner('grinder');
    const s = newGame({ seed, name: '測試', backgroundId: 'early_coder' });
    while (!s.ending && s.week < weeks) advanceWeek(s, plan(s));
    return s;
  };

  // Mid-game.
  const mid = headless(55, 70);
  if (!mid.results.length) fail('expected a contest by week 70');
  store['toi-sim-save'] = JSON.stringify(mid);
  store['toi-sim-lang'] = 'zh';
  await reload();
  if (!app.innerHTML.includes('data-action="history"')) fail('no 紀錄 button on the week screen');
  click('history'); checkHistory(mid, 'mid-game click');
  if (!/計畫：/.test(app.innerHTML) || !/專注/.test(app.innerHTML)) fail('plan / focus not shown');
  if (!/(壓力|體力|動力) [+−]\d/.test(app.innerHTML)) fail('no stat changes shown');
  if (!/<table class="term-table">/.test(app.innerHTML) || !/高一上學期/.test(app.innerHTML)) fail('term grouping');
  click('lang'); checkHistory(mid, 'English'); if (!/fall term/.test(app.innerHTML)) fail('English term label'); click('lang');
  // Downloads on a stub without a DOM: nothing happens, nothing breaks.
  click('dl-text'); click('dl-json'); checkHistory(mid, 'stub downloads');
  // With a fake Blob / object URL / <a>: one file per click.
  const saved = { createElement: document.createElement, Blob: globalThis.Blob, createObjectURL: URL.createObjectURL, revoke: URL.revokeObjectURL };
  const files = [];
  globalThis.Blob = class { constructor(parts, o) { this.text = parts.join(''); this.type = o?.type; } };
  URL.createObjectURL = (b) => { files.push({ blob: b }); return 'blob:fake'; };
  URL.revokeObjectURL = () => {};
  document.createElement = (tag) => ({ tag, click() { files.at(-1).name = this.download; stats.downloads++; }, remove() {} });
  try {
    click('dl-text'); click('dl-json');
  } finally {
    document.createElement = saved.createElement; globalThis.Blob = saved.Blob; URL.createObjectURL = saved.createObjectURL; URL.revokeObjectURL = saved.revoke;
  }
  if (files.length !== 2 || !files.every((f) => f.name)) fail('downloads did not happen');
  const [txt, json] = files;
  if (!/\.txt$/.test(txt.name) || !/\.json$/.test(json.name)) fail('download names: ' + files.map((f) => f.name));
  for (const e of mid.log) if (!txt.blob.text.includes(e.label.zh)) fail('text export misses ' + e.label.zh);
  if (/undefined|NaN|\[object Object\]/.test(txt.blob.text)) fail('bad text export');
  if (JSON.parse(json.blob.text).log.length !== mid.log.length) fail('JSON export');
  // Esc goes back, H toggles.
  key('Escape'); check('history esc');
  if (inHistory() || !app.innerHTML.includes('data-action="next"')) fail('Esc did not go back to the week');
  key('h'); checkHistory(mid, 'H key');
  key('H'); if (inHistory()) fail('H did not close the history');
  click('history'); click('history-back'); if (inHistory() || !app.innerHTML.includes('data-action="next"')) fail('Back button');
  // Help lists the shortcut.
  key('?'); if (!/紀錄/.test(helpEl.innerHTML)) fail('help has no history shortcut'); key('Escape');

  // From the 進入比賽 banner (not inside the contest), and never inside a live contest.
  const reg = SCHEDULE.find((ev) => ev.type === 'contest' && CONTESTS[ev.id].entry === 'open');
  const cs = headless(56, reg.week);
  store['toi-sim-save'] = JSON.stringify(cs);
  await reload();
  click('next'); check('banner week');
  if (!app.innerHTML.includes('data-action="enter"')) fail('expected the 進入比賽 banner');
  key('h'); checkHistory(JSON.parse(store['toi-sim-save']), 'banner');
  key('Escape'); if (!app.innerHTML.includes('data-action="enter"')) fail('Esc did not return to the banner');
  click('enter'); check('entered');
  key('h'); click('history');
  if (inHistory()) fail('history opened inside a live contest');
  click('c:auto'); click('c:finish'); check('after contest');
  click('history'); checkHistory(JSON.parse(store['toi-sim-save']), 'after a contest');
  click('history-back');

  // Ending: behind 看結局 and on the ending screen.
  const end = headless(57, 999);
  store['toi-sim-save'] = JSON.stringify(end);
  await reload();
  if (!app.innerHTML.includes('data-action="ending"')) fail('expected 看結局');
  key('h'); checkHistory(end, 'ending banner'); key('Escape');
  click('ending'); if (!/再玩一次/.test(app.innerHTML)) fail('ending screen');
  if (!app.innerHTML.includes('data-action="history"')) fail('no 紀錄 button on the ending screen');
  click('history'); checkHistory(end, 'ending screen');
  if (!/高三下學期/.test(app.innerHTML)) fail('last term missing');
  key('Enter'); if (!inHistory()) fail('Enter on the history screen left it');
  key('Escape'); if (!/再玩一次/.test(app.innerHTML)) fail('Esc did not return to the ending');
  click('history'); click('dl-text'); click('dl-json'); click('history-back');
  if (!/再玩一次/.test(app.innerHTML)) fail('Back did not return to the ending');

  // An old save: log entries with only messages, short results.
  const old = headless(58, 60);
  delete old.startStats;
  for (const e of old.log) { delete e.plan; delete e.focus; delete e.stats; }
  for (const r of old.results) { delete r.days; delete r.dayEvent; delete r.weeks; }
  store['toi-sim-save'] = JSON.stringify(old);
  await reload();
  click('history'); checkHistory(old, 'old save');
  if (/<polyline/.test(app.innerHTML)) fail('old save drew a chart from nothing');
  click('history-back'); check('old save back');
  // A brand-new game: nothing yet.
  store['toi-sim-save'] = JSON.stringify(newGame({ seed: 59, name: '測試' }));
  await reload();
  click('history'); check('empty history');
  if (!/還沒有紀錄/.test(app.innerHTML)) fail('empty history message');
  key('Escape');
  console.log({ phase5: 'ok', weekLabels: weekInfo(0).label.zh, ...stats });
}

// Phase 6: the week animation. The state is saved at once, the old screen stays
// until the timer or any input, and that input does nothing else.
{
  const fail = (what) => { throw new Error('phase 6: ' + what); };
  const { newGame: ng } = await import(new URL('../src/core/game.js', import.meta.url));
  const added = [];
  app.querySelectorAll = () => [];
  app.querySelector = (q) => (q === '.main-screen' ? { classList: { add: (c) => added.push(c) } } : null);
  const saved = () => JSON.parse(store['toi-sim-save']);
  const key = (k, repeat = false) => docListeners.keydown({ key: k, repeat, target: { tagName: 'BODY' }, preventDefault() {} });
  store['toi-sim-save'] = JSON.stringify(ng({ seed: 5, name: '測試', backgroundId: 'ordinary' }));
  store['toi-sim-anim'] = 'on';
  await import(new URL('../src/ui/app.js?reload=anim', import.meta.url));
  const before = app.innerHTML;
  key('Enter');
  if (saved().week !== 1 || app.innerHTML !== before || !added.includes('playing')) fail('animation did not hold the old screen');
  key('Enter', true); if (app.innerHTML !== before) fail('holding Enter skipped the animation');
  key('Enter'); check('after animation');
  if (app.innerHTML === before || saved().week !== 1) fail('Enter should only skip the animation');
  key('Enter');
  await new Promise((r) => setTimeout(r, 1200)); check('timer');
  if (saved().week !== 2 || !/第 3 \/ 156 週/.test(app.innerHTML)) fail('the timer did not finish the week');
  click('anim'); key('Enter');
  if (saved().week !== 3 || !/第 4 \/ 156 週/.test(app.innerHTML)) fail('with animations off a week should show at once');
  console.log({ phase6: 'ok' });
}
