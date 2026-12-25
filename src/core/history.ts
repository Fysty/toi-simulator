// Playthrough history: what is recorded each week and after each contest, and
// pure helpers to query and format it (term grouping, weekly stat changes, the
// verdict log, plain-text export). No DOM. Recording never touches the rng.
//
// Recorded in game state (plain JSON):
//   state.startStats            statsSnapshot() of the new player (before week 1)
//   state.log[i]                { week, label, messages, plan?, focus?, stats? }
//   state.results[i]            { …summary, days?, dayEvent?, weeks? } (see contestDetail)
// Old saves miss the optional fields: helpers treat missing as "not shown".
import { TOPICS, TOPIC_IDS, TOPIC_BY_ID } from '../data/topics.ts';
import { CONTESTS, contestName } from '../data/contests.ts';
import { BUG_REASONS } from '../data/bugs.ts';
import { BACKGROUND_BY_ID } from '../data/backgrounds.ts';
import { ACTIVITIES } from './activities.ts';
import { weekInfo } from './calendar.ts';
import { contestDef } from './region.ts';
import { APIO_MEDAL_PLACES } from './selection.ts';
import { round1 as r1 } from './util.ts';
import type {
  ActivityId, ContestDef, ContestDetail, ContestId, DailyParts, FinalizedResult, GameState, Lang, Localize, LogEntry,
  Player, ResultEntry, RunEvent, RunEventKind, SelectionSummary, Skills, Stats, Text, Tone, TopicId, TopicWeight, Translate,
} from './types.ts';

export const apioTeamLine = (rank: number): Text => ({
  zh: `APIO 臺灣隊內第 ${rank} 名。隊內前 ${APIO_MEDAL_PLACES} 名（含同分）有得牌資格，所有人的分數都計入決選。`,
  en: `You ranked ${rank} in Taiwan. The top ${APIO_MEDAL_PLACES} including ties are eligible for medals. All scores count toward selection.`,
});

// ---------- recording ----------

/** A compact copy of the stats worth tracking week to week. */
export function statsSnapshot(p: Player): Stats {
  const skills = {} as Skills;
  for (const id of TOPIC_IDS) skills[id] = r1(p.skills[id] ?? 0);
  const s: Stats = {
    skills,
    speed: r1(p.speed),
    debug: r1(p.debug),
    impl: r1(p.impl ?? 0),
    energy: Math.round(p.energy),
    stress: Math.round(p.stress),
    motivation: Math.round(p.motivation),
    grades: r1(p.grades),
    rating: p.rating ?? null,
  };
  if (p.favour) s.favour = { ...p.favour };
  if (p.apcs) s.apcs = [p.apcs.conceptLevel, p.apcs.implLevel, p.apcs.implScore];
  if (p.gsat !== null && p.gsat !== undefined) s.gsat = p.gsat;
  return s;
}

/** One verdict-log line without the bulky fields (formatEvent still reads it). */
export function compactEvent(e: RunEvent): RunEvent {
  const c: RunEvent = { kind: e.kind, t: Math.round(e.t) };
  if (e.problem !== undefined) c.problem = e.problem;
  const set = e.kind === 'ac' && Array.isArray(e.solved) && e.solved.length ? e.solved : e.subtasks;
  if (Array.isArray(set) && set.length) c.subtasks = set.slice();
  else if (e.subtask !== undefined) c.subtasks = [e.subtask];
  if (e.points !== undefined) c.points = e.points;
  if (e.retry) c.retry = true;
  if (e.mle) c.mle = true;
  if (e.minutes !== undefined) c.minutes = e.minutes;
  if (e.kind === 'test' && e.count !== undefined) {
    c.count = e.count;
    c.mismatch = e.mismatch;
    c.scope = e.scope;
  }
  if (e.kind === 'think') {
    c.idea = e.idea;
    if (e.simplifying) c.simplifying = true;
    if (e.inspiration) c.inspiration = e.inspiration;
  }
  if (e.blindSpot) c.blindSpot = true;
  if (e.kind === 'repair') c.repaired = e.repaired;
  const { reason } = e;
  if (e.kind === 'wa' && typeof reason === 'object') {
    const k = BUG_REASONS.findIndex((b) => b === reason || b.zh === reason.zh);
    if (k >= 0) c.reason = k;
  }
  if (e.kind === 'event') {
    c.zh = e.zh;
    c.en = e.en;
  }
  return c;
}

/**
 * The detail of a finished contest result r (finalizeContest / runContest
 * shape) to keep with its state.results entry: per day/round the problems,
 * per-problem scores and a compact verdict log; the day event; for a staged
 * contest the week of each round.
 */
export function contestDetail(
  r: Pick<FinalizedResult, 'days' | 'dayEvent'>,
  def: Pick<ContestDef, 'days' | 'dayGap'>,
  startWeek: number | null = null,
): ContestDetail {
  const out: ContestDetail = {
    days: (r.days ?? []).map((d) => ({
      problems: d.problems.map((pr) => ({
        label: pr.label,
        name: pr.name,
        topics: (pr.topics?.length ? pr.topics.map((t) => t.id) : [pr.primary]).filter((id) => id !== undefined),
        difficulty: Math.round(pr.difficulty),
        subtasks: pr.subtasks.slice(),
      })),
      score: d.run.score,
      perProblem: d.run.perProblem.slice(),
      events: d.run.events.map(compactEvent),
    })),
    dayEvent: r.dayEvent ? { zh: r.dayEvent.zh, en: r.dayEvent.en } : null,
  };
  const gap = (def.days ?? 1) > 1 ? Math.floor(Number(def.dayGap) || 0) : 0;
  if (gap > 0 && startWeek !== null && startWeek !== undefined) {
    out.weeks = out.days.map((_, k) => startWeek + k * gap);
  }
  return out;
}

// ---------- language helpers ----------
/** L and tr for a language. */
export const localizer = (lang: Lang): { L: Localize; tr: Translate } => ({
  L: (zh, en) => (lang === 'zh' ? zh : en),
  tr: (o) => (o == null ? '' : typeof o === 'string' ? o : (o[lang] ?? o.zh)),
});

// ---------- verdict log (shared with the contest screen) ----------

export const fmtClock = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/**
 * Every topic of a problem, highest weight first: 「動態規劃・圖論」 / "DP · Graphs".
 * Works on full, compact and history problems (topics as ids or {id, w}) and
 * old saves that only have `primary`.
 */
export function topicNames(pr: { topics?: (TopicId | TopicWeight)[]; primary?: TopicId }, L: Localize, tr: Translate) {
  const ids = pr.topics?.length ? pr.topics.map((t) => (typeof t === 'string' ? t : t.id)) : [pr.primary];
  return ids.map((id) => (id ? tr(TOPIC_BY_ID[id] ?? { zh: id, en: id }) : '')).join(L('・', ' · '));
}

/**
 * One verdict-log line. problems: the day's problems (full or compact).
 * cls: the tone to show it in.
 */
export function formatEvent(e: RunEvent, problems: { label: string }[], L: Localize, tr: Translate): { text: string; cls: Tone } {
  const pr = e.problem !== undefined ? problems[e.problem] : null;
  // An AC lists every subtask it passed (the set and what it covers).
  const set = e.kind === 'ac' && Array.isArray(e.solved) && e.solved.length ? e.solved : e.subtasks;
  const subs = Array.isArray(set) && set.length ? set : e.subtask !== undefined ? [e.subtask] : [];
  const subText = subs.length ? L(` 子任務 ${subs.map((j) => j + 1).join('、')}`, ` subtask${subs.length > 1 ? 's' : ''} ${subs.map((j) => j + 1).join(', ')}`) : '';
  const where = pr ? ` ${pr.label}${subText}` : '';
  const pts = e.points !== undefined ? ` (+${e.points})` : '';
  const again = e.retry ? L('（換個角度）', ' (fresh angle)') : '';
  const reason = typeof e.reason === 'number' ? BUG_REASONS[e.reason] : e.reason;
  const kinds: Record<RunEventKind, [text: string, cls: Tone]> = {
    ac: [`✅ AC${where}${pts}${again}`, 'good'],
    wa: [`❌ WA${where}${reason ? ` — ${tr(reason)}` : ''}`, 'bad'],
    tle: [`⏱ ${e.mle ? 'MLE' : 'TLE'}${where} — ${L('想法對了，但太慢 / 太肥', 'right idea, too slow / too big')}`, 'bad'],
    think: [`💭${where} · ${e.minutes}′ · ` + (e.simplifying ? L('想實作 · ', 'Implementation · ') : '') + (
      e.idea === 'simplified' ? L('解法簡化了', 'Simpler solution')
        : e.idea === 'unchanged' ? L('沒想到更簡單的寫法', 'No simpler solution found')
        : e.idea === 'ready' ? L('想到解法了', 'Found a solution')
        : e.idea === 'close' ? L('快想通了', 'Almost there')
        : e.idea === 'lead' ? L('有點方向了', 'Found a lead')
        : L('還在摸索', 'Still exploring'))
        + (e.inspiration === 'ready' ? L(' · 想到滿分解了', ' · Found the full solution')
          : e.inspiration ? L(' · 滿分解有了新線索', ' · A lead on the full solution') : '')
        + (e.blindSpot ? L(' · 陷入盲點', ' · Tunnel vision') : ''), e.blindSpot ? 'bad' : 'muted'],
    stuck: [`🤔${where} ${L('想不出來，卡住了', 'no idea, stuck')}${again}`, 'muted'],
    gaveup: [`🏳️${where} ${L('放棄', 'gave up')}`, 'bad'],
    debugfail: [`🐛${where} ${L('找不到 bug⋯⋯', "can't find the bug...")}`, 'bad'],
    optfail: [`🐢${where} ${L('壓常失敗，還是太慢', 'optimization failed, still too slow')}`, 'bad'],
    draft: [`💻${where} ${L('已寫完，尚未提交', 'written, not submitted')}`, 'muted'],
    repair: [`🔧${where} ${e.repaired === 'candidate' ? L('已修正程式', 'solution fixed') : L('已修正對拍工具', 'test tools fixed')}`, 'good'],
    test: [`🔁${where} ` + (e.count
      ? (e.scope === 'quick' ? L('簡單生', 'Quick') : e.scope === 'thorough' ? L('認真生', 'Thorough') : L('對拍', 'Test'))
        + ' · ' + (e.mismatch ? L('找到反例', 'failing case found') : L('沒找到反例', 'no failing case found'))
        + L(`（${e.minutes} 分鐘）`, ` (${e.minutes} min)`)
      : L('對拍完成', 'stress-tested')), e.mismatch ? 'bad' : 'muted'],
    hack: [`🎲${where} ${L('唬爛', 'heuristic hack')}${pts}`, e.points ? 'good' : 'muted'],
    read: [pr ? `📖 ${L(`讀了${where}`, `read${where}`)}` : `📖 ${L('把剩下的題目讀過一遍', 'read the remaining problems')}`, 'muted'],
    rest: [`🧋 ${L('休息一下、喝口飲料', 'took a break and a drink')}`, 'muted'],
    wait: [`⏳${where} ${L(`上傳間隔限制，等了 ${e.minutes} 分鐘`, `submission interval: waited ${e.minutes} min`)}`, 'muted'],
    // Only in saves from when the last minutes had a longer interval.
    blocked: [`⌛${where} ${L('時間到了，來不及交', "time's up before you could submit")}`, 'bad'],
    // Only work on a problem can be left unfinished; a break just runs out.
    timeout: e.full ? [`🎉 ${L('時間到，全部寫完了！', "time's up, and everything is solved!")}`, 'good']
      : pr ? [`⌛${where} ${L('時間到了，沒寫完', "time's up before you finished")}`, 'bad']
      : [`⌛ ${L('時間到了', "time's up")}`, 'muted'],
    end: [`🏁 ${L('提早結束', 'ended early')}`, 'muted'],
    event: [`📢 ${tr({ zh: e.zh ?? '', en: e.en ?? '' })}`, 'contest'],
  };
  const [text, cls] = kinds[e.kind] ?? [`${e.kind}${where}`, 'muted'];
  return { text: `${fmtClock(e.t)} ${text}`, cls };
}

// ---------- stats ----------

const STAT_LABELS: Record<string, Text> = {
  energy: { zh: '體力', en: 'Energy' },
  stress: { zh: '壓力', en: 'Stress' },
  motivation: { zh: '動力', en: 'Motivation' },
  grades: { zh: '成績', en: 'Grades' },
  speed: { zh: '手速', en: 'Speed' },
  debug: { zh: '除錯', en: 'Debugging' },
  impl: { zh: '實作', en: 'Impl' },
  rating: { zh: 'Rating', en: 'Rating' },
};
const SKILL_SHORT: Record<string, Text> = {
  impl: { zh: '實作', en: 'Impl' }, // 'skills.impl': snapshots from before 實作 became a general skill
  math: { zh: '數學', en: 'Math' },
  greedy: { zh: '貪心', en: 'Greedy' },
  adhoc: { zh: '構造', en: 'Ad hoc' },
  ds: { zh: '資結', en: 'DS' },
  dp: { zh: 'DP', en: 'DP' },
  graph: { zh: '圖論', en: 'Graphs' },
  string: { zh: '字串', en: 'Strings' },
  geometry: { zh: '幾何', en: 'Geometry' },
};

/** {zh, en} name of a stat key ('stress', 'impl', 'skills.dp', …). */
export function statLabel(key: string): Text {
  if (key.startsWith('skills.')) {
    const id = key.slice(7);
    return SKILL_SHORT[id] ?? TOPIC_BY_ID[id as TopicId] ?? { zh: id, en: id };
  }
  return STAT_LABELS[key] ?? { zh: key, en: key };
}

// Smallest change worth listing: skills move in small steps.
const MIN_CHANGE = 0.5;
const DELTA_ORDER = ['energy', 'stress', 'motivation', 'grades', 'speed', 'debug', 'impl', 'rating'] as const;

/** A change of one stat; `from: null` when a rating first appears. */
export type StatChange = { key: string; d: number; from?: undefined } | { key: string; from: null; to: number };

/**
 * Stat changes from snapshot a to snapshot b: [{key, d}] (skills first, by
 * size), plus {key: 'rating', from: null, to} when a rating first appears.
 * Missing snapshots: [].
 */
export function statDelta(a: Stats | null | undefined, b: Stats | null | undefined): StatChange[] {
  if (!a || !b) return [];
  const out: StatChange[] = [];
  const skills: { key: string; d: number }[] = [];
  for (const id of Object.keys(b.skills ?? {}) as TopicId[]) {
    const d = r1((b.skills[id] ?? 0) - (a.skills?.[id] ?? 0));
    if (Math.abs(d) >= MIN_CHANGE) skills.push({ key: `skills.${id}`, d });
  }
  skills.sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  out.push(...skills);
  for (const k of DELTA_ORDER) {
    const x = a[k];
    const y = b[k];
    if (typeof y !== 'number') continue;
    if (typeof x !== 'number') {
      if (k === 'rating') out.push({ key: k, from: null, to: y });
      continue;
    }
    const d = r1(y - x);
    if (Math.abs(d) >= (k === 'rating' ? 1 : MIN_CHANGE)) out.push({ key: k, d });
  }
  return out;
}

const signed = (d: number) => {
  const v = Math.abs(d) >= 10 || Number.isInteger(d) ? Math.round(d) : r1(d);
  return `${d < 0 ? '−' : '+'}${Math.abs(v)}`;
};

/** 「DP +2 · 壓力 −5」 */
export function formatDelta(deltas: StatChange[], lang: Lang = 'zh') {
  const { tr } = localizer(lang);
  return deltas.map((x) => (x.from === null ? `${tr(statLabel(x.key))} ${x.to}` : `${tr(statLabel(x.key))} ${signed(x.d)}`)).join(' · ');
}

export const avgSkill = (stats: Pick<Stats, 'skills'> | null | undefined) => {
  const v = Object.values(stats?.skills ?? {});
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

// ---------- grouping ----------

export interface Term {
  key: string;
  year: number;
  half: number;
  label: Text;
}

/** The school term of a week: 上學期 Aug–Jan, 下學期 Feb–Jul (summer included). */
export function termOf(week: number): Term {
  const info = weekInfo(week);
  const half = info.weekOfYear < 26 ? 0 : 1;
  const g = '一二三'[info.grade - 10];
  return {
    key: `${info.year}-${half}`,
    year: info.year,
    half,
    label: half === 0 ? { zh: `高${g}上學期`, en: `Grade ${info.grade}, fall term` } : { zh: `高${g}下學期`, en: `Grade ${info.grade}, spring term` },
  };
}

export interface HistoryWeek {
  entry: LogEntry;
  deltas: StatChange[];
  contests: ResultEntry[];
}
export interface HistoryTerm {
  term: Term;
  weeks: HistoryWeek[];
  /** The stats at the end of the term, if known. */
  end: Stats | null;
}

/**
 * The run as terms → weeks. Each week: the log entry, its stat changes vs the
 * week before (or the start), and the contests whose result came that week.
 */
export function historyByTerm(state: GameState): HistoryTerm[] {
  const byWeek = new Map<number, ResultEntry[]>();
  for (const r of state.results ?? []) {
    if (!byWeek.has(r.week)) byWeek.set(r.week, []);
    byWeek.get(r.week)!.push(r);
  }
  const terms: HistoryTerm[] = [];
  let prev = state.startStats ?? null;
  for (const entry of state.log ?? []) {
    const term = termOf(entry.week);
    let t = terms.at(-1);
    if (!t || t.term.key !== term.key) terms.push((t = { term, weeks: [], end: null }));
    const deltas = entry.stats ? statDelta(prev, entry.stats) : [];
    t.weeks.push({ entry, deltas, contests: byWeek.get(entry.week) ?? [] });
    if (entry.stats) {
      prev = entry.stats;
      t.end = entry.stats;
    } else prev = null;
  }
  return terms;
}

/** Weekly series for charts: { weeks, avgSkill, stress, rating } (null where unknown). */
export function statSeries(state: GameState) {
  const out: { weeks: number[]; avgSkill: (number | null)[]; stress: (number | null)[]; rating: (number | null)[] } = { weeks: [], avgSkill: [], stress: [], rating: [] };
  for (const e of state.log ?? []) {
    out.weeks.push(e.week);
    out.avgSkill.push(e.stats ? r1(avgSkill(e.stats) ?? 0) : null);
    out.stress.push(e.stats ? e.stats.stress : null);
    out.rating.push(e.stats?.rating ?? null);
  }
  return out;
}

// ---------- text ----------

/** 「刷題 / 刷題 / 休息」 */
export function planText(plan: ActivityId[] | null | undefined, lang: Lang = 'zh') {
  const { tr } = localizer(lang);
  return (plan ?? []).map((id) => tr(ACTIVITIES[id] ?? { zh: id, en: id })).join(' / ');
}

/**
 * 「NHSPC：240 / 500 分 · 第 12 / 80 名 · 🏅 二等獎 · 差 3 分晉級」. With the
 * game state the 區賽 is named with its region, as contestDef and the journal
 * name it (「區域資訊學科能力競賽（區賽）・新北區」).
 */
export function contestLine(r: ResultEntry, lang: Lang = 'zh', state?: Pick<GameState, 'region'>) {
  const { L, tr } = localizer(lang);
  const def = state && r.contestId === 'regional' ? contestDef(state, 'regional') : contestName(r.contestId);
  const parts = [`${tr(def)}${L('：', ': ')}${r.score} / ${r.maxScore}${L(' 分', '')}`, L(`第 ${r.rank} / ${r.fieldSize} 名`, `rank ${r.rank} / ${r.fieldSize}`)];
  if (r.award) parts.push(`🏅 ${tr(r.award)}`);
  if (r.qualified) parts.push(`🎉 ${L('晉級', 'advanced to')} ${tr(CONTESTS[r.qualified] ?? { zh: r.qualified, en: r.qualified })}`);
  else if (r.gap != null && r.gap > 0) {
    // Selection results: weighted points, one decimal (「差 1.8 分」).
    const g = r.selection ? r.gap.toFixed(1) : r.gap;
    if (r.selection?.stage === 'final') parts.push(L(`差 ${g} 分入選國手`, `${g} short of the national team`));
    else parts.push(L(`差 ${g} 分晉級`, `${g} short of advancing`));
  } else if (r.pendingFinal) parts.push(L('國手名單待決選公布', 'team picked after APIO'));
  return parts.join(' · ');
}

// ---------- TOI selection (複選 / 第二階段 / 決選) ----------

const f1 = (x: number | null | undefined) => (typeof x === 'number' ? (Math.round(x * 10) / 10).toFixed(1) : '—');
const DAILY_PARTS: [key: keyof DailyParts, name: Text][] = [
  ['skill', { zh: '實力', en: 'skill' }],
  ['practice', { zh: '營隊練習', en: 'camp practice' }],
  ['motivation', { zh: '動力', en: 'motivation' }],
  ['condition', { zh: '狀態', en: 'condition' }],
  ['luck', { zh: '其他表現', en: 'other' }],
];

/** 「平時成績 65.7 = 基本 70 · 實力 −5.2 · 動力 +2.9 · 其他表現 +1.8」 (zero parts left out). */
export function dailyLine(daily: number, parts: Partial<DailyParts> | undefined, lang: Lang = 'zh') {
  const { L, tr } = localizer(lang);
  const bits = [`${L('基本', 'base')} ${parts?.base ?? 70}`];
  for (const [k, name] of DAILY_PARTS) {
    const v = parts?.[k];
    if (typeof v === 'number' && Math.abs(v) >= 0.05) bits.push(`${tr(name)} ${v < 0 ? '−' : '+'}${f1(Math.abs(v))}`);
  }
  return `${L('平時成績', 'Homework & practice')} ${f1(daily)} = ${bits.join(' · ')}`;
}

/**
 * The weighted selection scores of a result (r.selection) as text lines:
 * 複選 after 一階, the 第二階段 so far after 二階, the 決選 after APIO.
 * Old results without them: [].
 */
export function selectionLines(sel: SelectionSummary | null | undefined, lang: Lang = 'zh'): string[] {
  const { L } = localizer(lang);
  if (!sel) return [];
  const mocks = 'mocks' in sel ? sel.mocks.join(' + ') : '';
  if (sel.stage === 'prelim') {
    return [
      L(
        `複選成績 = 模擬競試 ${f1(sel.mockPct)}（${mocks} / ${sel.mockMax}）× 80% + 平時 ${f1(sel.daily)} × 20% = ${f1(sel.score)} 分`,
        `Stage-1 score = mocks ${f1(sel.mockPct)} (${mocks} / ${sel.mockMax}) × 80% + homework ${f1(sel.daily)} × 20% = ${f1(sel.score)}`,
      ),
      dailyLine(sel.daily, sel.dailyParts, lang),
      L(
        `營隊第 ${sel.rank} / ${sel.size} 名 · 前 ${sel.topK} 名進二階 · 錄取線 ${f1(sel.cutoff)} 分`,
        `Camp rank ${sel.rank} / ${sel.size} · top ${sel.topK} go on to stage 2 · line ${f1(sel.cutoff)}`,
      ),
    ];
  }
  if (sel.stage === 'stage2') {
    const e = sel.estimate;
    return [
      L(
        `第二階段（目前）= 模擬競試 ${f1(sel.mockPct)}（${mocks} / ${sel.mockMax}）× 75% + 平時 ${f1(sel.daily)} × 15% + APIO（待公布）× 10%`,
        `Stage 2 so far = mocks ${f1(sel.mockPct)} (${mocks} / ${sel.mockMax}) × 75% + homework ${f1(sel.daily)} × 15% + APIO (to come) × 10%`,
      ),
      dailyLine(sel.daily, sel.dailyParts, lang),
      L(
        `複選成績 ${f1(sel.prelim)}（佔決選 40%）· 不算 APIO 估計：決選約 ${f1(e.score)} 分，暫列第 ${e.rank} / ${e.size} 名，國手線（前 ${e.topK} 名）約 ${f1(e.cutoff)} 分`,
        `Stage-1 score ${f1(sel.prelim)} (40% of the final) · estimate without APIO: final about ${f1(e.score)}, rank ${e.rank} / ${e.size}, team line (top ${e.topK}) about ${f1(e.cutoff)}`,
      ),
    ];
  }
  if (sel.stage === 'final') {
    const me = sel.rows.find((x) => x.you)!;
    return [
      L(
        `決選成績 = 複選 ${f1(me.prelim)} × 40% + 第二階段 ${f1(me.stage2)} × 60% = ${f1(sel.score)} 分 · 第 ${sel.rank} / ${sel.size} 名 · 前 ${sel.topK} 名入選國手 · 國手線 ${f1(sel.cutoff)} 分`,
        `Final = stage 1 ${f1(me.prelim)} × 40% + stage 2 ${f1(me.stage2)} × 60% = ${f1(sel.score)} · rank ${sel.rank} / ${sel.size} · top ${sel.topK} make the team · line ${f1(sel.cutoff)}`,
      ),
      sel.apio
        ? L(
            `第二階段 = 模擬競試 ${f1(me.mockPct)} × 75% + 平時 ${f1(me.daily)} × 15% + APIO ${f1(me.apioPct)} × 10% = ${f1(me.stage2)} 分`,
            `Stage 2 = mocks ${f1(me.mockPct)} × 75% + homework ${f1(me.daily)} × 15% + APIO ${f1(me.apioPct)} × 10% = ${f1(me.stage2)}`,
          )
        : L(
            `第二階段 = 模擬競試 ${f1(me.mockPct)} × 80% + 平時 ${f1(me.daily)} × 20% = ${f1(me.stage2)} 分（沒有 APIO 成績）`,
            `Stage 2 = mocks ${f1(me.mockPct)} × 80% + homework ${f1(me.daily)} × 20% = ${f1(me.stage2)} (no APIO result)`,
          ),
    ];
  }
  return [];
}

const dayName = (r: ResultEntry, k: number, L: Localize) => {
  const def: Partial<ContestDef> = CONTESTS[r.contestId as ContestId] ?? {};
  const gap = (def.days ?? 1) > 1 ? Math.floor(Number(def.dayGap) || 0) : 0;
  return gap > 0 ? L(`第 ${k + 1} 場`, `Round ${k + 1}`) : `Day ${k + 1}`;
};

/** Contest detail as text lines (problems, scores, verdicts). */
export function contestTextLines(r: ResultEntry, lang: Lang = 'zh', state?: Pick<GameState, 'region'>) {
  const { L, tr } = localizer(lang);
  const lines = [`${r.contestId === 'toiFinal' ? '📋' : '🏁'} ${contestLine(r, lang, state)}`];
  for (const x of selectionLines(r.selection, lang)) lines.push(`  ${x}`);
  if (r.dayEvent) lines.push(`  📢 ${tr(r.dayEvent)}`);
  if (r.review) lines.push(`  🔍 ${L('賽後檢討', 'Review')}${L('：', ': ')}${tr(r.review)}`);
  const days = r.days ?? [];
  days.forEach((d, k) => {
    if (days.length > 1) lines.push(`  ${dayName(r, k, L)}${r.weeks ? ` (${tr(weekInfo(r.weeks[k]).label)})` : ''}${L('：', ': ')}${d.score}`);
    d.problems.forEach((pr, i) => {
      lines.push(
        `    ${pr.label}. ${tr(pr.name)} [${topicNames(pr, L, tr)}] ${L('難度', 'difficulty')} ${pr.difficulty} · ${pr.subtasks.join('+')} → ${d.perProblem[i]}`,
      );
    });
    for (const e of d.events) lines.push(`      ${formatEvent(e, d.problems, L, tr).text}`);
  });
  return lines;
}

/** The whole run as a plain-text journal in one language. */
export function exportText(state: GameState, lang: Lang = 'zh') {
  const { L, tr } = localizer(lang);
  const p = state.player;
  const bg = BACKGROUND_BY_ID[p.backgroundId];
  const out = [
    `${L('TOI 模擬器 · 紀錄', 'TOI Sim · History')}`,
    `${p.name ?? ''}${bg ? ` · ${tr(bg)}` : ''} · ${L('種子', 'seed')} ${state.seed}`,
  ];
  if (state.ending) out.push(`${L('結局', 'Ending')}${L('：', ': ')}${tr(state.ending)}`);
  for (const t of historyByTerm(state)) {
    out.push('', `== ${tr(t.term.label)} ==`);
    for (const w of t.weeks) {
      const e = w.entry;
      out.push('', `[${tr(e.label)}]`);
      if (e.plan?.length) {
        const f = e.focus ? TOPIC_BY_ID[e.focus] : null;
        out.push(`${L('計畫', 'Plan')}${L('：', ': ')}${planText(e.plan, lang)}${f ? ` · ${L('專注', 'focus')} ${tr(f)}` : ''}`);
      }
      if (w.deltas.length) out.push(`${L('變化', 'Changes')}${L('：', ': ')}${formatDelta(w.deltas, lang)}`);
      for (const m of e.messages ?? []) out.push(`- ${tr(m)}`);
      for (const r of w.contests) out.push(...contestTextLines(r, lang, state));
    }
  }
  // Results in a week with no log entry (should not happen) still get listed.
  const logged = new Set((state.log ?? []).map((e) => e.week));
  const orphans = (state.results ?? []).filter((r) => !logged.has(r.week));
  if (orphans.length) {
    out.push('', `== ${L('其他比賽', 'Other contests')} ==`);
    for (const r of orphans) out.push(...contestTextLines(r, lang, state));
  }
  return out.join('\n') + '\n';
}

/** The recorded history as a JSON string (not the whole save: no rng or live session). */
export function exportJson(state: GameState) {
  const p = state.player;
  return JSON.stringify(
    {
      game: 'toi-sim',
      version: state.version,
      seed: state.seed,
      name: p.name,
      backgroundId: p.backgroundId,
      ending: state.ending ? { id: state.ending.id, zh: state.ending.zh, en: state.ending.en } : null,
      startStats: state.startStats ?? null,
      log: state.log ?? [],
      results: state.results ?? [],
      topics: TOPICS.map((t) => t.id),
    },
    null,
    1,
  );
}
