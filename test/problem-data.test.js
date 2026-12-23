// Problem data from the user's notes (DESIGN.md §3.2):
// 「題目不該有只有 100 分一個子題」, 「TOI 的題目子題應該要相對多」,
// 「題目名稱多樣性不夠」.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTESTS } from '../src/data/contests.js';
import { PROBLEM_NAMES } from '../src/data/problemNames.js';
import { TOPIC_IDS } from '../src/data/topics.js';

const TOI = ['toiPrelim', 'toi1', 'toi2'];

test('every contest has at least 2 subtasks per problem; TOI at least 4', () => {
  for (const [id, def] of Object.entries(CONTESTS)) {
    const [min, max] = def.subtasks;
    assert.ok(Number.isInteger(min) && Number.isInteger(max) && min <= max, id);
    assert.ok(min >= 2, `${id} subtasks min ${min}`);
    if (TOI.includes(id)) assert.ok(min >= 4, `${id} subtasks min ${min}`);
  }
});

test('TOI problems have more subtasks than the other contests', () => {
  const others = Object.keys(CONTESTS).filter((id) => !TOI.includes(id));
  const maxOtherMin = Math.max(...others.map((id) => CONTESTS[id].subtasks[0]));
  for (const id of TOI) assert.ok(CONTESTS[id].subtasks[0] >= maxOtherMin, id);
  const mid = (id) => (CONTESTS[id].subtasks[0] + CONTESTS[id].subtasks[1]) / 2;
  for (const id of TOI) for (const o of ['regional', 'nhspc']) assert.ok(mid(id) > mid(o), `${id} vs ${o}`);
});

test('at least 120 names, unique in zh and in en, non-empty', () => {
  assert.ok(PROBLEM_NAMES.length >= 120, `${PROBLEM_NAMES.length}`);
  for (const lang of ['zh', 'en']) {
    const vals = PROBLEM_NAMES.map((n) => n[lang]);
    for (const v of vals) assert.ok(typeof v === 'string' && v.trim() === v && v.length > 0, `${lang}: ${v}`);
    const dupes = vals.filter((v, i) => vals.indexOf(v) !== i);
    assert.deepEqual(dupes, [], `duplicate ${lang}`);
  }
  // en titles compared case-insensitively too
  const en = PROBLEM_NAMES.map((n) => n.en.toLowerCase());
  assert.equal(new Set(en).size, en.length);
});

test('names follow the schema and tags are valid topic ids', () => {
  for (const n of PROBLEM_NAMES) {
    for (const k of Object.keys(n)) assert.ok(['zh', 'en', 'tags'].includes(k), `${n.en}: key ${k}`);
    if (n.tags === undefined) continue;
    assert.ok(Array.isArray(n.tags) && n.tags.length > 0, n.en);
    assert.equal(new Set(n.tags).size, n.tags.length, n.en);
    for (const t of n.tags) assert.ok(TOPIC_IDS.includes(t), `${n.en}: ${t}`);
  }
});

test('≥ 40% of names are tagged and every topic has ≥ 5 titles', () => {
  const tagged = PROBLEM_NAMES.filter((n) => n.tags);
  assert.ok(tagged.length / PROBLEM_NAMES.length >= 0.4, `${tagged.length}/${PROBLEM_NAMES.length}`);
  for (const id of TOPIC_IDS) {
    const c = tagged.filter((n) => n.tags.includes(id)).length;
    assert.ok(c >= 5, `${id}: ${c}`);
  }
});

test('enough names for the largest contest, with room to spare', () => {
  const maxPerDay = (d) => (Array.isArray(d.problemsPerDay) ? d.problemsPerDay[1] : d.problemsPerDay);
  const largest = Math.max(...Object.values(CONTESTS).map((d) => maxPerDay(d) * (d.days ?? 1)));
  assert.ok(PROBLEM_NAMES.length >= 5 * largest, `${PROBLEM_NAMES.length} names, largest contest ${largest}`);
});
