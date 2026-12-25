// Numbers shown on the main screen and how much they moved. Both come from
// statsSnapshot(), which rounds: comparing a snapshot with the raw player would
// show changes that never happened (12.46 is stored as 12.5: 12 against 13).
import { statsSnapshot } from '../core/history.ts';

const STATS = ['energy', 'stress', 'motivation', 'grades', 'speed', 'debug'];
const moved = (now, old, keys) => Object.fromEntries(keys.map((k) => [k, Math.round(now[k]) - Math.round(old[k])]));

/** { now, delta }: the player's snapshot, and its change since the snapshot `before` (null: none known). */
export function shownStats(player, before) {
  const now = statsSnapshot(player);
  const delta = before ? { ...moved(now, before, STATS), skills: moved(now.skills, before.skills, Object.keys(before.skills)) } : {};
  return { now, delta };
}
