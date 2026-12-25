// Golden replay: fixed seeds played through whole games must produce exactly
// the same final state (every number, message and rng draw). This is the
// safety net for behaviour-preserving refactors.
//
// When a change is MEANT to alter behaviour, regenerate the hashes:
//   GOLDEN_UPDATE=1 node --test test/game/golden.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { hash, headless, interactive, engineDays, play, type PlayOptions } from '../support/games.ts';
import { loadFixture } from '../support/fixtures.ts';
import type { BackgroundId } from '../../src/core/types.ts';

const FILE = new URL('./golden.json', import.meta.url);
const UPDATE = process.env.GOLDEN_UPDATE === '1';
const stored = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
const fresh: Record<string, object> = {};

type Case = [mode: string, persona: string, background: string, seed: number, scripted?: number, opts?: PlayOptions];
const CASES: Case[] = [
  ...['grinder', 'balanced', 'casual', 'gradesFirst', 'reckless'].map((p, i): Case => ['headless', p, ['ordinary', 'early_coder', 'gifted_math', 'cram_kid', 'science_class'][i], 4100 + i]),
  ['headless', 'grinder', 'science_class', 4200],
  // Interactive: the 4th value is how many scripted actions start each contest
  // day (auto-play handles the rest). 4361 reaches 二階, APIO and the
  // 決選, then the IOI with zero scripted actions, including reloads.
  ['interactive', 'grinder', 'early_coder', 4300, 14],
  ['interactive', 'balanced', 'science_class', 4301, 6],
  ['interactive', 'grinder', 'gifted_math', 4307, 4],
  ['interactive', 'grinder', 'gifted_math', 4307, 0],
  ['interactive', 'grinder', 'gifted_math', 4326, 0, { reload: true }],
  ['interactive', 'grinder', 'gifted_math', 4361, 0, { reload: true }],
  ['interactive', 'grinder', 'gifted_math', 4326, 4, { reload: true }],
  // Old saves loaded mid-contest and played out (src/core/contest/migrate.ts),
  // and save/load at a day break and between the rounds of a staged camp.
  ['interactive', 'grinder', 'early_coder', 4300, 14, { oldSave: { shape: 'v1', at: 20 } }],
  ['interactive', 'grinder', 'gifted_math', 4307, 4, { oldSave: { shape: 'v1', at: 20 } }],
  ['interactive', 'grinder', 'gifted_math', 4326, 4, { oldSave: { shape: 'v2', at: 30 } }],
  ['interactive', 'grinder', 'gifted_math', 4307, 4, { reload: true }],
  // Real saves written by older versions (test/fixtures/saves/<commit>-…):
  // 61f9a49 is from before reading / subtask sets / retries, e06b001 from
  // before retries. Each is loaded and played to the end.
  ['save', 'grinder', '61f9a49-mid-contest-wa', 0, 14],
  ['save', 'grinder', '61f9a49-between-camp-rounds', 0, 6],
  ['save', 'grinder', 'e06b001-mid-contest-wa', 0, 14],
  ['save', 'grinder', 'e06b001-between-camp-rounds', 0, 6],
  // 183e6a8: a v3 save (實作 still a topic) in the middle of the NHSPC.
  ['save', 'grinder', '183e6a8-mid-nhspc', 0, 6],
  // 400 contest days straight on the engine, every run hashed whole: the rare
  // branches (a bug slipping past 對拍, rest relief, …) happen hundreds of times.
  ['engine', 'days', 'mixed', 5000, 400],
];

const keyOf = ([mode, persona, bg, seed, scripted, opts]: Case) =>
  mode === 'save' ? `save:${bg}:${persona}:${scripted}` : mode === 'engine' ? `engine:${seed}:${scripted}` : `${mode}:${persona}:${bg}:${seed}${scripted === undefined ? '' : `:${scripted}`}` +
  (opts?.oldSave ? `:old-${opts.oldSave.shape}@${opts.oldSave.at}` : '') +
  (opts?.reload ? ':reload' : '');

// Raw skills, difficulties and times can differ in the last bits across
// architectures. Match the paper replay's precision only when hashing.
const engineValue = (_: string, v: unknown) => typeof v === 'number' && !Number.isInteger(v) ? Number(v.toFixed(10)) : v;
// The fractional exponent in advanceIdea can leave the last bit of remaining
// different across V8 versions. Keep all other action and progress data exact.
const traceValue = (key: string, v: unknown) => key === 'remaining' ? engineValue(key, v) : v;

for (const c of CASES) {
  const [mode, persona, bg, seed, scripted, opts] = c;
  const key = keyOf(c);
  test(`golden ${key}`, () => {
    if (mode === 'engine') return check(key, { runs: hash(engineDays(seed, scripted!), engineValue) });
    // Interactive games also hash every contest action, the events it logged and
    // the run right after it (clock, stress, progress incl. insight and topic
    // evidence), so small changes in the contest rules show up even when they
    // don't change a final score.
    const trace = createHash('sha256');
    const traced: PlayOptions = { ...opts, trace: (a, evs, _, run) => void trace.update(JSON.stringify([a, evs, run.t, run.me.stress, run.progress], traceValue)) };
    const s = mode === 'headless'
      ? headless(persona, bg as BackgroundId, seed)
      : mode === 'save'
        ? play(loadFixture(bg), persona, scripted, traced)
        : interactive(persona, bg as BackgroundId, seed, scripted, traced);
    // The save-format version stamp is left out, so bumping SAVE_VERSION (with a
    // migration) doesn't change the hashes: the game itself must not change.
    const { version: _version, ...rest } = s;
    const got: Record<string, string | undefined> = { state: hash(rest), results: hash(s.results), log: hash(s.log), rng: hash(s.rng), ending: s.ending?.id };
    if (mode !== 'headless') got.trace = trace.digest('hex').slice(0, 16);
    check(key, got);
  });
}

function check(key: string, got: object) {
  fresh[key] = got;
  if (UPDATE) return;
  assert.ok(stored[key], `no stored golden for ${key}; run GOLDEN_UPDATE=1 node --test test/game/golden.test.ts`);
  assert.deepEqual(got, stored[key], `behaviour changed for ${key}`);
}

test('write golden file (GOLDEN_UPDATE=1 only)', () => {
  if (!UPDATE) return;
  // Every case must have run (no --test-name-pattern, no throwing case), or the
  // file would silently lose keys.
  const missing = CASES.map(keyOf).filter((k) => !fresh[k]);
  assert.deepEqual(missing, [], `not writing golden.json: missing ${missing.join(', ')}`);
  writeFileSync(FILE, JSON.stringify(fresh, null, 2) + '\n');
});
