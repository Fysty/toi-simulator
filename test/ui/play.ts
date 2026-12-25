// Playing contests on the page like a player, checking the screen on the way.
import assert from 'node:assert/strict';
import { newGame } from '../../src/core/game.ts';
import type { BackgroundId, GameState } from '../../src/core/types.ts';
import { SCHEDULE } from '../../src/data/schedule.ts';
import { TOPICS } from '../../src/data/topics.ts';
import { $, $$, button, click, enabled, has, saved, store, SAVE, text } from './harness.ts';

/** A new game that starts at `week`. */
export function gameAt(week: number, { seed = 99, skill, backgroundId = 'ordinary', qualified = [] as string[] }: { seed?: number; skill?: number; backgroundId?: BackgroundId; qualified?: string[] } = {}): GameState {
  const s = newGame({ seed, name: '測試', backgroundId });
  s.week = week;
  s.player.qualifications.push(...qualified);
  if (skill !== undefined) for (const t of TOPICS) s.player.skills[t.id] = skill;
  return s;
}
export const weekOf = (id: string) => SCHEDULE.find((e) => e.id === id)!.week;

const topicWords = TOPICS.flatMap((t) => [t.zh, t.en]);
/** Nothing but its name may be known about an unread problem. Returns how many were checked. */
export function checkUnread() {
  const run = saved().pendingContest?.run;
  if (!run) return 0;
  const rows = $$('.problems tr.unread');
  for (const row of rows) {
    const i = Number(row.dataset.problem);
    const names: string[] = [run.problems[i].name.zh, run.problems[i].name.en];
    const rest = names.reduce((t, n) => t.replaceAll(n, ''), row.textContent);
    assert.ok(!topicWords.some((w) => rest.includes(w)) && !rest.includes('≈'), `an unread row leaks: ${rest}`);
    const ids = [...row.querySelectorAll<HTMLElement>('button')].map((b) => b.dataset.action);
    assert.deepEqual([...new Set(ids)], [`contest:open:${i}`, `contest:read:${i}`]);
  }
  return rows.length;
}

/** Every row of the overview has a cell under every heading. */
export function checkTable() {
  const table = $('.problems');
  if (!table) return;
  const n = table.querySelectorAll('th').length;
  for (const row of table.querySelectorAll('tbody tr')) assert.equal(row.children.length, n);
}

/** Tick a subtask, a fresh one if there is one, and see that the plan line says what it takes. False: none can be ticked. */
export function tickOne() {
  const chips = enabled('contest:toggle:');
  const chip = chips.find((id) => !button(id)!.classList.contains('failed')) ?? chips[0];
  if (!chip) return false;
  const row = button(chip)!.closest('tr')!;
  assert.match(row.textContent, /先選要寫的子題|Pick subtasks/);
  click(chip);
  const plan = $(`tr[data-problem="${chip.split(':')[2]}"] .planLine`)!.textContent;
  assert.match(plan, /^(還沒想過|實作約 \d+ 分鐘|肯定很好寫|大概不難寫|大概會很難寫|對實作會多複雜還沒有概念|Not explored|Code ~\d+ min|Definitely easy|Probably |No sense yet)/);
  assert.match(plan, /・\+\d+ 分| · \+\d+ pts/);
  return true;
}

const LIVE = 'contest:end';
export const isLive = () => has(LIVE);

/** Look at the TIME OVER screen, then go on to the results. */
export function leaveTimeOver() {
  assert.match(text('.verdict'), /TIME OVER!|比賽結束|All done/);
  const allowed = /^contest:(results|open:\d+|overview)$/;
  assert.deepEqual(enabled('contest:').filter((id) => !allowed.test(id)), [], 'the time is over');
  const before = store.getItem(SAVE);
  click('contest:open:0');
  click('contest:overview');
  assert.equal(store.getItem(SAVE), before, 'looking around changes nothing');
  click('contest:results');
}

/** Play the day on screen until it is over: read everything, then write whatever comes first. */
export function playDay() {
  for (let steps = 0; isLive(); steps++) {
    assert.ok(steps < 500, 'the day does not end');
    if (has('contest:results')) return leaveTimeOver();
    checkUnread();
    const next = () => ['contest:read', 'contest:optimize', 'contest:attempt', 'contest:plan', 'contest:write', 'contest:think:'].flatMap((id) => enabled(id))[0];
    if (!next() && has('contest:cancelPlan')) { click('contest:rest'); continue; }
    if (!next()) tickOne();
    click(next() ?? enabled('contest:hack')[0] ?? LIVE);
  }
}
