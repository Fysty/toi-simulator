// loadSave: unreadable saves give null (never throw), inputs are never
// mutated, and old fixtures load to the current version.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadSave, SAVE_VERSION } from '../src/core/save.js';

const FIXTURES = new URL('./fixtures/saves/', import.meta.url);

test('unreadable saves load as null', () => {
  const bad = [
    '{not json', '', 'null', '[]', '5', '"x"', null, undefined, [], [{ version: 1 }], 5,
    { version: 0 }, { version: '1' }, { version: 1.5 }, { version: SAVE_VERSION + 1 }, {},
    '{"version":0}', '{"version":"1"}', '{"version":1.5}', JSON.stringify({ version: SAVE_VERSION + 1 }),
    // Oddly shaped saves on which a migration throws.
    '{"version":1,"pendingContest":{"run":{"problems":[{}]}}}',
    '{"version":1,"pendingContest":5}',
  ];
  for (const raw of bad) assert.equal(loadSave(raw), null, JSON.stringify(raw));
});

test('an object input is not mutated, even when its migration fails', () => {
  const raw = readFileSync(new URL('e06b001-mid-contest-wa.json', FIXTURES), 'utf8');
  const obj = JSON.parse(raw);
  const loaded = loadSave(obj);
  assert.equal(loaded.version, SAVE_VERSION);
  assert.deepEqual(obj, JSON.parse(raw));
  const broken = { version: 1, pendingContest: { run: { problems: [{}] } } };
  assert.equal(loadSave(broken), null);
  assert.deepEqual(broken, { version: 1, pendingContest: { run: { problems: [{}] } } });
});

for (const f of readdirSync(FIXTURES).filter(f => f.endsWith('.json'))) {
  test(`fixture ${f} loads to the current version, and reloading is idempotent`, () => {
    const s = loadSave(readFileSync(new URL(f, FIXTURES), 'utf8'));
    assert.ok(s);
    assert.equal(s.version, SAVE_VERSION);
    const again = loadSave(JSON.stringify(s));
    assert.deepEqual(again, s);
    assert.deepEqual(loadSave(s), s);
  });
}
