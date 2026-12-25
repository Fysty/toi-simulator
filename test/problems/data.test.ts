// Problem data from the user's notes (DESIGN.md §3.2):
// 「題目不該有只有 100 分一個子題」, 「TOI 的題目子題應該要相對多」,
// 「題目名稱多樣性不夠」, 「tags 不應該是hardcoded」.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTESTS } from '../../src/data/contests.ts';
import { PROBLEM_NAMES, PROBLEM_NAME_THEMES } from '../../src/data/problemNames.ts';
import type { ContestDef, ContestId } from '../../src/core/types.ts';

const TOI: ContestId[] = ['toiPrelim', 'toi1', 'toi2'];

test('every contest has at least 2 subtasks per problem; TOI at least 4', () => {
  for (const [id, def] of Object.entries(CONTESTS) as [ContestId, ContestDef][]) {
    const [min, max] = def.subtasks!;
    assert.ok(Number.isInteger(min) && Number.isInteger(max) && min <= max, id);
    assert.ok(min >= 2, `${id} subtasks min ${min}`);
    if (TOI.includes(id)) assert.ok(min >= 4, `${id} subtasks min ${min}`);
  }
});

test('TOI problems have more subtasks than the other contests', () => {
  const others = (Object.keys(CONTESTS) as ContestId[]).filter((id) => !TOI.includes(id));
  const maxOtherMin = Math.max(...others.map((id) => CONTESTS[id].subtasks![0]));
  for (const id of TOI) assert.ok(CONTESTS[id].subtasks![0] >= maxOtherMin, id);
  const mid = (id: ContestId) => (CONTESTS[id].subtasks![0] + CONTESTS[id].subtasks![1]) / 2;
  for (const id of TOI) for (const o of ['regional', 'nhspc'] as const) assert.ok(mid(id) > mid(o), `${id} vs ${o}`);
});

test('at least 120 names, unique in zh and in en, non-empty', () => {
  assert.ok(PROBLEM_NAMES.length >= 120, `${PROBLEM_NAMES.length}`);
  for (const lang of ['zh', 'en'] as const) {
    const vals = PROBLEM_NAMES.map((n) => n[lang]);
    for (const v of vals) assert.ok(typeof v === 'string' && v.trim() === v && v.length > 0, `${lang}: ${v}`);
    const dupes = vals.filter((v, i) => vals.indexOf(v) !== i);
    assert.deepEqual(dupes, [], `duplicate ${lang}`);
  }
  // en titles compared case-insensitively too
  const en = PROBLEM_NAMES.map((n) => n.en.toLowerCase());
  assert.equal(new Set(en).size, en.length);
});

test('names follow the schema: themed groups, titles carry no tags', () => {
  const ids = PROBLEM_NAME_THEMES.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(PROBLEM_NAME_THEMES.length >= 5, `${ids.length} themes`);
  for (const t of PROBLEM_NAME_THEMES) {
    assert.deepEqual(Object.keys(t).sort(), ['id', 'label', 'names'], t.id);
    assert.ok(t.label.zh && t.label.en, t.id);
    assert.ok(t.names.length >= 10, `${t.id}: ${t.names.length}`);
    for (const n of t.names) assert.deepEqual(Object.keys(n).sort(), ['en', 'zh'], `${t.id}: ${n.en}`);
  }
  assert.deepEqual(PROBLEM_NAMES, PROBLEM_NAME_THEMES.flatMap((t) => t.names));
  assert.ok(PROBLEM_NAMES.every((n) => !('tags' in n)));
});

test('enough names for the largest contest, with room to spare', () => {
  const maxPerDay = (d: ContestDef) => (Array.isArray(d.problemsPerDay) ? d.problemsPerDay[1] : d.problemsPerDay);
  const largest = Math.max(...Object.values(CONTESTS).map((d) => maxPerDay(d) * (d.days ?? 1)));
  assert.ok(PROBLEM_NAMES.length >= 5 * largest, `${PROBLEM_NAMES.length} names, largest contest ${largest}`);
});
