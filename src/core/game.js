import { createRng, chance, normal, weightedPick } from './rng.js';
import { createPlayer, clampPlayer, hasQual, addQual } from './player.js';
import { performActivity } from './activities.js';
import { weekInfo, TOTAL_WEEKS } from './calendar.js';
import { runApcs } from './contest.js';
import { startContest, autoFinish, finalizeContest, act, startNextRound, nextDay, roundStanding, roundGap } from './contestSession.js';
import { evaluateEnding } from './ending.js';
import { SCHEDULE } from '../data/schedule.js';
import { CONTESTS } from '../data/contests.js';
import { RANDOM_EVENTS } from '../data/events.js';
import { HOOKS } from '../data/hooks.js';
import { statsSnapshot, contestDetail } from './history.js';

export const SAVE_VERSION = 1;
const RANDOM_EVENT_CHANCE = 0.35;
const MISS_SCHOOL_GRADES = 3; // grades lost to a multi-week camp (spread over the rounds if staged)

// The whole game state is plain JSON (no classes, no functions) so it can be
// saved to localStorage and replayed from a seed.
export function newGame({ seed, name, backgroundId } = {}) {
  const s = (seed ?? Math.floor(Math.random() * 2 ** 32)) >>> 0;
  const rng = createRng(s);
  const player = createPlayer({ name, backgroundId, rng });
  return {
    version: SAVE_VERSION,
    seed: s,
    rng,
    week: 0,
    player,
    startStats: statsSnapshot(player), // history: the stats before week 1 (see history.js)
    log: [], // per week { week, label, messages, plan, focus, stats }
    results: [],
    lastContest: null,
    pendingContest: null, // an interactive contest session waiting for the player
    roundContest: null, // a staged (dayGap > 0) contest between rounds; see playNextRound()
    ending: null,
    endingSeen: null, // false: the game is over but the player has not pressed 看結局 yet
  };
}

export const slotsFor = (state) => (weekInfo(state.week).vacation ? 6 : 4);

export function eventName(ev) {
  return ev.type === 'contest' ? CONTESTS[ev.id] : ev;
}

export function isEligible(player, ev, year) {
  if (ev.grades && !ev.grades.includes(player.grade)) return false;
  if (ev.type !== 'contest') return typeof ev.eligible === 'function' ? !!ev.eligible(player, year) : true;
  const def = CONTESTS[ev.id];
  if (def.entry === 'open') return true;
  if (typeof def.entry === 'function') return def.entry(player, year);
  return hasQual(player, def.entry, year);
}

// Round names for staged contests in the calendar: 一模 / 二模 / …
const MOCK_ZH = '一二三四五六七八九十';
export const roundName = (k) => ({ zh: `${MOCK_ZH[k] ?? k + 1}模`, en: `Round ${k + 1}` });

const roundEntryName = (def, k) => {
  const r = roundName(k);
  return { zh: `${def.zh}・${r.zh}`, en: `${def.en} · ${r.en}` };
};

// Weeks of the year (relative to the scheduled week) of each round of a contest entry.
const roundOffsets = (ev) => {
  if (ev.type !== 'contest') return [0];
  const def = CONTESTS[ev.id];
  const gap = roundGap(def);
  return gap > 0 ? Array.from({ length: def.days }, (_, k) => k * gap) : [0];
};

// A schedule entry that falls on a later round of another entry of the same
// staged contest: that week is already covered by the running contest.
function isLaterRoundSlot(ev) {
  if (ev.type !== 'contest') return false;
  return SCHEDULE.some(
    (e) => e !== ev && e.type === 'contest' && e.id === ev.id && roundOffsets(e).slice(1).some((o) => e.week + o === ev.week),
  );
}

export function upcomingEvents(state, horizon = 10) {
  const out = [];
  const running = state.roundContest ?? state.pendingContest;
  for (let w = state.week; w < Math.min(TOTAL_WEEKS, state.week + horizon); w++) {
    const info = weekInfo(w);
    for (const ev of SCHEDULE) {
      if (ev.type === 'flavor' || isLaterRoundSlot(ev)) continue;
      const offsets = roundOffsets(ev);
      const k = offsets.findIndex((o) => (ev.week + o) % 52 === info.weekOfYear);
      if (k < 0) continue;
      if (ev.grades && !ev.grades.includes(info.grade)) continue;
      // Later rounds: only for the contest you are actually in (eligibility is checked at round 1).
      if (k > 0) {
        if (running?.contestId === ev.id && w > (running.week ?? -1)) {
          out.push({ inWeeks: w - state.week, ev, round: k, name: roundEntryName(CONTESTS[ev.id], k), eligible: true });
        }
        continue;
      }
      const eligible = isEligible({ ...state.player, grade: info.grade }, ev, info.year);
      if (ev.type === 'custom' && !eligible) continue;
      if (offsets.length > 1) {
        // A staged contest: list round 1 and the later rounds inside the horizon.
        const def = CONTESTS[ev.id];
        offsets.forEach((o, j) => {
          if (w + o < Math.min(TOTAL_WEEKS, state.week + horizon)) {
            out.push({ inWeeks: w + o - state.week, ev, round: j, name: roundEntryName(def, j), eligible });
          }
        });
        continue;
      }
      out.push({ inWeeks: w - state.week, ev, name: eventName(ev), eligible });
    }
  }
  return out.sort((a, b) => a.inWeeks - b.inWeeks);
}

/**
 * Play one week.
 * @param {object} state  mutated in place
 * @param {{plan: string[], focus: string}} choice activity ids per slot + focus topic
 * @param {{interactiveContests?: boolean}} opts  interactive: leave contests in
 *   state.pendingContest for the player instead of auto-resolving them
 * @returns messages [{zh, en, tone}]
 */
export function advanceWeek(state, { plan, focus }, opts = {}) {
  if (state.ending) throw new Error('The game is over');
  if (state.pendingContest) throw new Error('Finish the pending contest first');
  const interactive = !!opts.interactiveContests;
  const info = weekInfo(state.week);
  const p = state.player;
  p.grade = info.grade;
  const messages = [];
  const say = (zh, en, tone = 'info') => messages.push({ zh, en, tone });
  const ctx = { rng: state.rng, focus, say, state, interactive };

  let actions = plan.slice(0, slotsFor(state));
  if (p.flags.burnout > 0) {
    actions = actions.map(() => 'rest');
    p.flags.burnout--;
    say('你燃燒殆盡了，這週什麼都做不了，只能休息。', 'You are burned out. All you can do this week is rest.', 'bad');
  }
  for (const id of actions) performActivity(p, id, ctx);

  weeklyDrift(p, info);
  maybeRandomEvent(state, info, ctx);
  if (state.roundContest && state.roundContest.nextWeek <= state.week) playNextRound(state, info, ctx);
  for (const ev of SCHEDULE) if (ev.week === info.weekOfYear) handleScheduled(state, ev, info, ctx);
  for (const hook of HOOKS.endOfWeek) hook(state, info, ctx);

  if (p.stress >= 100) {
    p.flags.burnout = 2;
    p.burnouts++;
    p.stress = 70;
    p.motivation -= 20;
    say('壓力爆表⋯⋯你崩潰了。接下來兩週只能休息。', 'Stress maxed out... you crash. The next two weeks are rest only.', 'bad');
  }
  clampPlayer(p);

  // History: what was actually played (after burnout) and the stats at the end
  // of the week (refreshed when an interactive contest of this week finishes).
  state.log.push({ week: state.week, label: info.label, messages, plan: actions, focus: focus ?? null, stats: statsSnapshot(p) });
  state.week++;
  if (state.week >= TOTAL_WEEKS && !state.pendingContest) endGame(state);
  return messages;
}

// The game is over. A staged contest whose later rounds fall after the last
// week is abandoned (no result).
function endGame(state) {
  const s = state.roundContest;
  if (s) {
    state.roundContest = null;
    const def = CONTESTS[s.contestId];
    state.log.at(-1)?.messages.push({
      zh: `高中生活結束了，${def.zh}剩下的場次你沒有參加。`,
      en: `High school is over: you don't take part in the rest of the ${def.en}.`,
      tone: 'muted',
    });
  }
  state.ending = evaluateEnding(state);
  // The UI keeps the last week on screen until the player asks for the ending.
  state.endingSeen = false;
}

/** The player pressed 看結局: show the ending screen from now on. */
export function seeEnding(state) {
  if (state.ending) state.endingSeen = true;
}

/** Whether the ending screen is due (old saves without the flag: yes). */
export const endingShown = (state) => !!state.ending && state.endingSeen !== false;

function weeklyDrift(p, info) {
  p.energy += info.vacation ? 25 : 15;
  p.stress -= info.vacation ? 8 : 3;
  if (!info.vacation) p.grades -= 0.8;
  p.motivation += (60 - p.motivation) * 0.05;
}

function maybeRandomEvent(state, info, ctx) {
  if (!chance(state.rng, RANDOM_EVENT_CHANCE)) return;
  const pool = RANDOM_EVENTS.filter((e) => !e.when || e.when(state, info));
  if (!pool.length) return;
  const ev = weightedPick(state.rng, pool.map((e) => [e, e.weight]));
  ev.apply(state.player, ctx);
}

function handleScheduled(state, ev, info, ctx) {
  const p = state.player;
  if (ev.grades && !ev.grades.includes(p.grade)) return;
  switch (ev.type) {
    case 'exam': {
      const score = Math.round(Math.max(0, Math.min(100, p.grades + normal(state.rng, 0, 6))));
      if (score < 60) {
        p.stress += 12;
        ctx.say(`📝 ${ev.zh}：平均 ${score} 分。爸媽很不高興。`, `📝 ${ev.en}: average ${score}. Your parents are not happy.`, 'bad');
      } else {
        if (score >= 85) p.motivation += 4;
        ctx.say(`📝 ${ev.zh}：平均 ${score} 分。`, `📝 ${ev.en}: average ${score}.`, score >= 85 ? 'good' : 'info');
      }
      break;
    }
    case 'apcs': {
      const r = runApcs(p, state.rng);
      const best = p.apcs ?? { conceptLevel: 0, implLevel: 0, implScore: 0 };
      p.apcs = {
        conceptLevel: Math.max(best.conceptLevel, r.conceptLevel),
        implLevel: Math.max(best.implLevel, r.implLevel),
        implScore: Math.max(best.implScore, r.implScore),
      };
      ctx.say(
        `🧾 ${ev.zh}：觀念 ${r.conceptLevel} 級、實作 ${r.implLevel} 級（${r.implScore}/400）。`,
        `🧾 ${ev.en}: concept level ${r.conceptLevel}, implementation level ${r.implLevel} (${r.implScore}/400).`,
        r.implLevel >= 4 ? 'good' : 'info',
      );
      if (r.implLevel >= 4 && !p.flags.trainingClass) {
        p.flags.trainingClass = true;
        ctx.say('APCS 成績亮眼，大學演算法培訓班邀請你參加！', 'Your APCS result earns an invite to a university algorithms program!', 'good');
      }
      break;
    }
    case 'gsat': {
      p.gsat = Math.round(Math.max(0, Math.min(60, (p.grades / 100) * 60 + normal(state.rng, 0, 4))));
      ctx.say(`🎓 學測成績：${p.gsat} / 60 級分。`, `🎓 GSAT result: ${p.gsat} / 60.`, p.gsat >= 50 ? 'good' : 'info');
      break;
    }
    case 'flavor': {
      p.stress += 3;
      p.energy += 10;
      ctx.say('過年了！領了紅包，也被親戚問「以後要讀什麼？」', 'Lunar New Year! Red envelopes, and relatives asking "what will you study?"', 'info');
      break;
    }
    case 'custom':
      if (isEligible(p, ev, info.year)) ev.run(state, info, ctx);
      break;
    case 'contest':
      handleContest(state, ev, info, ctx);
      break;
  }
}

function handleContest(state, ev, info, ctx) {
  const p = state.player;
  const def = CONTESTS[ev.id];
  if (isLaterRoundSlot(ev) || alreadyRunning(state, def, ctx)) return;
  if (def.skipIf && hasQual(p, def.skipIf, info.year)) {
    ctx.say(`你已經有${CONTESTS[def.skipIf].zh}資格，免考${def.zh}。`, `Already qualified for ${CONTESTS[def.skipIf].en}: you skip the ${def.en}.`, 'muted');
    return;
  }
  if (!isEligible(p, ev, info.year)) {
    if (def.announceMissed) {
      ctx.say(`${def.zh} 舉行了，但你沒有參賽資格。`, `${def.en} took place, but you didn't qualify.`, 'muted');
    }
    return;
  }
  const staged = roundGap(def) > 0;
  if (staged) campWeek(p, def, 0, ctx);
  if (ctx.interactive && !state.pendingContest) {
    // The player plays it after this week resolves; see finishPendingContest().
    // entered: false until the player presses 進入比賽 (enterPendingContest), so
    // the week's log stays on screen first. pauseDays: stop at each day break.
    const meta = { week: state.week, year: info.year, focus: ctx.focus ?? null, entered: false, pauseDays: true };
    state.pendingContest = startContest(def, p, state.rng, staged ? { ...meta, startWeek: state.week, staged: true } : meta);
    if (staged) {
      ctx.say(`🏁 ${def.zh}第 1 場開始了！`, `🏁 The ${def.en} begins: round 1!`, 'contest');
    } else {
      ctx.say(`🏁 ${def.zh} 開始了！`, `🏁 The ${def.en} begins!`, 'contest');
    }
    return;
  }
  if (!staged) {
    const session = autoFinish(startContest(def, p, state.rng), state.rng);
    applyContestResult(state, def, finalizeContest(session, def), info, ctx);
    return;
  }
  const meta = { week: state.week, startWeek: state.week, year: info.year, focus: ctx.focus ?? null, staged: true };
  afterRound(state, def, autoFinish(startContest(def, p, state.rng, meta), state.rng), info, ctx);
}

// True when this scheduled contest is already running as a staged contest
// (its later round is this week, or it is between rounds).
function alreadyRunning(state, def, ctx) {
  return ctx.roundContestId === def.id || state.roundContest?.contestId === def.id || state.pendingContest?.contestId === def.id;
}

// One week of a staged camp: the missSchool grades cost is spread over the rounds.
function campWeek(p, def, k, ctx) {
  if (!def.missSchool) return;
  p.grades -= MISS_SCHOOL_GRADES / def.days;
  ctx.say(
    `這週在${def.zh}（第 ${k + 1} 場），學校的課落後了。`,
    `A week at the ${def.en} (round ${k + 1}): you fell behind at school.`,
    'muted',
  );
}

// A round of a staged contest just ended (auto-played or by the player): either
// wait for the next round, or finalize on the sum of all rounds.
function afterRound(state, def, s, info, ctx) {
  if (!s.awaitingRound) {
    applyContestResult(state, def, finalizeContest(s, def), info, ctx, s.week, s.startWeek ?? null);
    return null;
  }
  s.nextWeek = s.week + s.dayGap;
  state.roundContest = s;
  const st = roundStanding(s, def);
  ctx.say(
    `📊 ${def.zh}第 ${st.round} 場：${st.roundScore} 分。累計 ${st.total} / ${st.maxSoFar} 分，暫列第 ${st.rank} / ${st.fieldSize} 名左右${st.cutoff !== null ? `（目前晉級線約 ${st.cutoff} 分）` : ''}。`,
    `📊 ${def.en}, round ${st.round}: ${st.roundScore} points. Total so far ${st.total} / ${st.maxSoFar}, roughly rank ${st.rank} / ${st.fieldSize}${st.cutoff !== null ? ` (current cutoff about ${st.cutoff})` : ''}.`,
    'contest',
  );
  const n = s.dayGap;
  ctx.say(
    `第 ${st.round + 1} 場在 ${n} 週後。`,
    `Round ${st.round + 1} is in ${n} week${n === 1 ? '' : 's'}.`,
    'muted',
  );
  return st;
}

// The next round of a staged contest is this week.
function playNextRound(state, info, ctx) {
  const s = state.roundContest;
  const def = CONTESTS[s.contestId];
  const p = state.player;
  state.roundContest = null;
  ctx.roundContestId = def.id;
  startNextRound(s, p, state.rng, { week: state.week });
  campWeek(p, def, s.day, ctx);
  if (ctx.interactive) {
    s.entered = false;
    state.pendingContest = s;
    ctx.say(`🏁 ${def.zh}第 ${s.day + 1} 場開始了！`, `🏁 The ${def.en}: round ${s.day + 1} begins!`, 'contest');
    return;
  }
  afterRound(state, def, autoFinish(s, state.rng), info, ctx);
}

/**
 * Whether the player has gone into the pending contest (pressed 進入比賽).
 * Old saves without the flag: entered once anything has happened in it.
 */
export function isContestEntered(s) {
  if (!s) return false;
  if (typeof s.entered === 'boolean') return s.entered;
  return s.days?.length > 0 || !!s.finished || !!s.awaitingRound || !!s.run?.events?.length || (s.run?.t ?? 0) > 0;
}

/** The player pressed 進入比賽: show the contest screen from now on. */
export function enterPendingContest(state) {
  if (!state.pendingContest) throw new Error('No contest in progress');
  state.pendingContest.entered = true;
}

/** One action in the pending interactive contest (see contestSession.act). Acting enters it. */
export function contestAction(state, action) {
  if (!state.pendingContest) throw new Error('No contest in progress');
  state.pendingContest.entered = true;
  return act(state.pendingContest, action, state.rng);
}

/** 下一天: start the next day of a multi-day contest paused at a day break. */
export function nextContestDay(state) {
  if (!state.pendingContest) throw new Error('No contest in progress');
  return nextDay(state.pendingContest, state.rng);
}

/** Let the greedy policy play the rest of the pending contest (through day breaks). */
export function autoPlayPendingContest(state) {
  if (!state.pendingContest) throw new Error('No contest in progress');
  state.pendingContest.entered = true;
  autoFinish(state.pendingContest, state.rng);
}

/**
 * Apply a finished interactive contest: awards, qualifications, hooks.
 * Messages are appended to the log entry of the week the contest happened.
 * Between rounds of a staged contest (dayGap > 0) this only stores the session
 * in state.roundContest for its next week.
 * @returns the contest result (runContest shape), or for a finished round of a
 *   staged contest { interim: true, contestId, week, round, rounds, roundScore,
 *   total, maxSoFar, rank, fieldSize, cutoff }
 */
export function finishPendingContest(state) {
  const s = state.pendingContest;
  if (!s) throw new Error('No contest in progress');
  if (!s.finished && !s.awaitingRound) throw new Error('Contest is not finished');
  const def = CONTESTS[s.contestId];
  const info = weekInfo(s.week);
  const entry = state.log.find((w) => w.week === s.week);
  const messages = entry ? entry.messages : [];
  const say = (zh, en, tone = 'info') => messages.push({ zh, en, tone });
  const ctx = { rng: state.rng, focus: s.focus, say, state };
  state.pendingContest = null;
  if (s.awaitingRound) {
    // Between rounds of a staged contest: an interim standing, no result yet.
    const st = afterRound(state, def, s, info, ctx);
    if (state.week >= TOTAL_WEEKS && !state.ending) endGame(state);
    return { interim: true, contestId: def.id, week: s.week, ...st };
  }
  const r = finalizeContest(s, def);
  applyContestResult(state, def, r, info, ctx, s.week, s.startWeek ?? null);
  clampPlayer(state.player);
  if (entry?.stats) entry.stats = statsSnapshot(state.player);
  if (state.week >= TOTAL_WEEKS && !state.ending) endGame(state);
  return r;
}

function applyContestResult(state, def, r, info, ctx, week = state.week, startWeek = null) {
  const p = state.player;
  r.week = week;
  r.year = info.year;
  state.lastContest = r;
  state.results.push({
    week: week,
    year: info.year,
    contestId: def.id,
    score: r.score,
    maxScore: r.maxScore,
    rank: r.rank,
    fieldSize: r.fieldSize,
    award: r.award && { tier: r.award.tier, zh: r.award.zh, en: r.award.en },
    qualified: r.qualified,
    gap: r.gap ?? null,
    review: r.review ? { topic: r.review.topic, zh: r.review.zh, en: r.review.en } : null,
    ...contestDetail(r, def, startWeek), // history: problems, scores, verdicts per day/round
  });
  if (r.dayEvent) ctx.say(`📢 ${r.dayEvent.zh}`, `📢 ${r.dayEvent.en}`, 'muted');
  p.stress += 8;
  p.energy -= 10;
  if (def.missSchool && roundGap(def) === 0) {
    p.grades -= MISS_SCHOOL_GRADES;
    ctx.say('在選訓營待了兩週，學校的課落後了。', 'Two weeks at camp: you fell behind at school.', 'muted');
  }
  ctx.say(
    `🏁 ${def.zh}：${r.score} / ${r.maxScore} 分，第 ${r.rank} / ${r.fieldSize} 名。`,
    `🏁 ${def.en}: ${r.score} / ${r.maxScore}, rank ${r.rank} / ${r.fieldSize}.`,
    'contest',
  );
  if (r.award) {
    p.awards.push({ contestId: def.id, year: info.year, tier: r.award.tier, zh: r.award.zh, en: r.award.en });
    p.motivation += 10;
    ctx.say(`🏅 獲得 ${r.award.zh}！`, `🏅 You won: ${r.award.en}!`, 'good');
  }
  if (r.qualified) {
    addQual(p, r.qualified, info.year);
    p.motivation += 10;
    const next = CONTESTS[r.qualified];
    ctx.say(`🎉 晉級！取得「${next.zh}」資格。`, `🎉 Advanced! You qualified for ${next.en}.`, 'good');
  }
  if (!r.award && !r.qualified && def.qualifies) {
    p.motivation -= 6;
    ctx.say(
      `差了一點⋯⋯晉級線是 ${r.cutoff} 分，差 ${r.gap} 分晉級。`,
      `Not this time... the cutoff was ${r.cutoff}: ${r.gap} point${r.gap === 1 ? '' : 's'} short.`,
      'bad',
    );
  }
  if (r.review) ctx.say(`🔍 檢討：${r.review.zh}`, `🔍 Review: ${r.review.en}`, 'muted');
  for (const hook of HOOKS.afterContest) hook(state, r, def, info, ctx);
}
