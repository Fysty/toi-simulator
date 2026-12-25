// Numbers shown on the main screen and how much they moved. Both come from
// statsSnapshot(), which rounds: comparing a snapshot with the raw player would
// show changes that never happened (12.46 is stored as 12.5: 12 against 13).
import { statsSnapshot } from '../core/history.ts';
import type { Favour, Player, Skills, Stats, TopicId } from '../core/types.ts';

const STATS = ['energy', 'stress', 'motivation', 'grades', 'impl', 'speed', 'debug'] as const;
/** How much each number moved, in whole points; {} when that is not known. */
export type StatDelta = Partial<Record<(typeof STATS)[number], number>> & { skills?: Partial<Skills>; favour?: Partial<Favour> };

// A key the old snapshot lacks (impl, in snapshots from before it was a stat) has no change.
const moved = <K extends string>(now: Record<K, number>, old: Partial<Record<K, number>>, keys: readonly K[]) =>
  Object.fromEntries(keys.filter((k) => typeof old[k] === 'number').map((k) => [k, Math.round(now[k]) - Math.round(old[k]!)])) as Partial<Record<K, number>>;

/** { now, delta }: the player's snapshot, and its change since the snapshot `before` (null: none known). */
export function shownStats(player: Player, before: Stats | null | undefined): { now: Stats; delta: StatDelta } {
  const now = statsSnapshot(player);
  const delta: StatDelta = before ? { ...moved(now, before, STATS), skills: moved(now.skills, before.skills, Object.keys(before.skills) as TopicId[]) } : {};
  if (now.favour && before?.favour) delta.favour = moved(now.favour, before.favour, ['teacher', 'parents']);
  return { now, delta };
}
