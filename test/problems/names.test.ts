// Problem titles (user's notes: 「題目生成方式需要改進 — tags 不應該是hardcoded,
// 題目名稱可以更有條理的生成」): titles are pure flavour grouped by theme, a
// contest spreads its titles over the themes, and the problem's topics never
// affect the pick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.ts';
import { CONTESTS } from '../../src/data/contests.ts';
import { PROBLEM_NAME_THEMES } from '../../src/data/problemNames.ts';
import { generateProblems, pickProblemName } from '../../src/core/contest.ts';
import type { ProblemNameTheme } from '../../src/core/types.ts';

const themeOf = new Map(PROBLEM_NAME_THEMES.flatMap((t) => t.names.map((n) => [n.zh, t.id])));

test('titles in one contest are unique and spread over the themes', () => {
  const T = PROBLEM_NAME_THEMES.length;
  for (const def of Object.values(CONTESTS)) {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = createRng(seed);
      const used = new Set<string>();
      const names = [];
      for (let d = 0; d < (def.days ?? 1); d++) names.push(...generateProblems(def, rng, d, { used }).map((p) => p.name.zh));
      assert.equal(new Set(names).size, names.length, `${def.id} seed ${seed}`);
      const counts: Record<string, number> = {};
      for (const theme of names.map((zh) => themeOf.get(zh)!)) counts[theme] = (counts[theme] ?? 0) + 1;
      // Every theme is used before any theme is used twice, and so on.
      const vals = PROBLEM_NAME_THEMES.map((t) => counts[t.id] ?? 0);
      assert.ok(Math.max(...vals) - Math.min(...vals) <= 1, `${def.id}: ${vals.join()}`);
      assert.equal(Object.keys(counts).length, Math.min(T, names.length), def.id);
    }
  }
});

test("the pick doesn't depend on the problem's topics", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const a = pickProblemName(createRng(seed), [{ id: 'graph', w: 1 }], new Set(['捷運轉乘']));
    const b = pickProblemName(createRng(seed), [{ id: 'string', w: 0.6 }, { id: 'dp', w: 0.4 }], new Set(['捷運轉乘']));
    const c = pickProblemName(createRng(seed), [], new Set(['捷運轉乘']));
    assert.deepEqual(a, b);
    assert.deepEqual(a, c);
  }
});

test('the pool-exhausted suffix path works with themed pools', () => {
  const pool = [
    { id: 'a', label: { zh: '甲', en: 'A' }, names: [{ zh: '一', en: 'One' }, { zh: '二', en: 'Two' }] },
    { id: 'b', label: { zh: '乙', en: 'B' }, names: [{ zh: '三', en: 'Three' }] },
  ];
  const used = new Set<string>();
  const rng = createRng(3);
  const got = Array.from({ length: 9 }, () => pickProblemName(rng, [], used, pool));
  // The first two picks hit both themes; the third takes the last free title.
  assert.notEqual(themeIn(pool, got[0].zh), themeIn(pool, got[1].zh));
  assert.deepEqual(new Set(got.slice(0, 3).map((n) => n.zh)), new Set(['一', '二', '三']));
  assert.ok(got.slice(3).every((n) => / [IVX]+$/.test(n.zh) && / [IVX]+$/.test(n.en)));
  assert.equal(new Set(got.map((n) => n.zh)).size, 9);
  assert.equal(used.size, 9);
  // Empty pool still names a problem.
  assert.ok(pickProblemName(createRng(1), [], new Set(), []).zh);
});

const themeIn = (pool: Pick<ProblemNameTheme, 'id' | 'names'>[], zh: string) => pool.find((t) => t.names.some((n) => n.zh === zh))!.id;
