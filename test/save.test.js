// migrateSave throws a reason for an unreadable save; loadSave gives null and
// passes the reason to onError (never throws). Inputs are never mutated, and
// old fixtures load to the current version.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadSave, migrateSave, SAVE_VERSION } from '../src/core/save.js';

const FIXTURES = new URL('./fixtures/saves/', import.meta.url);

// Unreadable saves, each with a pattern the error message must match.
const BAD = [
  ['{not json', /not valid JSON/], ['', /not valid JSON/], [undefined, /not valid JSON/],
  ['null', /not an object/], ['[]', /not an object/], ['5', /not an object/], ['"x"', /not an object/],
  [null, /not an object/], [[], /not an object/], [[{ version: 1 }], /not an object/], [5, /not an object/],
  [{}, /version undefined is not an integer/], [{ version: '1' }, /version "1" is not an integer/],
  [{ version: 1.5 }, /not an integer/], [{ version: 0 }, /not a save \(version 0\)/],
  [{ version: SAVE_VERSION + 1 }, new RegExp(`save version ${SAVE_VERSION + 1} is newer than ${SAVE_VERSION}`)],
  ['{"version":0}', /version 0/], ['{"version":"1"}', /not an integer/], ['{"version":1.5}', /not an integer/],
  [JSON.stringify({ version: SAVE_VERSION + 1 }), /is newer than/],
  // Oddly shaped saves on which a migration throws.
  ['{"version":1,"pendingContest":{"run":{"problems":[{}]}}}', /migration 1 → 2 failed/],
  ['{"version":1,"pendingContest":5}', /migration 1 → 2 failed/],
];

test('migrateSave throws a useful error for unreadable saves', () => {
  for (const [raw, msg] of BAD) assert.throws(() => migrateSave(raw), msg, JSON.stringify(raw));
  // A failed migration keeps the original error as the cause.
  assert.throws(() => migrateSave('{"version":1,"pendingContest":5}'), (err) => err.cause instanceof Error);
});

test('loadSave gives null for unreadable saves and passes the reason to onError', () => {
  for (const [raw, msg] of BAD) {
    const errors = [];
    assert.equal(loadSave(raw, (e) => errors.push(e)), null, JSON.stringify(raw));
    assert.equal(errors.length, 1, JSON.stringify(raw));
    assert.match(errors[0].message, msg);
    assert.equal(loadSave(raw), null); // no onError: still no throw
  }
  let called = false;
  assert.ok(loadSave('{"version":1}', () => (called = true)));
  assert.equal(called, false);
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
