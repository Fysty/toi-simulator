// Real saves written by older versions of the game: test/fixtures/saves/<commit>-….json
import { readdirSync, readFileSync } from 'node:fs';
import { migrateSave } from '../../src/core/save.ts';

const SAVES = new URL('../fixtures/saves/', import.meta.url);

/** The names of all stored saves, without .json. */
export const FIXTURES = readdirSync(SAVES).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));

/** A stored save as it was written: the JSON text. */
export const readFixture = (name: string) => readFileSync(new URL(`${name}.json`, SAVES), 'utf8');

/** A stored save, loaded the way the game loads a save (migrateSave throws if it can't). */
export function loadFixture(name: string) {
  try {
    return migrateSave(readFixture(name));
  } catch (err) {
    throw new Error(`fixture ${name} did not load: ${(err as Error).message}`, { cause: err });
  }
}
