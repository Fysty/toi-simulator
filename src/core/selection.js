// TOI 國手遴選: the selection camp cohort and the weighted scores of the
// official rules (國際資訊奧林匹亞競賽國家代表隊遴選作業要點, revised
// 2026-11-13; https://tpmso.k12ea.gov.tw/toi/index.php/ioi/):
//
//   七(1) 複選 = 第一階段兩次模擬競試 80% + 平時成績 20%  → top 12 to 二階
//   八(1) 第二階段 = 二階兩次模擬競試 75% + 平時 15% + APIO 10%
//         (no APIO result: the 10% goes 5% / 5% back → 80% / 20%)
//   八(2) 決選 = 複選 40% + 第二階段 60%  → top 4 = 國手
//   Ties: more 100-point problems first, then the steadier mocks (smaller
//   variance between the mock scores).
//
// Every component is on a 0–100 scale before weighting: mock points / max
// mock points × 100, APIO score / APIO max × 100, 平時 0–100.
//
// The cohort: the 一階 camp's NPCs are created once (state.selection, plain
// JSON) and the same people go on: 二階's field is exactly the NPCs that the
// 複選 put in the top 12, and those also sit APIO. All randomness is drawn
// through the game rng when the cohort is created (平時 noise) or when a
// contest is played (APIO); computing a standing from a finished session is
// pure, so the result screen can preview it without touching the rng.
import { normal } from './rng.js';
import { clamp } from './player.js';
import { makeNpc } from './contest.js';
import { simulateRun } from './contestSession.js';

export const WEIGHTS = {
  prelim: { mocks: 0.8, daily: 0.2 }, // 複選
  stage2: { mocks: 0.75, daily: 0.15, apio: 0.1 }, // 第二階段
  stage2NoApio: { mocks: 0.8, daily: 0.2 }, // 第二階段 without an APIO result
  final: { prelim: 0.4, stage2: 0.6 }, // 決選
};
export const TEAM_SIZE = 4; // 決選錄取前四名

// 平時成績 (homework, practice, other performance). Player: a base plus
// skill relative to the camp (measured the same way for everyone: the
// stage's mock percentage minus the camp average), practice in the camp
// weeks, motivation, condition (stress / energy) and a little luck. NPCs: the
// same base and skill term, with more noise standing in for everything else.
export const DAILY = {
  base: 70,
  skill: 0.6, // per mock-percentage point above the camp's average
  skillCap: 15,
  practice: 16, // (share of practice slots in the camp weeks − 0.5) × this
  motivation: 0.15, // per point above 60
  stress: 0.25, // per point of stress above 60
  energy: 0.2, // per point of energy below 30
  luck: 4, // sd, player
  npcLuck: 8, // sd, NPCs
};
// Activities that count as camp homework / practice.
export const PRACTICE = new Set(['judge', 'book', 'virtual', 'upsolve', 'stresstest', 'training', 'club']);

const r1 = (x) => Math.round(x * 10) / 10 + 0; // + 0: no -0 (JSON would turn it into 0)
const r2 = (x) => Math.round(x * 100) / 100 + 0;
export const toPct = (pts, max) => (max > 0 ? (100 * pts) / max : 0);

export function variance(xs) {
  if (!xs.length) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length;
}

export const prelimScore = (mockPct, daily) => r2(WEIGHTS.prelim.mocks * mockPct + WEIGHTS.prelim.daily * daily);

/** 第二階段; apioPct null = no APIO result (80 / 20). */
export function stage2Score(mockPct, daily, apioPct = null) {
  if (apioPct === null || apioPct === undefined) {
    return r2(WEIGHTS.stage2NoApio.mocks * mockPct + WEIGHTS.stage2NoApio.daily * daily);
  }
  const w = WEIGHTS.stage2;
  return r2(w.mocks * mockPct + w.daily * daily + w.apio * apioPct);
}

export const finalScore = (prelim, stage2) => r2(WEIGHTS.final.prelim * prelim + WEIGHTS.final.stage2 * stage2);

/**
 * Rank rows { id, score, perfect, mocks: [points…] } best first: score, then
 * more 100-point problems, then smaller variance of the mocks. Exact ties
 * left after that keep NPCs ahead of the player, then go by id.
 * @returns new array of the rows, each with `rank` (1-based, no shared ranks)
 */
export function rankSelection(rows) {
  const v = new Map(rows.map((r) => [r, variance(r.mocks ?? [])]));
  return rows
    .slice()
    .sort((a, b) =>
      b.score - a.score ||
      (b.perfect ?? 0) - (a.perfect ?? 0) ||
      v.get(a) - v.get(b) ||
      (a.id === 'you') - (b.id === 'you') ||
      String(a.id).localeCompare(String(b.id), 'en', { numeric: true }),
    )
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

/** Weighted points short of the cutoff (0.1 steps, at least 0.1), 0 if in, null without a cutoff. */
export function weightedGap(score, cutoff, inside) {
  if (cutoff === null || cutoff === undefined) return null;
  if (inside) return 0;
  return Math.max(0.1, r1(cutoff - score));
}

// ---------- 平時成績 ----------

/** Share of practice slots in the recorded camp weeks (0.5 when none were recorded). */
export function practiceShare(weeks) {
  const xs = (weeks ?? []).filter((x) => typeof x === 'number');
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0.5;
}

export const planPractice = (plan) => (plan?.length ? plan.filter((id) => PRACTICE.has(id)).length / plan.length : 0);

const skillPart = (mockPct, campPct) => clamp(DAILY.skill * (mockPct - campPct), -DAILY.skillCap, DAILY.skillCap);

/**
 * The player's 平時成績 and its parts (each rounded to 0.1; they sum to the
 * score before clamping to 0–100). mockPct / campPct: the player's and the
 * camp's average mock percentage this stage; share: practice share of the
 * camp weeks' plans; luck: a standard normal drawn with the cohort.
 */
export function playerDaily(p, mockPct, campPct, share, luck = 0) {
  const parts = {
    base: DAILY.base,
    skill: r1(skillPart(mockPct, campPct)),
    practice: r1(DAILY.practice * (share - 0.5)),
    motivation: r1(DAILY.motivation * ((p.motivation ?? 60) - 60)),
    condition: r1(-DAILY.stress * Math.max(0, (p.stress ?? 0) - 60) - DAILY.energy * Math.max(0, 30 - (p.energy ?? 100))),
    luck: r1(DAILY.luck * luck),
  };
  const score = r1(clamp(Object.values(parts).reduce((a, b) => a + b, 0), 0, 100));
  return { score, parts };
}

export const npcDaily = (mockPct, campPct, luck = 0) => r1(clamp(DAILY.base + skillPart(mockPct, campPct) + DAILY.npcLuck * luck, 0, 100));

// Fill in mockPct and 平時 of every row (stage 0 = 一階, 1 = 二階).
function withDaily(sel, rows, max, p, share, stage) {
  const out = rows.map((r) => ({ ...r, mockPct: r2(toPct(sum(r.mocks), max)) }));
  const campPct = out.reduce((a, r) => a + r.mockPct, 0) / out.length;
  let mine = null;
  for (const r of out) {
    if (r.id === 'you') {
      mine = playerDaily(p, r.mockPct, campPct, share, sel.player.luck?.[stage] ?? 0);
      r.daily = mine.score;
    } else r.daily = npcDaily(r.mockPct, campPct, sel.npcs[r.id].luck?.[stage] ?? 0);
  }
  return { rows: out, mine };
}

// ---------- the cohort ----------

const compactEntity = (e) => ({
  skills: Object.fromEntries(Object.entries(e.skills).map(([k, v]) => [k, r2(v)])),
  speed: r2(e.speed),
  debug: r2(e.debug),
  stress: r2(e.stress),
  form: 0,
});

/** An NPC entity after `growth` points of training (all skills, speed, debug). */
export function grown(e, growth = 0) {
  const g = Number(growth) || 0;
  return {
    ...e,
    skills: Object.fromEntries(Object.entries(e.skills).map(([k, v]) => [k, v + g])),
    speed: clamp(e.speed + g * 0.5, 0, 100),
    debug: clamp(e.debug + g * 0.5, 0, 100),
    form: 0,
  };
}

/**
 * The 一階 camp of `year`: def.field.size NPCs, plus the 平時 luck of every
 * camper for both stages. Replaces any older cohort. Uses rng.
 */
export function createCohort(state, def, year) {
  const rng = state.rng;
  const npcs = Array.from({ length: def.field.size }, (_, id) => ({
    id,
    e: compactEntity(makeNpc(rng, def.field)),
    luck: [r2(normal(rng, 0, 1)), r2(normal(rng, 0, 1))],
  }));
  state.selection = {
    v: 1,
    year,
    phase: 'toi1', // toi1 → toi2 → final → done (or out: the player was cut)
    npcs,
    player: { luck: [r2(normal(rng, 0, 1)), r2(normal(rng, 0, 1))], practice: { toi1: [], toi2: [] } },
    advanced: null, // ids in the top 12 of the 複選 ('you' for the player)
  };
  return state.selection;
}

/** The selection record of `year`, if any (old saves: none). */
export const cohortOf = (state, year) => (state.selection?.year === year ? state.selection : null);

/** Remember how much of a camp week's plan was practice (round k of stage defId). */
export function recordPractice(state, defId, k, plan, year) {
  const sel = cohortOf(state, year);
  if (!sel || !sel.player.practice?.[defId]) return;
  sel.player.practice[defId][k] = r2(planPractice(plan));
}

/** NPC entities and session meta for a camp stage, or null to use an independent field. */
export function cohortField(state, def, year) {
  const sel = cohortOf(state, year);
  if (!sel) return null;
  if (def.id === 'toi1' && sel.phase === 'toi1') {
    return { npcs: sel.npcs.map((n) => n.e), cohort: { year, stage: 'toi1', ids: sel.npcs.map((n) => n.id) } };
  }
  if (def.id === 'toi2' && sel.phase === 'toi2' && sel.advanced?.includes('you')) {
    const ids = sel.advanced.filter((id) => id !== 'you');
    const g = def.cohortGrowth ?? 0;
    return { npcs: ids.map((id) => grown(sel.npcs[id].e, g)), cohort: { year, stage: 'toi2', ids, growth: g } };
  }
  return null;
}

// Per-round scores and 100-point counts of the player and the session's NPCs.
function sessionRows(s) {
  const you = {
    id: 'you',
    mocks: s.days.map((d) => d.run.score),
    perfect: s.days.reduce((a, d) => a + d.run.perProblem.filter((x) => x >= 100).length, 0),
  };
  const npcs = s.cohort.ids.map((id, k) => ({
    id,
    mocks: (s.npcByDay ?? []).map((day) => day[k]),
    perfect: (s.npcPerfect ?? []).reduce((a, day) => a + (day[k] ?? 0), 0),
  }));
  return [you, ...npcs];
}

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

/**
 * The 複選 after 一階 (pure). s: the finished toi1 session. p: the player now.
 * @returns { rows (ranked), me, summary } or null when s is not a cohort session
 */
export function computePrelim(state, s, p, def) {
  const sel = cohortOf(state, s.cohort?.year);
  if (!sel || s.cohort?.stage !== 'toi1' || !s.finished) return null;
  const max = s.maxScore;
  const share = practiceShare(sel.player.practice?.toi1);
  const { rows, mine } = withDaily(sel, sessionRows(s), max, p, share, 0);
  for (const r of rows) r.score = prelimScore(r.mockPct, r.daily);
  const ranked = rankSelection(rows);
  const me = ranked.find((r) => r.id === 'you');
  const topK = Math.min(def.qualifies?.topK ?? 12, ranked.length);
  const cutoff = ranked[topK - 1].score;
  const inside = me.rank <= topK && sum(me.mocks) > 0;
  const summary = {
    stage: 'prelim',
    mocks: me.mocks,
    mockMax: max,
    mockPct: r1(me.mockPct),
    daily: me.daily,
    dailyParts: mine.parts,
    practice: r2(share),
    score: r1(me.score),
    rank: me.rank,
    size: ranked.length,
    topK,
    cutoff: r1(cutoff),
    gap: weightedGap(me.score, cutoff, inside),
    perfect: me.perfect,
  };
  return { rows: ranked, me, inside, summary };
}

/** Store the 複選 in the cohort (after the toi1 result is applied). */
export function commitPrelim(state, res) {
  const sel = cohortOf(state, state.selection?.year);
  if (!sel) return;
  for (const r of res.rows) {
    const rec = r.id === 'you' ? sel.player : sel.npcs[r.id];
    Object.assign(rec, { s1: r.mocks, p1: r.perfect, mock1: r.mockPct, daily1: r.daily, prelim: r.score, rank1: r.rank });
  }
  sel.player.dailyParts1 = res.summary.dailyParts;
  sel.max1 = res.summary.mockMax;
  const top = res.rows.slice(0, res.summary.topK).filter((r) => r.id !== 'you' || res.inside);
  sel.advanced = top.map((r) => r.id);
  sel.phase = res.inside ? 'toi2' : 'out';
}

// One 二階 member's numbers (player or NPC) from the cohort record.
function stage2Row(sel, id, apioOn) {
  const rec = id === 'you' ? sel.player : sel.npcs[id];
  const apioPct = apioOn && typeof rec.apio === 'number' ? r2(toPct(rec.apio, sel.apioMax)) : null;
  const stage2 = stage2Score(rec.mock2, rec.daily2, apioOn ? apioPct ?? 0 : null);
  return {
    id,
    prelim: rec.prelim,
    mocks: [...(rec.s1 ?? []), ...(rec.s2 ?? [])],
    perfect: (rec.p1 ?? 0) + (rec.p2 ?? 0),
    mockPct: rec.mock2,
    daily: rec.daily2,
    apioPct,
    stage2,
    score: finalScore(rec.prelim, stage2),
  };
}

function finalTable(sel, apioOn) {
  const ids = ['you', ...sel.advanced.filter((id) => id !== 'you')];
  const ranked = rankSelection(ids.map((id) => stage2Row(sel, id, apioOn)));
  const me = ranked.find((r) => r.id === 'you');
  const topK = Math.min(TEAM_SIZE, ranked.length);
  const cutoff = ranked[topK - 1].score;
  const inside = me.rank <= topK;
  return { ranked, me, topK, cutoff, inside };
}

/**
 * 二階 just ended (pure): the 第二階段 parts so far and an estimated 決選
 * standing without APIO. s: the finished toi2 session.
 */
export function computeStage2(state, s, p) {
  const sel = cohortOf(state, s.cohort?.year);
  if (!sel || s.cohort?.stage !== 'toi2' || !s.finished) return null;
  const max = s.maxScore;
  const share = practiceShare(sel.player.practice?.toi2);
  const { rows, mine } = withDaily(sel, sessionRows(s), max, p, share, 1);
  // Estimate on a copy of the cohort with these numbers.
  const copy = JSON.parse(JSON.stringify(sel));
  for (const r of rows) {
    const rec = r.id === 'you' ? copy.player : copy.npcs[r.id];
    Object.assign(rec, { s2: r.mocks, p2: r.perfect, mock2: r.mockPct, daily2: r.daily });
  }
  const est = finalTable(copy, false);
  const me = rows.find((r) => r.id === 'you');
  const summary = {
    stage: 'stage2',
    pending: true,
    mocks: me.mocks,
    mockMax: max,
    mockPct: r1(me.mockPct),
    daily: me.daily,
    dailyParts: mine.parts,
    practice: r2(share),
    prelim: r1(sel.player.prelim ?? 0),
    estimate: {
      stage2: r1(est.me.stage2),
      score: r1(est.me.score),
      rank: est.me.rank,
      size: est.ranked.length,
      topK: est.topK,
      cutoff: r1(est.cutoff),
    },
  };
  return { rows, summary };
}

export function commitStage2(state, res) {
  const sel = state.selection;
  for (const r of res.rows) {
    const rec = r.id === 'you' ? sel.player : sel.npcs[r.id];
    Object.assign(rec, { s2: r.mocks, p2: r.perfect, mock2: r.mockPct, daily2: r.daily });
  }
  sel.player.dailyParts2 = res.summary.dailyParts;
  sel.max2 = res.summary.mockMax;
  sel.phase = 'final';
}

/** Whether the 決選 of `year` is still to be decided. */
export const finalPending = (state, year) => cohortOf(state, year)?.phase === 'final';

/**
 * The 二階 cohort sits APIO too: simulate each NPC on the APIO problems (uses
 * rng) and store everyone's APIO score. s: the finished APIO session, score:
 * the player's APIO score.
 */
export function cohortApio(state, s, score, rng, growth = 0) {
  const sel = state.selection;
  const problems = s.problemsByDay[0];
  const duration = s.durations?.[0] ?? s.run?.duration;
  for (const id of sel.advanced) {
    if (id === 'you') continue;
    const e = grown(sel.npcs[id].e, growth);
    e.form = normal(rng, 0, 4);
    sel.npcs[id].apio = simulateRun(e, problems, duration, rng).score;
  }
  sel.player.apio = score;
  sel.apioMax = s.maxScore;
}

/** Decide the 決選 (pure apart from storing it in the cohort). */
export function decideFinal(state) {
  const sel = state.selection;
  const apioOn = typeof sel.player.apio === 'number';
  const t = finalTable(sel, apioOn);
  sel.phase = 'done';
  sel.team = t.ranked.slice(0, t.topK).map((r) => r.id);
  const rows = t.ranked.map((r) => ({
    rank: r.rank,
    ...(r.id === 'you' ? { you: true } : {}),
    prelim: r1(r.prelim),
    mockPct: r1(r.mockPct),
    daily: r.daily,
    apioPct: r.apioPct === null ? null : r1(r.apioPct),
    stage2: r1(r.stage2),
    final: r1(r.score),
  }));
  return {
    stage: 'final',
    apio: apioOn,
    rows,
    rank: t.me.rank,
    size: t.ranked.length,
    topK: t.topK,
    score: r1(t.me.score),
    cutoff: r1(t.cutoff),
    gap: weightedGap(t.me.score, t.cutoff, t.inside),
    inside: t.inside,
  };
}
