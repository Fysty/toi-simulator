import { createRng, chance, normal, weightedPick } from './rng.js';
import { createPlayer, clampPlayer, hasQual, addQual } from './player.js';
import { performActivity } from './activities.js';
import { weekInfo, TOTAL_WEEKS } from './calendar.js';
import { runApcs } from './contest.js';
import { startContest, autoFinish, finalizeContest, act } from './contestSession.js';
import { evaluateEnding } from './ending.js';
import { SCHEDULE } from '../data/schedule.js';
import { CONTESTS } from '../data/contests.js';
import { RANDOM_EVENTS } from '../data/events.js';
import { HOOKS } from '../data/hooks.js';

export const SAVE_VERSION = 1;
const RANDOM_EVENT_CHANCE = 0.35;

// The whole game state is plain JSON (no classes, no functions) so it can be
// saved to localStorage and replayed from a seed.
export function newGame({ seed, name, backgroundId } = {}) {
  const s = (seed ?? Math.floor(Math.random() * 2 ** 32)) >>> 0;
  const rng = createRng(s);
  return {
    version: SAVE_VERSION,
    seed: s,
    rng,
    week: 0,
    player: createPlayer({ name, backgroundId, rng }),
    log: [],
    results: [],
    lastContest: null,
    pendingContest: null, // an interactive contest session waiting for the player
    ending: null,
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

export function upcomingEvents(state, horizon = 10) {
  const out = [];
  for (let w = state.week; w < Math.min(TOTAL_WEEKS, state.week + horizon); w++) {
    const info = weekInfo(w);
    for (const ev of SCHEDULE) {
      if (ev.week !== info.weekOfYear || ev.type === 'flavor') continue;
      if (ev.grades && !ev.grades.includes(info.grade)) continue;
      const eligible = isEligible({ ...state.player, grade: info.grade }, ev, info.year);
      if (ev.type === 'custom' && !eligible) continue;
      out.push({ inWeeks: w - state.week, ev, name: eventName(ev), eligible });
    }
  }
  return out;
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

  state.log.push({ week: state.week, label: info.label, messages });
  state.week++;
  if (state.week >= TOTAL_WEEKS && !state.pendingContest) state.ending = evaluateEnding(state);
  return messages;
}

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
  if (ctx.interactive && !state.pendingContest) {
    // The player plays it after this week resolves; see finishPendingContest().
    state.pendingContest = startContest(def, p, state.rng, { week: state.week, year: info.year, focus: ctx.focus ?? null });
    ctx.say(`🏁 ${def.zh} 開始了！`, `🏁 The ${def.en} begins!`, 'contest');
    return;
  }
  const session = autoFinish(startContest(def, p, state.rng), state.rng);
  applyContestResult(state, def, finalizeContest(session, def), info, ctx);
}

/** One action in the pending interactive contest (see contestSession.act). */
export function contestAction(state, action) {
  if (!state.pendingContest) throw new Error('No contest in progress');
  return act(state.pendingContest, action, state.rng);
}

/** Let the greedy policy play the rest of the pending contest. */
export function autoPlayPendingContest(state) {
  if (!state.pendingContest) throw new Error('No contest in progress');
  autoFinish(state.pendingContest, state.rng);
}

/**
 * Apply a finished interactive contest: awards, qualifications, hooks.
 * Messages are appended to the log entry of the week the contest happened.
 * @returns the contest result (runContest shape)
 */
export function finishPendingContest(state) {
  const s = state.pendingContest;
  if (!s) throw new Error('No contest in progress');
  if (!s.finished) throw new Error('Contest is not finished');
  const def = CONTESTS[s.contestId];
  const info = weekInfo(s.week);
  const entry = state.log.find((w) => w.week === s.week);
  const messages = entry ? entry.messages : [];
  const say = (zh, en, tone = 'info') => messages.push({ zh, en, tone });
  const ctx = { rng: state.rng, focus: s.focus, say, state };
  state.pendingContest = null;
  const r = finalizeContest(s, def);
  applyContestResult(state, def, r, info, ctx, s.week);
  clampPlayer(state.player);
  if (state.week >= TOTAL_WEEKS && !state.ending) state.ending = evaluateEnding(state);
  return r;
}

function applyContestResult(state, def, r, info, ctx, week = state.week) {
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
  });
  if (r.dayEvent) ctx.say(`📢 ${r.dayEvent.zh}`, `📢 ${r.dayEvent.en}`, 'muted');
  p.stress += 8;
  p.energy -= 10;
  if (def.missSchool) {
    p.grades -= 3;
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
