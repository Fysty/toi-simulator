// Golden replay: fixed seeds played through whole games must produce exactly
// the same final state (every number, message and rng draw). This is the
// safety net for behaviour-preserving refactors (docs/REFACTOR.md).
//
// When a change is MEANT to alter behaviour, regenerate the hashes:
//   GOLDEN_UPDATE=1 node --test test/golden.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { hash, headless, interactive } from './support/games.js';

const FILE = new URL('./golden.json', import.meta.url);
const UPDATE = process.env.GOLDEN_UPDATE === '1';
const stored = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const fresh = {};

const CASES = [
  ...['grinder', 'balanced', 'casual', 'gradesFirst', 'reckless'].map((p, i) => ['headless', p, ['ordinary', 'early_coder', 'gifted_math', 'cram_kid', 'science_class'][i], 4100 + i]),
  ['headless', 'grinder', 'science_class', 4200],
  // Interactive: the 4th value is how many scripted actions start each contest
  // day (the greedy policy plays the rest). 4307 reaches 二階, APIO, the 決選
  // and (with 0) the IOI, so the staged camps and day breaks are covered.
  ['interactive', 'grinder', 'early_coder', 4300, 14],
  ['interactive', 'balanced', 'science_class', 4301, 6],
  ['interactive', 'grinder', 'gifted_math', 4307, 4],
  ['interactive', 'grinder', 'gifted_math', 4307, 0],
];

for (const [mode, persona, bg, seed, scripted] of CASES) {
  const key = `${mode}:${persona}:${bg}:${seed}${scripted === undefined ? '' : `:${scripted}`}`;
  test(`golden ${key}`, () => {
    const s = mode === 'headless' ? headless(persona, bg, seed) : interactive(persona, bg, seed, scripted);
    const got = { state: hash(s), results: hash(s.results), log: hash(s.log), rng: hash(s.rng), ending: s.ending?.id };
    fresh[key] = got;
    if (UPDATE) return;
    assert.ok(stored[key], `no stored golden for ${key}; run GOLDEN_UPDATE=1 node --test test/golden.test.js`);
    assert.deepEqual(got, stored[key], `behaviour changed for ${key}`);
  });
}

test('write golden file (GOLDEN_UPDATE=1 only)', () => {
  if (UPDATE) writeFileSync(FILE, JSON.stringify(fresh, null, 2) + '\n');
});
