// What the character does now and then: short actions made of poses, and which
// of them fit where it is, how it feels and what it did last week.
import type { ActivityId } from '../../core/types.ts';
import type { Mood, Pose } from './actor.ts';

/** Poses on top of the mood's, each for some milliseconds. */
export type Clip = [ms: number, pose: Partial<Pose>][];

const turns = (n: number, ms: number, a: Partial<Pose>, b: Partial<Pose>): Clip => Array.from({ length: n * 2 }, (_, i) => [ms, i % 2 ? b : a]);

const typing = turns(6, 200, { arms: 'typeA', eyes: 'right' }, { arms: 'typeB', eyes: 'right' });
const writing = turns(4, 400, { arms: 'writeA', eyes: 'down' }, { arms: 'writeB', eyes: 'down' });
const idea: Clip = [[1400, { arms: 'chin', eyes: 'left', fx: 'question' }], [1600, { eyes: 'wide', mouth: 'smile', fx: 'bulb' }]];

export const CLIPS = {
  /** A look down at the new clothes (start screen). */
  dressed: [[250, { eyes: 'blink' }], [900, { eyes: 'down' }], [200, { eyes: 'blink' }], [700, { eyes: 'happy' }]],
  /** Showing what was picked, or what the week brings (see Act.shows and showing()). */
  show: [[1800, {}]],
  type: typing,
  write: writing,
  /** Solving problems when it should be listening. */
  secret: [[600, { eyes: 'left' }], [600, { eyes: 'right' }], ...writing.slice(0, 5), [800, { eyes: 'happy', mouth: 'smile', fx: 'bulb' }]],
  drink: [[700, { arms: 'hold', prop: 'tea', eyes: 'left' }], [1600, { arms: 'hold', prop: 'tea', eyes: 'blink', mouth: 'open' }], [900, { eyes: 'happy', mouth: 'smile' }]],
  stretch: [[1800, { arms: 'cheer', eyes: 'blink', mouth: 'open' }]],
  think: [[1500, { arms: 'chin', eyes: 'left' }], [200, { arms: 'chin', eyes: 'blink' }], [1500, { arms: 'chin', eyes: 'right' }]],
  idea,
  /** Out of the window, which is always on the left. */
  window: [[1600, { eyes: 'left' }], [200, { eyes: 'blink' }], [1600, { eyes: 'left', mouth: 'smile' }]],
  hum: [[2800, { eyes: 'happy', mouth: 'smile', fx: 'note' }]],
  fret: [[2600, { arms: 'headHold', eyes: 'wide', mouth: 'wavy', fx: 'sweat' }]],
  doze: [[2800, { eyes: 'blink', mouth: 'flat', fx: 'zzz' }], [600, { eyes: 'wide', mouth: 'open' }]],
  /** Head on the desk. */
  nap: [[3800, { head: [0, 5], eyes: 'blink', mouth: 'flat', fx: 'zzz' }]],
  read: [[1700, { arms: 'both', prop: 'book_back', eyes: 'down' }], [200, { arms: 'both', prop: 'book_back', eyes: 'blink' }], [1700, { arms: 'both', prop: 'book_back', eyes: 'down' }]],
  games: [[1300, { arms: 'both', prop: 'games', eyes: 'down' }], [900, { arms: 'both', prop: 'games', eyes: 'wide', mouth: 'open' }], [1300, { arms: 'both', prop: 'games', eyes: 'down', mouth: 'smile' }]],
  ball: [[2400, { arms: 'hold', prop: 'sports', mouth: 'smile' }]],
  cards: [[1200, { arms: 'both', prop: 'cards_back', eyes: 'down' }], [800, { arms: 'both', prop: 'cards_back', eyes: 'left' }], [1300, { arms: 'both', prop: 'cards_back', eyes: 'happy', mouth: 'smile' }]],
  /** With whoever sits on the left. */
  talk: turns(4, 400, { eyes: 'left', mouth: 'open', fx: 'talk' }, { eyes: 'left', mouth: 'smile', fx: 'talk' }),
  /** Aaaah, into the fan on the right. */
  fan: [[600, { eyes: 'right' }], [2000, { eyes: 'right', mouth: 'open' }], [800, { eyes: 'happy', mouth: 'smile' }]],
  /** Telling you something, face to face. */
  say: turns(6, 170, { mouth: 'open' }, { mouth: 'smile' }),
  // ---------- in a contest ----------
  /** Waiting for the judge, longer than it can take. */
  nervous: [
    [500, { eyes: 'right', mouth: 'flat' }], [500, { eyes: 'wide', mouth: 'wavy', fx: 'sweat' }], [150, { eyes: 'blink', mouth: 'wavy', fx: 'sweat' }],
    [700, { eyes: 'right', mouth: 'wavy', fx: 'sweat' }], [250, { eyes: 'blink', mouth: 'open', fx: 'sweat' }], [1900, { arms: 'chin', eyes: 'right', fx: 'sweat' }],
  ],
  cheer: turns(5, 200, { arms: 'cheer', eyes: 'happy', mouth: 'smile', fx: 'sparkle', jump: 2 }, { arms: 'cheer', eyes: 'happy', mouth: 'open' }),
  fist: turns(3, 350, { arms: 'fist', eyes: 'happy', mouth: 'smile', fx: 'sparkle' }, { arms: 'fist', eyes: 'happy', mouth: 'smile' }),
  wa: [[400, { eyes: 'wide', mouth: 'open' }], [1700, { arms: 'headHold', eyes: 'blink', mouth: 'wavy' }]],
  /** Slumped in the chair. */
  tle: [[400, { eyes: 'wide', mouth: 'open' }], [1800, { head: [0, 4], eyes: 'dizzy', mouth: 'open', fx: 'steam' }]],
  /** Written, but not sent yet. */
  written: [[200, { eyes: 'blink' }], [1700, { eyes: 'happy', mouth: 'smile' }]],
  /** The bug that the judge complained about, or how to fix it. */
  found: [[400, { eyes: 'wide', mouth: 'open' }], [1600, { eyes: 'wide', mouth: 'smile', fx: 'bulb' }]],
  /** A failing case, luckily before the judge saw it. */
  bug: [[500, { eyes: 'wide', mouth: 'open' }], [1500, { arms: 'chin', eyes: 'right', mouth: 'wavy', fx: 'sweat' }]],
  smirk: [[500, { eyes: 'left', mouth: 'smile' }], [500, { eyes: 'right', mouth: 'smile' }], [1100, { eyes: 'happy', mouth: 'smile' }]],
  whistle: turns(3, 350, { eyes: 'left', mouth: 'flat', fx: 'note' }, { eyes: 'left', mouth: 'flat' }),
  stuck: [[1100, { arms: 'chin', eyes: 'left', fx: 'question' }], [1000, { arms: 'headHold', eyes: 'blink', mouth: 'wavy', fx: 'question' }]],
  flip: [[800, { arms: 'both', prop: 'paper_back', eyes: 'down' }], [200, { arms: 'both', prop: 'paper_back', eyes: 'blink' }], [900, { arms: 'both', prop: 'paper_back', eyes: 'down' }]],
  /** How much time is left? The clock hangs on the right. */
  clock: [[1500, { eyes: 'right' }], [200, { eyes: 'blink' }], [900, { eyes: 'wide' }]],
} satisfies Record<string, Clip>;
export type ClipId = keyof typeof CLIPS;

/** Activities whose icon is nothing one can hold: the character does them instead. */
const DOES: Partial<Record<ActivityId, Partial<Pose>>> = {
  club: { eyes: 'left', mouth: 'open', fx: 'talk' },
  rest: { eyes: 'blink', mouth: 'flat', fx: 'zzz' },
  cram: { arms: 'writeA', eyes: 'down' },
};
/** The pose that shows an activity: usually its icon, held up. */
export const showing = (id: ActivityId): Partial<Pose> => DOES[id] ?? { arms: 'hold', prop: id, eyes: 'left', mouth: 'smile' };

export type Place = 'class' | 'home' | 'camp' | 'ioi';

/** What there is to do in a place. */
const AT: Record<Place, ClipId[]> = {
  class: ['write', 'secret', 'drink', 'stretch', 'think', 'idea', 'window', 'talk'],
  home: ['type', 'read', 'games', 'drink', 'stretch', 'think', 'idea', 'window'],
  camp: ['type', 'write', 'cards', 'drink', 'stretch', 'think', 'idea', 'talk'],
  ioi: ['type', 'drink', 'stretch', 'think', 'idea', 'talk'],
};
/** How an activity of last week shows; at school the computer stays away. */
const SHOWS: Record<ActivityId, ClipId> = {
  judge: 'type', virtual: 'type', stresstest: 'type', upsolve: 'idea', project: 'think', book: 'read', club: 'talk', training: 'write',
  study: 'write', cram: 'write', rest: 'nap', games: 'games', sports: 'ball',
};
const MOODS: Record<Mood, ClipId[]> = { normal: [], happy: ['hum', 'hum', 'hum'], tired: ['doze', 'doze', 'doze', 'nap', 'nap', 'nap'], worried: ['fret', 'fret', 'fret', 'think'], burnout: [] };
/** Not in the mood for these. */
const NOT: Partial<Record<Mood, ClipId[]>> = { tired: ['hum', 'ball'], worried: ['hum', 'window', 'nap'] };

/** What the character picks from; something more likely is in it more than once. */
export function habits(place: Place, mood: Mood, plan: ActivityId[] = [], summer = false): ClipId[] {
  if (mood === 'burnout') return ['nap'];
  const did = plan.map((id): ClipId => {
    const clip = SHOWS[id];
    if (place === 'class' && clip === 'type') return 'secret';
    if (place === 'class' && clip === 'nap') return 'doze';
    return clip;
  });
  const all = [...AT[place], ...did, ...did, ...MOODS[mood], ...(summer && place === 'home' ? ['fan', 'fan'] as const : [])];
  return all.filter((id) => !NOT[mood]?.includes(id));
}

/** Between two actions of a contest. */
export function contestHabits(nerves: 'calm' | 'worried' | 'final'): ClipId[] {
  if (nerves === 'final') return ['type', 'type', 'clock', 'fret'];
  return ['type', 'write', 'think', 'flip', 'drink', 'clock', ...(nerves === 'worried' ? ['fret', 'fret'] as const : [])];
}
