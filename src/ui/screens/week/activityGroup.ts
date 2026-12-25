import type { ActivityId } from '../../../core/types.ts';

/** Colour group of each activity: coding, contests, school, rest. */
export const GROUP: Record<ActivityId, 'code' | 'contest' | 'school' | 'rest'> = {
  judge: 'code', book: 'code', upsolve: 'code', stresstest: 'code', club: 'code', training: 'code',
  virtual: 'contest', study: 'school', cram: 'school', project: 'school', rest: 'rest', games: 'rest', sports: 'rest',
};
