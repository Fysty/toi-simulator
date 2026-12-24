// Dates and calendar content for the UI: pure functions, no DOM. The rules only
// know which week something happens in; the day and hour are chosen here.
import { weekInfo, TOTAL_WEEKS } from '../core/calendar.js';
import { slotsFor, upcomingEvents, isEligible, roundName } from '../core/game.js';
import { roundGap } from '../core/contestSession.js';
import { hasQual } from '../core/player.js';
import { SCHEDULE } from '../data/schedule.js';
import { CONTESTS } from '../data/contests.js';

const DAY_MS = 864e5;
const WEEK0 = Date.UTC(2026, 7, 3); // Monday of game week 0

export const DAY_START = 7; // first hour on the timetable
export const DAY_END = 24;
export const DAY_NAMES = { zh: ['一', '二', '三', '四', '五', '六', '日'], en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };

/** Calendar date of a day (0 = Monday) in a game week. month is 1–12. */
export function dateOf(week, day = 0) {
  const d = new Date(WEEK0 + (week * 7 + day) * DAY_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

export function weekRange(week) {
  const a = dateOf(week);
  const b = dateOf(week, 6);
  return `${a.y}/${a.m}/${a.d} – ${b.m}/${b.d}`;
}

// ---------- slots ----------
// The engine plays the slots in order and then holds the week's exam or contest.
// So slots are free evenings and afternoons in time order, all before the last
// day of whatever happens this week; which ones are free varies by week.
const EVENING = [19, 22];
const AFTERNOON = [14, 17];
const overlaps = (a, b) => a.day === b.day && a.from < b.to && b.from < a.to;
const timedBlocks = (events) => events.filter((e) => e.hours).map((e) => ({ day: e.from, from: e.hours[0], to: e.hours[1] }));

/** The week's slots [{ day, from, to }]. events: this week's calendarEvents(). */
export function slotTimes(state, events = []) {
  const { week, seed } = state;
  const n = slotsFor({ week });
  const { vacation } = weekInfo(week);
  const busy = timedBlocks(events);
  const all = [];
  for (let day = 0; day < 7; day++) {
    for (const [from, to] of vacation || day > 4 ? [AFTERNOON, EVENING] : [EVENING]) {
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
const DAYS_BY_TYPE = { exam: [2, 4], apcs: [5, 5], gsat: [4, 6], flavor: [0, 6], selection: [6, 6] };
const DAYS_BY_ID = {
  toi1: [0, 5], toi2: [0, 5], ioicamp: [0, 4], ioi: [0, 5],
  national_training: [0, 5], science_qual_exam: [3, 4],
};
const CAMPS = new Set(['toi1', 'toi2', 'ioicamp', 'ioi', 'national_training']);
const SHORT = {
  regional: { zh: '區賽', en: 'Regional' },
  nhspc: { zh: '全國賽', en: 'NHSPC' },
  ioicamp: { zh: 'IOICamp', en: 'IOICamp' },
  toiPrelim: { zh: 'TOI 初選', en: 'TOI Prelim' },
  toi1: { zh: 'TOI 一階', en: 'TOI Stage 1' },
  toi2: { zh: 'TOI 二階', en: 'TOI Stage 2' },
  apio: { zh: 'APIO', en: 'APIO' },
  ioi: { zh: 'IOI', en: 'IOI' },
};
export const shortName = (id) => SHORT[id] ?? CONTESTS[id];

function makeEvent(ev, week, extra = {}) {
  const contest = ev.type === 'contest';
  const def = contest ? CONTESTS[ev.id] : null;
  const base = contest ? shortName(ev.id) : { zh: ev.zh, en: ev.en };
  const round = contest && roundGap(def) > 0 ? roundName(extra.round ?? 0) : null;
  const camp = CAMPS.has(ev.id);
  const [from, to] = DAYS_BY_ID[ev.id] ?? DAYS_BY_TYPE[ev.type] ?? [5, 5];
  return {
    week,
    id: ev.id ?? ev.type,
    kind: camp ? 'camp' : contest ? 'contest' : ev.type === 'custom' ? 'exam' : ev.type,
    name: round ? { zh: `${base.zh} ${round.zh}`, en: `${base.en} ${round.en}` } : base,
    from,
    to,
    hours: contest && !camp ? [9, 9 + def.duration / 60] : ev.type === 'apcs' ? [13, 17] : null,
    eligible: true,
    result: null,
    ...extra,
  };
}

const byDay = (a, b) => a.week - b.week || a.from - b.from;

/** Everything on the calendar, past and future, sorted: one pass over the game. */
export function calendarEvents(state) {
  const p = state.player;
  const out = [];
  // Past weeks: fixed events, and only the contests you actually entered.
  for (let w = 0; w < Math.min(state.week, TOTAL_WEEKS); w++) {
    const info = weekInfo(w);
    for (const ev of SCHEDULE) {
      if (ev.type === 'contest' || ev.type === 'selection' || ev.week !== info.weekOfYear) continue;
      if (isEligible({ ...p, grade: info.grade }, ev, info.year)) out.push(makeEvent(ev, w));
    }
  }
  const contest = (id) => ({ type: 'contest', id });
  for (const r of state.results) {
    const def = CONTESTS[r.contestId];
    if (!def) continue; // the TOI 決選
    const gap = roundGap(def);
    const rounds = gap > 0 ? def.days : 1;
    for (let k = 0; k < rounds; k++) {
      const last = k === rounds - 1;
      out.push(makeEvent(contest(r.contestId), r.week - (rounds - 1 - k) * gap, { round: k, result: last ? r : null }));
    }
  }
  // Rounds already played of a contest that is still going on.
  const running = state.pendingContest ?? state.roundContest;
  if (running) {
    const gap = roundGap(CONTESTS[running.contestId]);
    for (let k = 0; k <= (gap > 0 ? running.day : 0); k++) {
      out.push(makeEvent(contest(running.contestId), (running.startWeek ?? running.week) + k * gap, { round: k }));
    }
  }
  if (state.week < TOTAL_WEEKS) {
    for (const u of upcomingEvents(state, TOTAL_WEEKS - state.week)) {
      const week = state.week + u.inWeeks;
      const def = u.ev.type === 'contest' ? CONTESTS[u.ev.id] : null;
      const skipped = !!def?.skipIf && hasQual(p, def.skipIf, weekInfo(week).year);
      out.push(makeEvent(u.ev, week, { round: u.round ?? 0, eligible: u.eligible && !skipped, skipped }));
    }
    // upcomingEvents leaves out flavor weeks (過年).
    for (let w = state.week; w < TOTAL_WEEKS; w++) {
      for (const ev of SCHEDULE) if (ev.type === 'flavor' && ev.week === weekInfo(w).weekOfYear) out.push(makeEvent(ev, w));
    }
  }
  return out.sort(byDay);
}

// ---------- everyday life on the timetable ----------
const T = (zh, en) => ({ zh, en });

/** Fixed blocks of a week: sleep, commute, class, meals; camps and exams replace class. */
export function routineBlocks(week, events = []) {
  const vac = weekInfo(week).vacation;
  const camp = events.find((e) => e.kind === 'camp' && e.eligible);
  const exam = events.find((e) => e.kind === 'exam');
  const out = [];
  const add = (day, from, to, kind, name) => out.push({ day, from, to, kind, name });
  for (let d = 0; d < 7; d++) {
    const weekend = d >= 5;
    if (camp && d >= camp.from && d <= camp.to) {
      add(d, 7, 8, 'meal', T('早餐', 'Breakfast'));
      add(d, 8, vac ? 13.5 : 17, 'camp', camp.name);
    } else if (vac || weekend) {
      add(d, 7, vac ? 9.5 : 9, 'sleep', T('睡到自然醒', 'Sleep in'));
      if (!events.some((e) => e.hours && e.eligible && d >= e.from && d <= e.to)) add(d, 12, 13, 'meal', T('午餐', 'Lunch'));
    } else {
      add(d, 7, 8, 'commute', T('通勤、早自習', 'Commute'));
      const testing = exam && d >= exam.from && d <= exam.to;
      add(d, 8, 12, testing ? 'exam' : 'class', testing ? exam.name : T('上課', 'Class'));
      add(d, 12, 13, 'meal', T('午餐、午休', 'Lunch, nap'));
      add(d, 13, 17, testing ? 'exam' : 'class', testing ? exam.name : T('上課', 'Class'));
    }
    add(d, 17.5, 18.5, 'meal', T('晚餐', 'Dinner'));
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
const SUMMER = [T('吃剉冰', 'Shaved ice'), T('去游泳', 'Go swimming'), T('打蚊子', 'Hunt mosquitoes')];
const WINTER = [T('喝熱可可', 'Hot cocoa'), T('窩在棉被裡', 'Hide under the blanket'), T('吃薑母鴨', 'Ginger duck hot pot')];
const CLASS = [
  T('體育課', 'PE class'), T('數學小考', 'Math quiz'), T('朝會', 'Morning assembly'), T('英文單字考', 'Vocabulary quiz'),
  T('社團活動', 'Club period'), T('打掃時間', 'Cleaning time'), T('電腦課', 'Computer class'), T('借課考試', 'Borrowed for a test'),
];

/** A tiny hash-seeded generator, separate from state.rng so decoration never shifts the game. */
function uiRng(seed, week) {
  let a = (Math.imul(seed >>> 0, 0x9e3779b1) ^ Math.imul(week + 1, 0x85ebca6b)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One or two little things of the week (plus one in class); same seed, same week, same answer. */
export function decorBlocks(state, events = []) {
  const { week } = state;
  const { vacation, month } = weekInfo(week);
  const rnd = uiRng(state.seed, week);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const pool = [...FREE, ...(month >= 6 && month <= 9 ? SUMMER : month === 12 || month <= 2 ? WINTER : [])];
  const camp = events.some((e) => e.kind === 'camp' && e.eligible);
  const taken = [...slotTimes(state, events), ...timedBlocks(events)];
  const places = [0, 1, 2, 3, 4, 5, 6].map((d) => [d, 19.5, 20.5]).concat(camp ? [] : [[5, 10, 11], [6, 10, 11]])
    .filter(([day, from, to]) => !taken.some((t) => overlaps(t, { day, from, to })));
  const out = [];
  const n = 1 + Math.floor(rnd() * 2);
  while (out.length < n && places.length) {
    const [day, from, to] = places.splice(Math.floor(rnd() * places.length), 1)[0];
    let name = pick(pool);
    while (out.some((b) => b.name === name)) name = pick(pool);
    out.push({ day, from, to, kind: 'decor', name });
  }
  // Monday or Tuesday: exam days are Wednesday to Friday.
  if (!vacation && !camp) {
    const from = pick([9, 10, 14, 15]);
    out.push({ day: Math.floor(rnd() * 2), from, to: from + 1, kind: 'decor', name: pick(CLASS) });
  }
  return out;
}

// ---------- month view ----------
/** Game weeks shown for a month `offset` months from August 2026 (0…35). */
export const MONTHS = 36;
export const monthOffset = (week) => {
  const { y, m } = dateOf(Math.max(0, Math.min(TOTAL_WEEKS - 1, week)), 3); // the month most of the week is in
  return (y - 2026) * 12 + m - 8;
};
export function monthWeeks(offset) {
  const y = 2026 + Math.floor((7 + offset) / 12);
  const m = ((7 + offset) % 12) + 1;
  const weeks = [];
  for (let w = 0; w < TOTAL_WEEKS; w++) {
    if ([dateOf(w), dateOf(w, 6)].some((d) => d.y === y && d.m === m)) weeks.push(w);
  }
  return { y, m, weeks };
}
