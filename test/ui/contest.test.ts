// The contest screens: rounds, days, the TOI selection, keyboard and mouse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { startApio } from '../../demo/apio/paper.ts';
import { nextMock, startCamp } from '../../demo/toi-camp/paper.ts';
import { autoPlan } from '../../src/core/autoplay.ts';
import { weekInfo } from '../../src/core/calendar.ts';
import { stressChoices } from '../../src/core/contestSession.ts';
import { advanceWeek } from '../../src/core/game.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { TOPICS } from '../../src/data/topics.ts';
import { SAVE, $, $$, browser, button, click, enabled, has, key, load, pointer, saved, sleep, store, text } from './harness.ts';
import { checkTable, checkUnread, gameAt, isLive, leaveTimeOver, playDay, tickOne, weekOf } from './play.ts';

const toContest = (weeks: number) => {
  for (let w = 0; w < weeks && !has('enter'); w++) {
    if (has('card')) click('card');
    click('next');
  }
  assert.ok(has('enter'), 'no contest came');
};

test('TOI 一階: two rounds, weeks apart, over reloads', () => {
  load(gameAt(weekOf('toi1'), { seed: 4321, skill: 60, qualified: ['toi1@0'] }));
  toContest(1);
  assert.match(text(), /第 1 場開始了/);
  load();
  click('enter');
  assert.match(text('header'), /第 1 場 \/ 2/);
  playDay();
  load();
  assert.match(text(), /第 1 場結束/);
  assert.match(text(), /累計/);
  assert.match(text(), /暫列第 \d+ \/ \d+ 名/);
  click('contest:finish');
  assert.match(text('.soon'), /二模/);
  load();
  toContest(CONTESTS.toi1.dayGap!);
  assert.match(text(), /第 2 場開始了/);
  click('enter');
  assert.match(text('header'), /第 2 場 \/ 2/);
  click('lang');
  assert.match(text('header'), /Round 2 \/ 2/);
  click('lang');
  playDay();
  assert.match(text('h1'), /成績揭曉/);
  assert.match(text(), /複選成績 = 模擬競試 [\d.]+（\d+ \+ \d+ \/ \d+）× 80% \+ 平時 [\d.]+ × 20% = [\d.]+ 分/);
  assert.match(text(), /平時成績 [\d.]+ = 基本/);
  assert.match(text(), /錄取線 [\d.]+ 分/);
  assert.deepEqual($$('h3').map((h) => h.textContent), ['第 1 場', '第 2 場']);
  click('contest:finish');
  assert.equal($$('h3').length, 0, 'the details are gone from the main screen');
  click('history');
  assert.match(text(), /複選成績 = 模擬競試/);
  assert.ok($$('h3').some((h) => h.textContent.startsWith('第 2 場')));
});

test('二階, APIO, and the 決選 on a card', () => {
  // A strong player who made it through 一階.
  let game = null;
  for (let seed = 1; seed < 80 && !game; seed++) {
    const s = gameAt(weekOf('toi1'), { seed, skill: 80, qualified: ['toi1@0'] });
    s.player.speed = s.player.debug = 80;
    while (s.week < weekOf('toi2')) advanceWeek(s, autoPlan(s));
    if (s.player.qualifications.includes('toi2@0')) game = s;
  }
  assert.ok(game);
  load(game);
  const auto = () => { toContest(6); click('enter'); click('contest:auto'); };
  auto();
  click('contest:finish');
  auto();
  assert.match(text(), /第二階段（目前）= 模擬競試 [\d.]+（\d+ \+ \d+ \/ \d+）× 75% \+ 平時 [\d.]+ × 15% \+ APIO（待公布）× 10%/);
  assert.match(text('.gap'), /國手名單：APIO 之後的決選公布/);
  assert.match(text(), /暫列第 \d+ \/ 12 名/);
  load();
  click('contest:finish');
  assert.match(text('.soon'), /TOI 決選結果公布/);
  assert.ok(!saved().player.qualifications.some((q) => q.startsWith('ioi@')));
  auto();
  assert.match(text(), /公布 TOI 決選結果/);
  assert.match(text(), /APIO 臺灣隊內第 \d+ 名。隊內前 6 名（含同分）/);
  click('contest:finish');
  // Event cards from the APIO week can come before the 決選 card.
  for (let i = 0; i < 5 && has('card') && !/TOI 決選/.test(text('.moment')); i++) click('card');
  assert.match(text('.moment'), /📋 TOI 決選.*決選成績 = 複選 [\d.]+ × 40% \+ 第二階段 [\d.]+ × 60% = [\d.]+ 分/s);
  assert.match(text('.gap'), /入選國手/);
  const final = saved().results.find((r) => r.contestId === 'toiFinal')!;
  assert.equal($$('.moment tbody tr').length, 12);
  assert.equal($$('.moment tr.you').length, 1);
  assert.equal($$('.moment tr.teamLine').length, 1);
  assert.equal(saved().player.qualifications.includes('ioi@0'), final.rank <= 4);
  click('lang');
  assert.match(text('.moment'), /TOI Final Selection.*Final = stage 1/s);
  click('lang');
  click('card');
  assert.ok(!has('card') || !/TOI 決選/.test(text('.moment')));
});

test('IOI: each day but the last ends behind 下一天', () => {
  const week = weekOf('ioi');
  load(gameAt(week, { seed: 4242, qualified: [`ioi@${weekInfo(week).year}`] }));
  click('next');
  key('Enter');
  const { days = 1 } = CONTESTS.ioi;
  for (let d = 1; d <= days; d++) {
    assert.match(text('header'), new RegExp(`Day ${d} / ${days}`));
    click('contest:end');
    if (d === days) break;
    load();
    assert.match(text(), new RegExp(`Day ${d} 結束`));
    assert.match(text(), /累計.*你的猜測/s);
    key('Enter');
  }
  assert.match(text('h1'), /成績揭曉/);
  key('Enter');
  assert.equal(saved().pendingContest, null);
});

/** A live open contest, not touched yet. */
function openContest(game = gameAt(weekOf('regional'), { skill: 55 })) {
  load(game);
  key('Enter');
  assert.ok(has('enter'));
  key('Enter');
  assert.ok(isLive());
}
const run = () => saved().pendingContest!.run!;
const events = () => run().events.length;
const focused = () => $('.problems tr.focused')?.dataset.problem ?? null;

test('unread problems leak nothing on their pages or in the task list', () => {
  openContest();
  const names = run().problems.flatMap((p) => [p.name.zh, p.name.en]);
  run().problems.forEach((p, i) => {
    click(`contest:open:${i}`);
    const shown = text('.page') + text('nav.tasks');
    assert.ok(shown.includes(p.name.zh));
    const rest = names.reduce((t, n) => t.replaceAll(n, ''), shown);
    assert.ok(!/≈/.test(rest) && !TOPICS.some((t) => rest.includes(t.zh)), rest);
    assert.equal($$('.page .chip, .boxes i').length, 0);
  });
});

test('a contest from the keyboard', () => {
  openContest();
  const before = events();
  key('t');
  key('Enter');
  assert.equal(events(), before, 'no problem is picked yet');
  key('a');
  assert.equal(focused(), '0');
  assert.match(button('contest:read:0')!.textContent, /W$/, 'the picked problem shows its keys');
  key('t'); // needs a read problem
  key('r'); // reads nothing since the keys changed
  assert.equal(events(), before);
  key('w');
  assert.ok(run().progress[0].read);
  checkUnread();
  checkTable();

  assert.equal($$('.chip[data-state="picked"]').length, 0, 'nothing is ticked by default');
  const idle = events();
  key('w');
  assert.equal(events(), idle, 'nothing is ticked, so nothing is written');
  const j = Number(enabled('contest:toggle:0:').at(-1)!.split(':')[3]);
  key(String(j + 1));
  assert.equal(button(`contest:toggle:0:${j}`)!.dataset.state, 'picked');
  key('w');
  assert.equal(events(), idle, 'choosing how long to think costs no time');
  assert.match(text('dialog[open]'), /稍微想想.*認真思考.*深入思考.*All in/s);
  key('1');
  assert.ok(events() > idle);
  assert.equal(run().events.at(-1)?.kind, 'think');
  key('Escape');

  key('R', { shiftKey: true });
  assert.equal($$('.unread').length, 0);
  key('B', { shiftKey: true });
  assert.ok(run().events.some((e) => e.kind === 'rest'));
  key('b');
  assert.equal(focused(), '1');

  key('v');
  assert.ok(!$('.problems'));
  key('a');
  assert.match(text('h2'), /^A\. /);
  key('b');
  const open = events();
  key('Enter');
  assert.ok(events() === open && $('.page'), 'Enter does nothing on a problem page');
  assert.match(button('contest:overview')!.textContent + text('nav.tasks'), /Backspace/);
  key('Backspace');
  assert.equal(focused(), '1');
  key('Enter');
  assert.match(text('h2'), /^B\. /);
  key('Escape');
  assert.equal(focused(), '1');
  key('ArrowDown');
  assert.equal(focused(), '2');
  key('Escape');
  assert.equal(focused(), null);

  click('contest:end');
  key('Enter');
  assert.equal(saved().pendingContest, null, 'Enter continues past the results');
});

test('simplification shows only the current estimate until the player pays for it', () => {
  load(startCamp('toi1', 19, 64));
  click('contest:read');
  key('a');
  key('4');
  key('w');
  key('2');
  assert.match(text('dialog'), /實作約 39 分鐘.*簡化解法.*有機會減少實作時間/s);
  assert.equal(enabled('contest:think:').length, 4);
  assert.doesNotMatch(text('dialog'), /35 分鐘|35′/);
  assert.doesNotMatch(button('contest:think:0:5')!.textContent, /→|%|′/);
  key('1');
  assert.match(text('dialog'), /解法簡化好了.*這次想了 4 分鐘.*實作約 35 分鐘/s);
  assert.equal(enabled('contest:think').length, 0);
  key('Escape');
});

test('a partial solution can be simplified without dropping the original goal', () => {
  load(startCamp('toi1', 19, 64));
  click('contest:read');
  key('c');
  key('5');
  key('w');
  key('2');
  assert.match(text('dialog'), /實作約 10 分鐘.*簡化部分分解法.*子題 5 · \+100 分/s);
  const original = run();
  click('contest:aim:2:true');
  assert.match(text('dialog'), /有機會減少實作時間/);
  assert.equal(enabled('contest:think:').length, 4);
  key('s');
  assert.match(text('dialog'), /子題 5 · \+100 分 · 大概會很難寫/);
  key('s');
  assert.deepEqual(run(), original);
  key('2');
  assert.match(text('dialog'), /解法簡化好了.*滿分解也有了新線索.*實作約 9 分鐘.*子題 5 · \+100 分/s);
  assert.ok(!has('contest:aim:2:true'));
  const after = run();
  assert.equal(after.t - original.t, 4);
  assert.equal(after.thinkingStreak?.minutes, 5);
  assert.equal(after.thinkingStreak?.simplifying, 4);
  assert.equal(after.events.at(-1)!.inspiration, 'progress');
  assert.ok(after.progress[2].thinking!.ideas[4]!.remaining < original.progress[2].thinking!.ideas[4]!.remaining);
  assert.equal(after.progress[2].score, 0);
  key('2');
  assert.match(text('dialog'), /好像會了.*這次想了 7 分鐘.*實作約 63 分鐘.*簡化解法/s);
  key('1');
  assert.match(text('dialog'), /還在想有沒有更簡單的寫法.*實作約 63 分鐘.*快想通了/s);
  key('3');
  assert.match(text('dialog'), /解法簡化好了.*實作約 44 分鐘/s);
  key('w');
  assert.deepEqual(run().progress[2].draft?.set, [4]);
});

test('an unfinished simplification survives a switch and reload, and the partial solution stays writable', () => {
  const game = startCamp('toi1', 19, 64);
  game.pendingContest!.run!.me.impl = 0;
  load(game);
  click('contest:read');
  key('c');
  key('5');
  key('w');
  key('2');
  key('s');
  key('1');
  assert.match(text('dialog'), /本題共想了 14 分鐘.*實作約 14 分鐘.*簡化解法 · 有點方向/s);
  const partial = run().progress[2].thinking!.ideas[0]!;
  assert.equal(partial.simplification?.minutes, 5);
  key('s');
  key('1');
  assert.deepEqual(run().progress[2].thinking!.ideas[0], partial);
  key('Escape');
  load();
  key('c');
  key('5');
  key('w');
  key('s');
  assert.match(text('dialog'), /簡化解法 · 有點方向/);
  key('1');
  assert.match(text('dialog'), /本題共想了 24 分鐘.*實作約 14 分鐘.*簡化解法 · 快想通了/s);
  key('w');
  assert.deepEqual(run().progress[2].draft?.set, [0]);
  assert.equal(run().lastSubmit, null);
});

test('a simplification that saves no time still leaves the original solution ready', () => {
  load(startCamp('toi1', 0, 64));
  click('contest:read');
  key('a');
  key('5');
  key('w');
  key('2');
  assert.match(text('dialog'), /實作約 49 分鐘/);
  key('4');
  assert.match(text('dialog'), /沒想到更簡單的寫法.*實作約 49 分鐘/s);
  assert.equal(enabled('contest:think:').length, 0);
  key('w');
  assert.deepEqual(run().progress[0].draft?.set, [4]);
});

test('an unfinished solution gives only a coding impression in both languages', () => {
  load(startCamp('toi1', 19, 64));
  click('contest:read');
  key('b');
  key('4');
  key('w');
  key('1');
  assert.match(text('dialog'), /大概會很難寫/);
  assert.doesNotMatch(text('dialog'), /實作約/);
  key('Escape');
  const line = 'tr[data-problem="1"] .planLine';
  assert.match(text(line), /大概會很難寫/);
  assert.doesNotMatch(text(line), /實作約/);
  key('Enter');
  assert.match(text('[data-solo="3"]'), /大概會很難寫/);
  assert.doesNotMatch(text('.subtasks'), /~\d+′/);
  click('lang');
  key('w');
  assert.match(text('dialog'), /Probably hard to code/);
  assert.doesNotMatch(text('dialog'), /min to code/);
  key('2');
  assert.match(text('dialog'), /~51 min to code.*May reduce coding time/s);
  key('Escape');
  click('lang');
});

test('a partial idea can be banked, reloaded and improved into the original goal', () => {
  const game = startCamp('toi1', 19, 64);
  load(game);
  click('contest:read');
  key('c');
  key('5');
  key('w');
  key('2');
  assert.match(text('dialog'), /部分分解法.*這次想了 9 分鐘/s);
  assert.match(text('dialog'), /子題 1 · \+7 分.*子題 5 · \+100 分/s);
  assert.match(text('dialog'), /子題 1 · \+7 分 · 實作約 10 分鐘/);
  assert.match(text('dialog'), /子題 5 · \+100 分 · 大概會很難寫/);
  assert.doesNotMatch(text('dialog'), /實作約 63 分鐘/);
  const savedIdea = run();
  key('Escape');
  key('b');
  assert.match(text('tr[data-problem="2"]'), /有解法/);
  load();
  assert.deepEqual(run(), savedIdea);
  key('c');
  key('5');
  key('w');
  assert.match(text('dialog'), /部分分解法/);
  key('3');
  assert.match(text('dialog'), /好像會了.*這次想了 10 分鐘.*本題共想了 19 分鐘/s);
  assert.match(text('dialog'), /實作約 63 分鐘/);
  key('1');
  assert.match(text('dialog'), /解法簡化好了.*實作約 38 分鐘/s);
  assert.equal(enabled('contest:think').length, 0);
  key('w');
  assert.deepEqual(run().progress[2].draft?.set, [4]);
  assert.equal(run().lastSubmit, null);
});

test('thinking reveals estimates, a blind spot survives changing tabs and rest clears it', () => {
  load(startCamp('toi1', 19, 64));
  click('contest:read');
  assert.doesNotMatch(text(), /提早停下|盲點/);
  key('d');
  key('6');
  assert.match(text('tr[data-problem="3"] .planLine'), /還沒想過・\+100 分/);
  click('lang');
  key('w');
  assert.match(text('dialog'), /Not explored/);
  assert.doesNotMatch(text(), /stop early|tunnel vision/i);
  key('Escape');
  click('lang');
  key('Enter');
  assert.match(text('.page'), /估計難度.*還沒想過/s);
  assert.doesNotMatch(text('.page'), /實作約|~\d+′|≈\d/);
  key('w');
  assert.match(text('dialog'), /還沒想過/);
  assert.doesNotMatch(text('dialog'), /實作約|提早停下|盲點/);
  key('4');
  assert.match(text('dialog'), /這次想了 13 分鐘.*實作約/s);
  assert.match(text('dialog'), /子題 6 · \+100 分 · 對實作會多複雜還沒有概念/);
  assert.doesNotMatch(text('dialog'), /提早停下|盲點/);
  key('4');
  assert.match(text('dialog'), /本題共想了 45 分鐘.*陷入盲點/s);
  assert.deepEqual(enabled('contest:think:'), []);
  assert.ok(enabled('contest:write:3').length);
  const blocked = run();
  key('1');
  key('Escape');
  key('a');
  key('d');
  key('w');
  assert.match(text('dialog'), /陷入盲點/);
  assert.deepEqual(run(), blocked);
  key('s');
  assert.equal(enabled('contest:think:').length, 4);
  assert.deepEqual(run(), blocked);
  key('s');
  assert.deepEqual(enabled('contest:think:'), []);
  click('contest:rest');
  assert.ok(!$('dialog'));
  key('w');
  assert.equal(enabled('contest:think:').length, 4);
  assert.match(text('dialog'), /本題共想了 45 分鐘/);
  assert.deepEqual(run().progress[3].thinking, blocked.progress[3].thinking);
  key('Escape');
});

test('all in closes the dialog at time over and does not silently submit anything', () => {
  const game = startCamp('toi1', 19, 64);
  game.pendingContest!.run!.duration = 15;
  load(game);
  click('contest:read');
  key('d');
  key('6');
  key('w');
  key('4');
  assert.ok(!$('dialog'));
  assert.match(text('.verdict'), /TIME OVER/);
  assert.equal(saved().pendingContest!.days[0].run.score, 0);
  leaveTimeOver();
});

test('writing keeps one draft across reloads and choosing how to test costs no time', () => {
  openContest(gameAt(weekOf('regional'), { skill: 100 }));
  key('a');
  key('w');
  assert.ok(!has('contest:test:0'));
  key('1');
  key('w');
  const start = run().t;
  key('2');
  assert.match(text('dialog'), /好像會了，要直接開始寫嗎/);
  assert.ok(run().t > start && run().t < start + 15);
  assert.equal(run().progress[0].draft, undefined);
  key('w');
  const written = run();
  assert.ok(written.progress[0].draft);
  assert.equal(written.lastSubmit, null);
  assert.match(button('contest:attempt:0')!.textContent, /直接提交/);
  assert.match(button('contest:test:0')!.textContent, /對拍後提交/);
  assert.deepEqual(enabled('contest:toggle:0:'), []);

  key('t');
  assert.match(text('dialog[open]'), /簡單生.*最多 3 筆.*認真生.*含邊界.*建置.*執行/s);
  assert.doesNotMatch(text('dialog'), /參考解|產生器|待測解/);
  key('w');
  key('Escape');
  assert.ok(!$('dialog'));
  assert.deepEqual(run(), written);

  load();
  assert.deepEqual(run().progress[0].draft, written.progress[0].draft);
  click('contest:test:0');
  click('contest:verify:0:thorough');
  assert.ok(!$('dialog'));
  const after = run();
  assert.ok(after.t > written.t);
  const result = after.events.findLast((e) => e.kind === 'test')!;
  assert.equal(result.scope, 'thorough');
  assert.equal(after.lastSubmit === null, result.mismatch);
});

test('combined checks show the number of solutions, survive cancel and explain missing cases', () => {
  openContest();
  click('contest:read:0');
  const game = saved();
  const live = game.pendingContest!.run!;
  const p = live.problems[0];
  p.testCosts = { reference: 5, script: 2 };
  for (const j of [0, 1]) {
    p.subtasks[j].covers = [];
    p.subtasks[j].checks = [{
      id: 'basic', sources: [], generator: 2, execute: 2, rows: [{ input: String(j), expected: '0' }],
    }];
  }
  live.progress[0].draft = { set: [0, 1], version: 1, verdict: { kind: 'ac' } };
  load(game);
  const written = run();
  click('contest:test:0');
  assert.match(text('dialog'), /抽查 2 個子題.*最多 3 筆.*涵蓋 2 個子題.*建置.*執行/s);
  assert.doesNotMatch(text('dialog'), /basic|verdict|AC|WA/);
  key('Escape');
  load();
  assert.deepEqual(run(), written);
  delete p.subtasks[0].checks;
  load(game);
  assert.match(text(), /子題 1 缺少測資，無法對拍/);
  assert.ok(!has('contest:test:0'));
});

test('the scheduled TOI prelim shows bank limits and checks both selected solutions after reload', () => {
  const game = gameAt(weekOf('toiPrelim'), { seed: 78, skill: 90 });
  game.player.apcs = { conceptLevel: 3, implLevel: 3, implScore: 240 };
  openContest(game);
  const p = run().problems[0];
  assert.ok(p.subtasks[0].checks?.length);
  assert.ok(!text().includes(p.limits!.zh));
  click('contest:read:0');
  click('contest:open:0');
  assert.ok(text().includes(p.limits!.zh));
  assert.ok(text().includes(p.subtasks[0].rule!.zh));
  key('1');
  key('2');
  key('w');
  key('2');
  assert.match(text('dialog'), /有部分分解法/);
  key('2');
  assert.match(text('dialog'), /好像會了/);
  key('w');
  const draft = run().progress[0].draft;
  assert.deepEqual(draft?.set, [0, 1]);
  load();
  assert.deepEqual(run().progress[0].draft, draft);
  click('contest:test:0');
  assert.match(text('dialog'), /抽查 2 個子題.*涵蓋 2 個子題/s);
  click('contest:verify:0:thorough');
  assert.ok(run().events.some(e => e.kind === 'test' && e.scope === 'thorough'));
});

test('an isolated contest shows generated limits after reading and leaves the career save untouched', () => {
  openContest();
  const career = saved();
  const game = structuredClone(career);
  const problem = game.pendingContest!.run!.problems[0];
  assert.ok(problem.limits && problem.subtasks[0].rule);
  let restarted = false;
  load(undefined, { game, restart: () => { restarted = true; } });
  assert.doesNotMatch(text(), /N ≤/);
  click('contest:read:0');
  click('contest:open:0');
  assert.match(text(), /整題範圍.*限制與沿用/s);
  assert.ok(text().includes(problem.limits.zh));
  assert.ok(text().includes(problem.subtasks[0].rule.zh));
  click('contest:auto');
  click('contest:finish');
  assert.ok(restarted);
  assert.deepEqual(saved(), career);
});

test('the APIO preview hides the draw, supports nine subtasks and leaves the career alone', () => {
  const original = gameAt(3);
  const game = startApio(3, 74);
  const host = game.pendingContest!.apio!.host;
  let replay = false;
  load(original, { game, restart: () => { replay = true; } });
  assert.ok(text('header').includes(host.zh));
  assert.doesNotMatch(text(), /整題範圍|重實作|年度難度/);
  click('contest:read');
  click('contest:open:0');
  assert.equal($$('[data-subtask]').length, 9);
  key('9');
  assert.match(text('.planLine'), /\+100/);
  click('lang');
  assert.ok(text('header').includes(host.en));
  click('lang');
  click('contest:auto');
  assert.match(text(), /共 301 人/);
  assert.doesNotMatch(text(), /公布 TOI 決選結果/);
  click('contest:finish');
  assert.ok(replay);
  assert.deepEqual(saved(), original);
});

test('both camp previews keep the first result and never write a career save', () => {
  const original = gameAt(3);
  for (const stage of ['toi1', 'toi2'] as const) {
    const game = startCamp(stage, 4, 70);
    const session = game.pendingContest!;
    const preview = { game, restart: () => nextMock(game) };
    load(original, preview);
    assert.doesNotMatch(text(), /整題範圍/);
    click('contest:read');
    click('contest:open:0');
    assert.ok(text().includes(session.problemsByDay[0][0].limits!.zh));
    click('contest:auto');
    assert.match(text(), /第 1 場結束/);
    click('contest:finish');
    load(undefined, preview);
    assert.match(text('header'), /第 2 場 \/ 2/);
    assert.ok(text('header').includes(String(session.days[0].run.score)));
    click('contest:auto');
    assert.match(text(), stage === 'toi1' ? /複選成績 = 模擬競試/ : /APIO（待公布）/);
    assert.deepEqual(saved(), original);
  }
});

test('a failed submission can be tested without submitting again, even after reload', () => {
  openContest();
  click('contest:read:0');
  const game = saved();
  const live = game.pendingContest!.run!;
  const st = live.progress[0];
  live.problems[0].testKind = 'sequence';
  live.problems[0].subtasks[0].shape = 'all';
  live.problems[0].subtasks[0].complexity = 'normal';
  live.me.debug = 52;
  live.lastSubmit = live.t;
  st.status = 'wa';
  st.pending = [0];
  st.draft = { set: [0], version: 1, verdict: { kind: 'wa', reason: 1 } };
  load(game);
  assert.match(button('contest:attempt:0')!.textContent, /除錯重交/);
  assert.doesNotMatch(button('contest:attempt:0')!.textContent, /%/);
  assert.match(text('tr[data-problem="0"] .planLine'), /約 20 分鐘・成功率 71%/);
  assert.match(button('contest:test:0')!.textContent, /對拍找反例/);
  click('contest:test:0');
  assert.match(text('dialog'), /20′ → 11′.*71% → 95%/);
  click('contest:verify:0:thorough');
  assert.equal(run().lastSubmit, live.t);
  assert.match(button('contest:attempt:0')!.textContent, /除錯重交/);
  assert.doesNotMatch(button('contest:attempt:0')!.textContent, /%/);
  assert.match(text('tr[data-problem="0"] .planLine'), /約 11 分鐘・成功率 95%/);
  assert.ok(!has('contest:test:0'));
});

test('the test dialog warns about running out of repair time without blocking the test', () => {
  openContest();
  click('contest:read:0');
  const game = saved();
  const live = game.pendingContest!.run!;
  live.progress[0].draft = { set: [0], version: 1, verdict: { kind: 'ac' } };
  const [, full] = stressChoices(live, 0);
  const command = 'contest:verify:0:thorough';
  for (const left of [full.minutes - 1, full.minutes, full.minutes + full.repairMinutes]) {
    live.duration = live.t + left;
    load(game);
    click('contest:test:0');
    const buttonFull = button(command)!;
    assert.equal(buttonFull.disabled, left < full.minutes);
    assert.equal(buttonFull.textContent.includes('測完來不及除錯'), left === full.minutes);
    key('Escape');
    assert.equal(run().t, live.t);
  }
});

test('pointing at a subtask shows what a click would change; touching does not', async () => {
  openContest();
  click('contest:read');
  tickOne();
  const chip = $$('.chip').find((b) => b.dataset.state !== 'picked' && !(b as HTMLButtonElement).disabled)!;
  const row = chip.closest('tr')!;
  const point = async (on: Element, type?: string) => { pointer('pointerover', on, type); await sleep(10); };
  await point(chip, 'touch');
  assert.ok(!$('[data-preview]'));
  const game = store.getItem('toi-sim-save');
  await point(chip);
  assert.ok(chip.classList.contains('pointed'));
  assert.match(text('[data-preview]'), /→ 還沒想過・\+\d+ 分/);
  const preview = text('[data-preview]').replace(/^\s*→\s*/, '');
  assert.equal(store.getItem('toi-sim-save'), game);
  click(chip.dataset.action!);
  assert.ok(row.querySelector('.planLine')!.textContent.startsWith(preview), 'the click does what the preview said');
  await point(row);
  assert.ok(!$('[data-preview]') && !$('.pointed'));
});

test('a written solution helps with the next subtask; points that came along do not', () => {
  openContest(gameAt(weekOf('toi1'), { skill: 55, qualified: ['toi1@0'] })); // more subtasks per problem
  key('R', { shiftKey: true });
  const harder = run().problems.findIndex(p => p.difficulty >= 75 && p.subtasks.at(-1)?.dependencies?.length);
  click(`contest:toggle:${harder}:${run().problems[harder].subtasks.length - 1}`);
  click(`contest:plan:${harder}`);
  click(`contest:think:${harder}:5`);
  key('Escape');
  const game = saved();
  const { problems, progress } = game.pendingContest!.run!;
  // Below the player's skill, an authored solution is already at its
  // base writing time. Use a hard target so the time saving is visible.
  const i = harder;
  const j = problems[i].subtasks.length - 1;
  // Only a discovered solution has a numeric coding estimate to compare.
  progress[i].thinking!.ideas[j]!.remaining = 0;
  load(game);
  const sources = problems[i].subtasks[j].dependencies!;
  const from = sources[0].from;
  const row = () => $(`tr[data-problem="${i}"] [data-reuse="${j}"]`)?.textContent;
  const solo = () => Number(/~(\d+)′/.exec(text(`[data-solo="${j}"]`))![1]);
  assert.match(row()!, new RegExp(`先寫出子題 ${from + 1} 可降低難度`));
  click(`contest:open:${i}`);
  assert.match(text(`.page [data-reuse="${j}"]`), /可降低難度/);
  const alone = solo();

  progress[i].solved[from] = true;
  load(game);
  assert.doesNotMatch(row() ?? '', new RegExp(`子題 ${from + 1} (可降低難度|的解法)`));
  for (const other of sources.slice(1)) {
    assert.match(row()!, new RegExp(`先寫出子題 ${other.from + 1} 可降低難度`));
    progress[i].solved[other.from] = true;
  }
  load(game);
  assert.equal(row(), undefined, 'solved, but only along with another one');
  progress[i].implemented![from] = true;
  load(game);
  assert.match(row()!, new RegExp(`可沿用子題 ${from + 1} 的解法`));
  click(`contest:open:${i}`);
  assert.match(text('.page .subtasks'), /已寫出/);
  assert.ok(solo() < alone);
});

test('any problem that was read can be hacked, which ends the work on it', () => {
  openContest();
  key('a');
  key('w');
  click('contest:hack:0');
  assert.ok(run().progress[0].hacked);
  assert.equal(enabled('contest:toggle:0:').length, 0);
  assert.ok(!$('tr[data-problem="0"] [data-reuse]'));
});

test('ending early asks first', () => {
  openContest();
  browser.confirmAnswer = false;
  click('contest:end');
  assert.ok(isLive());
  browser.confirmAnswer = true;
  click('contest:end');
  assert.ok(has('contest:finish'));
});

// ---------- the wait for the judge ----------
const VERDICT = /\b(AC|WA|TLE|MLE)\b/;
/** Everything on the page that a result would change. */
const known = () => [text('.side'), $$('.boxes i').map((x) => x.className).join(), text('.log'), text('.problems') || text('.page')].join('|');
/** In a contest with animations on, write a program. Returns which problem, and what the page showed before. */
function write(seed = 99) {
  store.setItem('toi-sim-anim', 'off'); // no waiting on the way in
  openContest(gameAt(weekOf('regional'), { seed, skill: 95 }));
  click('anim');
  click('contest:read');
  const chip = enabled('contest:toggle:')[0];
  const problem = Number(chip.split(':')[2]);
  click(chip);
  click(`contest:plan:${problem}`);
  click(`contest:think:${problem}:15`);
  const picked = known();
  click(`contest:write:${problem}`);
  return { picked, problem };
}
/** ... and submit it. */
function submit(seed = 99) {
  const { problem } = write(seed);
  key('x');
  const picked = known();
  click(`contest:attempt:${problem}`);
  return { picked, problem };
}

test('writing: the draft only shows when it is written', async () => {
  const { picked, problem } = write();
  assert.match(text('.verdict'), /寫程式中/);
  assert.equal($('[data-screen]')!.dataset.screen, 'write');
  assert.ok($('.hall.pinned'));
  assert.equal(button(`contest:plan:${problem}`)!.textContent, '實作中...');
  assert.equal(known(), picked.replace('查看解法', '實作中...'));
  await sleep(1700);
  assert.match(text('.verdict'), /已寫完，尚未提交/);
  assert.match(button(`contest:attempt:${problem}`)!.textContent, /直接提交/);
});

test('writing a partial solution marks only the active problem, even with keyboard focus elsewhere', () => {
  store.setItem('toi-sim-anim', 'on');
  load(startCamp('toi1', 19, 64));
  click('contest:read');
  key('a');
  key('4');
  key('w');
  key('2');
  key('Escape');
  click('contest:toggle:2:4');
  click('contest:plan:2');
  click('contest:think:2:15');
  assert.match(text('dialog'), /部分分解法/);
  click('contest:write:2');
  assert.match(button('contest:plan:0')!.textContent, /查看解法/);
  assert.equal(button('contest:plan:2')!.textContent, '實作中...');
  key('x');
  assert.match(button('contest:attempt:2')!.textContent, /直接提交/);
  click('lang');
  click('contest:open:0');
  key('w');
  key('w');
  assert.equal(button('contest:plan:0')!.textContent, 'Coding...');
  key('x');
  assert.match(button('contest:attempt:0')!.textContent, /Submit now/);
  click('lang');
});

test('testing first: the dialog closes, the cases run, and only a clean program is judged', async () => {
  const seen = { clean: 0, bug: 0 };
  for (let i = 0; i < 40 && !(seen.clean && seen.bug); i++) {
    const { problem } = write();
    key('x');
    // As if the program had this bug or none.
    const game = saved();
    const { draft } = game.pendingContest!.run!.progress[problem];
    game.rng.state = i * 7919;
    draft!.verdict = seen.bug ? { kind: 'ac' } : { kind: 'wa', reason: { zh: '錯', en: 'Wrong', failure: 'logic' } };
    load(game);
    click(`contest:test:${problem}`);
    assert.ok($('dialog') && !$('.busy'), 'choosing takes no time');
    const before = known();
    const n = events();
    click(`contest:verify:${problem}:thorough`);
    assert.ok(!$('dialog'));
    assert.match(text('.verdict'), /對拍中/);
    assert.equal($('[data-screen]')!.dataset.screen, 'test');
    assert.equal(known(), before);
    const added = saved().pendingContest!.run!.events.slice(n);
    const clean = added.some((e) => ['ac', 'wa', 'tle'].includes(e.kind));
    if (clean ? !seen.clean : !seen.bug) {
      await sleep(1700);
      if (clean) assert.match(text('.verdict'), /評測中/);
      else assert.match(text('.verdict'), /找到反例/);
    }
    seen[clean ? 'clean' : 'bug']++;
    if (clean) key('x');
  }
  assert.ok(seen.clean && seen.bug);
});

test('a submission: saved at once, but the page gives nothing away until it is judged', async () => {
  const { picked } = submit();
  assert.ok($('.hall.pinned'));
  assert.match(text('.verdict'), /評測中/);
  assert.equal($('[data-screen]')!.dataset.screen, 'judge');
  assert.equal(known(), picked);
  assert.doesNotMatch(text('.verdict') + text('.log'), VERDICT);
  await sleep(3400);
  assert.doesNotMatch(text('.verdict'), /評測中|寫程式中/);
  assert.match(text('.log'), VERDICT);
  assert.notEqual(known(), picked);
  assert.ok($('.hall.pinned'), 'still in view for the reaction');
  await sleep(2100);
  assert.ok(!$('.hall.pinned'));
});

test('while judging, any input only skips; a reload keeps the result', () => {
  submit();
  const n = events();
  const end = button('contest:rest')!;
  end.click();
  assert.equal(events(), n, 'the click did not rest');
  assert.match(text('.log'), VERDICT);
  key('B', { shiftKey: true });
  assert.ok(events() > n, 'the next input counts');

  submit();
  const m = events();
  key('Enter', { repeat: true });
  assert.match(text('.verdict'), /評測中/, 'a key held down does not skip');
  key('B', { shiftKey: true });
  assert.ok(events() === m && VERDICT.test(text('.log')));

  submit();
  const k = events();
  load();
  assert.equal(events(), k);
  assert.match(text('.log'), VERDICT);
  assert.doesNotMatch(text('.verdict'), /評測中/);
});

test('with animations off the result is there right away, with the reaction', () => {
  store.setItem('toi-sim-anim', 'off');
  openContest(gameAt(weekOf('regional'), { skill: 95 }));
  click('contest:read');
  assert.ok(!$('.hall.pinned'));
  click('contest:hack:0');
  assert.doesNotMatch(text('.verdict'), /唬爛中|評測中/);
  assert.ok($('.hall.pinned'));
});

test('points: the solved boxes fill, and the score runs up to the right number', async () => {
  let run = saved().pendingContest?.run;
  for (let i = 0; i < 20 && !$('.gain'); i++) {
    submit(99 + i);
    key('x');
    run = saved().pendingContest!.run!;
  }
  const e = run!.events.findLast((x) => x.kind === 'ac')!;
  assert.equal(text('.gain'), `+${e.points}`);
  assert.equal($$('.boxes .filling').length, e.solved!.length);
  assert.equal($$('.chip.filling').length, e.solved!.length);
  await sleep(750);
  assert.equal(text('strong.score'), String(e.points));
  click('contest:rest');
  assert.ok(!$('.gain') && !$('.filling'));
});

test('the queue on the way in: once, and any input only skips it', () => {
  store.setItem('toi-sim-anim', 'off');
  load(gameAt(weekOf('regional')));
  toContest(1);
  click('anim');
  click('enter');
  assert.ok($('.queue'));
  const before = store.getItem(SAVE);
  key('R', { shiftKey: true });
  assert.ok(!$('.queue') && isLive());
  assert.equal(store.getItem(SAVE), before);
  load();
  assert.ok(!$('.queue'), 'not after a reload');

  store.setItem('toi-sim-anim', 'off');
  load(gameAt(weekOf('regional')));
  toContest(1);
  click('enter');
  assert.ok(!$('.queue'), 'not with animations off');
  const g = saved();
  const run = g.pendingContest!.run!;
  // Into the last 15 minutes with a break
  run.t = run.duration - 17;
  store.setItem('toi-sim-anim', 'on');
  load(g);
  assert.ok(!$('.bell'));
  click('contest:rest');
  assert.ok($('.bell.finalMinutes'));
  click('contest:rest');
  assert.ok(!$('.bell'), 'only once');
  click('anim');
});

test('the results: the bars, the confetti, and the certificate on the wall', async () => {
  store.setItem('toi-sim-anim', 'off');
  /** The results of a 全國賽 whose text has `what`. */
  const results = (skill: number, what: string, not = '-') => {
    for (let seed = 1; seed < 30; seed++) {
      const g = gameAt(weekOf('nhspc'), { seed, skill, qualified: ['nhspc@0'] });
      g.player.speed = g.player.debug = g.player.impl = skill;
      load(g);
      toContest(1);
      click('enter');
      click('contest:auto');
      assert.ok($('.placeRow .me') && $('.scoreRow [data-line="cutoff"]') && !$('.confetti'));
      if (text('.podium').includes(what) && !text('.podium').includes(not)) return saved();
    }
    throw new Error(`no result with ${what}`);
  };
  const short = results(65, '三等獎', '晉級！');
  const won = results(95, '晉級！');
  store.setItem('toi-sim-anim', 'on');
  load(short);
  assert.ok(!$('.confetti'), 'only for getting through');
  load(won);
  assert.ok($('.confetti'));
  const rank = () => text('.podium .step2 strong');
  const first = rank();
  await sleep(1750);
  const last = rank();
  assert.notEqual(last, first, 'it counts up from the last place');
  assert.match(text('.podium .step2'), /第\d+ 名/);
  const awards = saved().player.awards.length;
  click('contest:finish');
  assert.ok(saved().player.awards.length > awards);
  assert.equal(last, String(saved().results.at(-1)!.rank));
  while (has('card')) {
    assert.ok(!$('[data-arrival="slap"]'), 'it waits for the card');
    click('card');
  }
  assert.ok($('[data-arrival="slap"]'));
  key('g');
  assert.ok(!$('[data-arrival="slap"]'), 'only once');
  key('Escape');
  click('anim');
});
