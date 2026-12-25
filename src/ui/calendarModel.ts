// Dates and calendar content for the UI: pure functions, no DOM. The rules only
// know which week something happens in; the day and hour are chosen here.
import { weekInfo, TOTAL_WEEKS, WEEKS_PER_YEAR } from '../core/calendar.ts';
import { slotsFor, upcomingEvents, roundName } from '../core/game.ts';
import { roundGap } from '../core/contestSession.ts';
import { hasQual } from '../core/player.ts';
import { SCHEDULE } from '../data/schedule.ts';
import { CONTESTS } from '../data/contests.ts';
import { withRegion } from './region.ts';
import type { ContestDef, ContestId, GameState, Lang, ScheduleEvent, Text } from '../core/types.ts';

/** A stretch of a day; hours are fractional (13.5 = 13:30), day 0 = Monday. */
export interface TimeSlot {
  day: number;
  from: number;
  to: number;
}
export interface NamedBlock extends TimeSlot {
  name: Text;
}
export type EventKind = 'exam' | 'apcs' | 'gsat' | 'flavor' | 'selection' | 'contest' | 'camp';
/** Something on the calendar, placed on days of its week. */
export interface CalendarEvent {
  week: number;
  id: string;
  kind: EventKind;
  name: Text;
  /** The name without the round (「TOI 一階」 for 「TOI 一階 一模」). */
  campName: Text;
  /** First and last day. */
  from: number;
  to: number;
  /** The day that counts in the coming-up list. */
  on: number;
  /** The mock exam of a TOI camp week. */
  mock: NamedBlock | null;
  /** 9:00 to 22:00. */
  allDay: boolean;
  /** Fixed hours on its first day. */
  hours: [from: number, to: number] | null;
  eligible: boolean;
  /** 免考: already qualified for what it leads to. */
  skipped?: boolean;
  round?: number;
}
/** A week to draw; a granted 公假 or 重補修 (player.flags.makeUpWeeks) changes its slots. */
type SeededWeek = Pick<GameState, 'week' | 'seed'> & Partial<Pick<GameState, 'leave' | 'player'>>;

const DAY_MS = 864e5;
const WEEK0 = Date.UTC(2026, 7, 3); // Monday of game week 0

export const DAY_START = 7; // first hour on the timetable
export const DAY_END = 24;
export const DAY_NAMES: Record<Lang, string[]> = { zh: ['一', '二', '三', '四', '五', '六', '日'], en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };

/** Calendar date of a day (0 = Monday) in a game week. month is 1–12. */
export function dateOf(week: number, day = 0) {
  const d = new Date(WEEK0 + (week * 7 + day) * DAY_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

export function weekRange(week: number) {
  const a = dateOf(week);
  const b = dateOf(week, 6);
  return `${a.y}/${a.m}/${a.d} – ${b.m}/${b.d}`;
}

// ---------- slots ----------
// The engine plays the slots in order and then holds the week's exam or contest.
// So slots are free evenings and afternoons in time order, all before the last
// day of whatever happens this week; which ones are free varies by week.
// IOICamp fills Wednesday to Sunday, so that week's slots are all of Monday and Tuesday.
const MORNING = [9, 12];
const EVENING = [19, 22];
const AFTERNOON = [14, 17];
const overlaps = (a: TimeSlot, b: TimeSlot) => a.day === b.day && a.from < b.to && b.from < a.to;
/** Exams and contests at a fixed hour, mock exams of the TOI camps included: [{ day, from, to, event, name }]. */
export const timedBlocks = (events: CalendarEvent[]): (NamedBlock & { event: CalendarEvent })[] => events.flatMap((event) => {
  if (event.hours) return [{ day: event.from, from: event.hours[0], to: event.hours[1], event, name: event.name }];
  return event.mock && event.eligible ? [{ ...event.mock, event }] : [];
});
const campOf = (events: CalendarEvent[]) => events.find((e) => e.kind === 'camp' && e.eligible);

/** Where the character spends a week. events: this week's. A contest waiting to be entered is no longer among them. */
/** The week on screen: before a contest or the ending it is still the one that just played. */
export const shownWeek = (game: Pick<GameState, 'pendingContest' | 'ending' | 'week'>) => (game.pendingContest || game.ending ? game.week - 1 : game.week);

export function placeOf(game: Pick<GameState, 'pendingContest'>, week: number, events: CalendarEvent[]): 'class' | 'home' | 'camp' | 'ioi' {
  const id = game.pendingContest?.contestId;
  const camp = CAMPS.has(id) ? id : campOf(events.filter((e) => e.week === week))?.id;
  if (camp) return camp === 'ioi' ? 'ioi' : 'camp';
  return weekInfo(week).vacation ? 'home' : 'class';
}
const inCamp = (camp: CalendarEvent | undefined, day: number) => !!camp && day >= camp.from && day <= camp.to;

/** The week's slots [{ day, from, to }]. events: this week's calendarEvents(). */
export function slotTimes(state: SeededWeek, events: CalendarEvent[] = []): TimeSlot[] {
  const { week, seed } = state;
  const n = slotsFor(state);
  const { vacation } = weekInfo(week);
  const busy = timedBlocks(events);
  const camp = campOf(events);
  if (camp?.allDay) return [0, 1].flatMap((day) => [MORNING, AFTERNOON, EVENING].map(([from, to]) => ({ day, from, to }))).slice(0, n);
  const all: TimeSlot[] = [];
  for (let day = 0; day < 7; day++) {
    for (const [from, to] of vacation || (day > 4 && !inCamp(camp, day)) ? [AFTERNOON, EVENING] : [EVENING]) {
      if (!busy.some((b) => overlaps(b, { day, from, to }))) all.push({ day, from, to });
    }
  }
  const deadline = Math.min(7, ...events.filter((e) => e.eligible && e.kind !== 'flavor').map((e) => e.to));
  const early = all.filter((t) => t.day < deadline);
  const free = early.length >= n ? early : all;
  const rnd = uiRng(seed, week + 1000);
  while (free.length > n) free.splice(Math.floor(rnd() * free.length), 1);
  return free;
}

// ---------- events ----------
// Which days of the week an event covers: [first day, last day].
type Days = [first: number, last: number];
const DAYS_BY_TYPE: Record<string, Days> = { exam: [2, 4], apcs: [5, 5], gsat: [4, 6], flavor: [0, 6], selection: [6, 6] };
const DAYS_BY_ID: Record<string, Days> = {
  ioicamp: [2, 6], ioi: [0, 5],
  national_training: [0, 5], science_qual_exam: [3, 4],
};
// TOI camps run from the Monday of the first week to the Saturday of the second,
// with 一模 on the first Sunday and 二模 on the last Saturday.
const TOI_CAMPS = new Set<string | undefined>(['toi1', 'toi2']);
const MOCK_DAYS = [6, 5];
const CAMPS = new Set<string | undefined>(['toi1', 'toi2', 'ioicamp', 'ioi', 'national_training']);
const SHORT: Partial<Record<ContestId, Text>> = {
  regional: { zh: '區賽', en: 'Regional' },
  nhspc: { zh: '全國賽', en: 'NHSPC' },
  ioicamp: { zh: 'IOICamp', en: 'IOICamp' },
  toiPrelim: { zh: 'TOI 初選', en: 'TOI Prelim' },
  toi1: { zh: 'TOI 一階', en: 'TOI Stage 1' },
  toi2: { zh: 'TOI 二階', en: 'TOI Stage 2' },
  apio: { zh: 'APIO', en: 'APIO' },
  ioi: { zh: 'IOI', en: 'IOI' },
};
export const shortName = (id: ContestId): Text => SHORT[id] ?? CONTESTS[id];

function makeEvent(ev: ScheduleEvent, week: number, extra: Partial<Pick<CalendarEvent, 'round' | 'eligible' | 'skipped'>> = {}): CalendarEvent {
  const def: ContestDef | null = ev.type === 'contest' ? CONTESTS[ev.id] : null;
  const base: Text = ev.type === 'contest' ? shortName(ev.id) : { zh: ev.zh, en: ev.en };
  const hours = def && ([9, 9 + def.duration / 60] as [number, number]);
  const round = def && roundGap(def) > 0 ? roundName(extra.round ?? 0) : null;
  const camp = CAMPS.has(ev.id);
  const mockDay = TOI_CAMPS.has(ev.id) ? MOCK_DAYS[extra.round ?? 0] : null;
  const [from, to]: Days = mockDay !== null ? [0, mockDay] : DAYS_BY_ID[ev.id ?? ''] ?? DAYS_BY_TYPE[ev.type] ?? [5, 5];
  return {
    week,
    id: ev.id ?? ev.type,
    kind: camp ? 'camp' : ev.type === 'custom' ? 'exam' : ev.type,
    name: round ? { zh: `${base.zh} ${round.zh}`, en: `${base.en} ${round.en}` } : base,
    campName: base,
    from,
    to,
    on: mockDay ?? from,
    mock: mockDay === null || !hours ? null : { day: mockDay, from: hours[0], to: hours[1], name: round ?? base },
    allDay: ev.id === 'ioicamp',
    hours: hours && !camp ? hours : ev.type === 'apcs' ? [13, 17] : null,
    eligible: true,
    ...extra,
  };
}

/** When a contest takes place in a school year (0 = 高一): its week, and its first and last day. */
export function contestDates(id: ContestId, year: number) {
  const ev = SCHEDULE.find((e) => e.type === 'contest' && e.id === id)!;
  const week = year * WEEKS_PER_YEAR + ev.week;
  const last = (CONTESTS[id].days ?? 1) - 1;
  const later = roundGap(CONTESTS[id]) > 0 ? last : 0; // rounds in later weeks
  const [a, b] = [makeEvent(ev, week), makeEvent(ev, week, { round: later })];
  return { week, from: dateOf(week, a.from), to: dateOf(week + later * roundGap(CONTESTS[id]), b.to) };
}
/** The days of the APCS exams in a school year. */
export const apcsDates = (year: number) => SCHEDULE.filter((e) => e.type === 'apcs').map((e) => {
  const week = year * WEEKS_PER_YEAR + e.week;
  return { week, day: dateOf(week, makeEvent(e, week).from) };
});

const byDay = (a: CalendarEvent, b: CalendarEvent) => a.week - b.week || a.on - b.on;

/** Everything from this week on, sorted. */
export function calendarEvents(state: GameState): CalendarEvent[] {
  const p = state.player;
  const out: CalendarEvent[] = [];
  if (state.week < TOTAL_WEEKS) {
    for (const u of upcomingEvents(state, TOTAL_WEEKS - state.week)) {
      const week = state.week + u.inWeeks;
      const def = u.ev.type === 'contest' ? CONTESTS[u.ev.id] : null;
      const skipped = !!def?.skipIf && hasQual(p, def.skipIf, weekInfo(week).year);
      const ev = makeEvent(u.ev, week, { round: u.round ?? 0, eligible: u.eligible && !skipped, skipped });
      out.push({ ...ev, name: withRegion(ev.name, ev.id, state) });
    }
    // upcomingEvents leaves out flavor weeks (過年).
    for (let w = state.week; w < TOTAL_WEEKS; w++) {
      for (const ev of SCHEDULE) if (ev.type === 'flavor' && ev.week === weekInfo(w).weekOfYear) out.push(makeEvent(ev, w));
    }
  }
  return out.sort(byDay);
}

// ---------- everyday life on the timetable ----------
const T = (zh: string, en: string): Text => ({ zh, en });

export type RoutineKind = 'sleep' | 'commute' | 'class' | 'meal' | 'exam' | 'camp' | 'decor';
export interface RoutineBlock extends NamedBlock {
  kind: RoutineKind;
}

/** Fixed blocks of a week: sleep, commute, class, meals; camps and exams replace class. */
export function routineBlocks(week: number, events: CalendarEvent[] = []): RoutineBlock[] {
  const vac = weekInfo(week).vacation;
  const camp = campOf(events);
  const exam = events.find((e) => e.kind === 'exam');
  const out: RoutineBlock[] = [];
  const add = (day: number, from: number, to: number, kind: RoutineKind, name: Text) => out.push({ day, from, to, kind, name });
  for (let d = 0; d < 7; d++) {
    const weekend = d >= 5;
    if (camp && inCamp(camp, d)) {
      add(d, 7, 8, 'meal', T('早餐', 'Breakfast'));
      if (camp.allDay) add(d, 9, 22, 'camp', camp.campName);
      else if (camp.mock?.day === d) add(d, camp.mock.to + 1, 17, 'camp', camp.campName);
      else add(d, 8, vac ? 13.5 : 17, 'camp', camp.campName);
    } else if (vac || weekend) {
      add(d, 7, vac && !camp?.allDay ? 9.5 : 9, 'sleep', T('睡到自然醒', 'Sleep in'));
      if (!events.some((e) => e.hours && e.eligible && d >= e.from && d <= e.to)) add(d, 12, 13, 'meal', T('午餐', 'Lunch'));
    } else {
      add(d, 7, 8, 'commute', T('通勤、早自習', 'Commute'));
      const testing = exam && d >= exam.from && d <= exam.to;
      add(d, 8, 12, testing ? 'exam' : 'class', testing ? exam.name : T('上課', 'Class'));
      add(d, 12, 13, 'meal', T('午餐、午休', 'Lunch, nap'));
      add(d, 13, 17, testing ? 'exam' : 'class', testing ? exam.name : T('上課', 'Class'));
    }
    if (!(camp?.allDay && inCamp(camp, d))) add(d, 17.5, 18.5, 'meal', T('晚餐', 'Dinner'));
    add(d, 23, 24, 'sleep', T('睡覺', 'Sleep'));
  }
  return out;
}

// Small decorations. They never change anything in the game.
const FREE = [
  T('倒垃圾', 'Take out the trash'), T('買雞排', 'Buy fried chicken'), T('追劇', 'Watch a series'),
  T('洗衣服', 'Laundry'), T('跟同學聊天', 'Chat with friends'), T('看比賽影片', 'Watch a contest stream'),
  T('幫忙買醬油', 'Errand: soy sauce'), T('整理書桌', 'Tidy the desk'), T('聽音樂發呆', 'Music, daydream'),
  T('去超商領包裹', 'Pick up a parcel'), T('全家去吃火鍋', 'Family hot pot'), T('重灌電腦', 'Reinstall the PC'),
  T('換鍵盤鍵帽', 'Swap keycaps'), T('陪阿嬤看電視', 'TV with grandma'),
];
// Evenings at a camp.
const CAMP = [
  T('打桌遊', 'Board games'), T('狼人殺', 'Werewolf'), T('打日麻', 'Riichi mahjong'), T('玩拿破崙', 'Napoleon (cards)'),
  T('交誼廳聊天', 'Chat in the lounge'), T('一起買宵夜', 'Late-night snacks'), T('跟室友聊天', 'Talk with roommates'),
  T('大螢幕看動畫', 'Anime on the big screen'),
];
const SUMMER = [T('吃剉冰', 'Shaved ice'), T('去游泳', 'Go swimming'), T('打蚊子', 'Hunt mosquitoes')];
const WINTER = [T('喝熱可可', 'Hot cocoa'), T('窩在棉被裡', 'Hide under the blanket'), T('吃薑母鴨', 'Ginger duck hot pot')];
const CLASS = [
  T('體育課', 'PE class'), T('數學小考', 'Math quiz'), T('朝會', 'Morning assembly'), T('英文單字考', 'Vocabulary quiz'),
  T('社團活動', 'Club period'), T('打掃時間', 'Cleaning time'), T('電腦課', 'Computer class'), T('借課考試', 'Borrowed for a test'),
];

/** A tiny hash-seeded generator, separate from state.rng so decoration never shifts the game. */
function uiRng(seed: number, week: number) {
  let a = (Math.imul(seed >>> 0, 0x9e3779b1) ^ Math.imul(week + 1, 0x85ebca6b)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One or two little things of the week (plus one in class; at a camp, what people do there at night); same seed, same week, same answer. */
export function decorBlocks(state: SeededWeek, events: CalendarEvent[] = []): RoutineBlock[] {
  const { week } = state;
  const { vacation, month } = weekInfo(week);
  const rnd = uiRng(state.seed, week);
  const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)];
  const pool = [...FREE, ...(month >= 6 && month <= 9 ? SUMMER : month === 12 || month <= 2 ? WINTER : [])];
  const camp = campOf(events);
  const taken = [...slotTimes(state, events), ...timedBlocks(events)];
  const places = [0, 1, 2, 3, 4, 5, 6].map((d) => [d, 19.5, 20.5]).concat(camp ? [] : [[5, 10, 11], [6, 10, 11]])
    .map(([day, from, to]): TimeSlot => (camp?.allDay && inCamp(camp, day) ? { day, from: 22, to: 23 } : { day, from, to }))
    .filter(({ day, from, to }) => !taken.some((t) => overlaps(t, { day, from, to })));
  const out: RoutineBlock[] = [];
  const n = 1 + Math.floor(rnd() * 2);
  while (out.length < n && places.length) {
    const { day, from, to } = places.splice(Math.floor(rnd() * places.length), 1)[0];
    const names = inCamp(camp, day) ? CAMP : pool;
    let name = pick(names);
    while (out.some((b) => b.name === name)) name = pick(names);
    out.push({ day, from, to, kind: 'decor', name });
  }
  // Monday or Tuesday: exam days are Wednesday to Friday.
  if (!vacation && !camp) {
    const from = pick([9, 10, 14, 15]);
    out.push({ day: Math.floor(rnd() * 2), from, to: from + 1, kind: 'decor', name: pick(CLASS) });
  }
  return out;
}

// ---------- school breaks ----------
/** Winter or summer, from its first to its last game week. */
export interface SchoolBreak extends Text {
  from: number;
  to: number;
}

/** The break this week is in and the one after it. */
export function schoolBreaks(week: number): { now: SchoolBreak | null; next: SchoolBreak | null } {
  const off = (w: number) => w < TOTAL_WEEKS && weekInfo(w).vacation;
  const at = (from: number): SchoolBreak => {
    let to = from;
    while (off(to + 1)) to++; // the summer runs on into the next school year
    return { ...(dateOf(from).m < 6 ? T('寒假', 'Winter break') : T('暑假', 'Summer break')), from, to };
  };
  const now = off(week) ? at(week) : null;
  let w = (now ? now.to : week) + 1;
  while (w < TOTAL_WEEKS && !off(w)) w++;
  return { now, next: w < TOTAL_WEEKS ? at(w) : null };
}
