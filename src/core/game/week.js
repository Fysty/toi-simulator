// The weekly turn: a new game, then advanceWeek (activities, drift, random
// and scheduled events, burnout, the history log).
import { RANDOM_EVENTS } from '../../data/events.js';
import { HOOKS } from '../../data/hooks.js';
import { SCHEDULE } from '../../data/schedule.js';
import { performActivity } from '../activities.js';
import { TOTAL_WEEKS, weekInfo } from '../calendar.js';
import { runApcs } from '../contest.js';
import { statsSnapshot } from '../history.js';
import { clampPlayer, createPlayer } from '../player.js';
import { chance, createRng, normal, weightedPick } from '../rng.js';
import { SAVE_VERSION } from '../save.js';
import { finalPending } from '../selection.js';
import { handleContest, playNextRound } from './contests.js';
import { endGame } from './end.js';
import { isEligible, slotsFor } from './schedule.js';
import { announceFinal } from './selection.js';
import { sayInto } from './messages.js';

const RANDOM_EVENT_CHANCE = 0.35;

// A new game state (plain JSON, see ../game.js).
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
    selection: null, // this year's TOI selection cohort (一階 → 二階 → APIO → 決選), see selection.js
    roundContest: null, // a staged (dayGap > 0) contest between rounds; see playNextRound()
    ending: null,
    endingSeen: null, // false: the game is over but the player has not pressed 看結局 yet
  };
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
  const say = sayInto(messages);
  const ctx = { rng: state.rng, focus, say, state, interactive };

  let actions = plan.slice(0, slotsFor(state));
  if (p.flags.burnout > 0) {
    actions = actions.map(() => 'rest');
    p.flags.burnout--;
    say('你燃燒殆盡了，這週什麼都做不了，只能休息。', 'You are burned out. All you can do this week is rest.', 'bad', 'tired');
  }
  for (const id of actions) performActivity(p, id, ctx);
  ctx.plan = actions; // camp weeks: 平時成績 counts the practice in the plan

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
    say('壓力爆表⋯⋯你崩潰了。接下來兩週只能休息。', 'Stress maxed out... you crash. The next two weeks are rest only.', 'bad', 'burnout');
  }
  clampPlayer(p);

  // History: what was actually played (after burnout) and the stats at the end
  // of the week (refreshed when an interactive contest of this week finishes).
  state.log.push({ week: state.week, label: info.label, messages, plan: actions, focus: focus ?? null, stats: statsSnapshot(p) });
  state.week++;
  if (state.week >= TOTAL_WEEKS && !state.pendingContest) endGame(state);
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
  ev.apply(state.player, { ...ctx, say: (zh, en, tone) => ctx.say(zh, en, tone, ev.id) });
}

function handleScheduled(state, ev, info, ctx) {
  const p = state.player;
  if (ev.grades && !ev.grades.includes(p.grade)) return;
  switch (ev.type) {
    case 'exam': {
      const score = Math.round(Math.max(0, Math.min(100, p.grades + normal(state.rng, 0, 6))));
      if (score < 60) {
        p.stress += 12;
        ctx.say(`📝 ${ev.zh}：平均 ${score} 分。爸媽很不高興。`, `📝 ${ev.en}: average ${score}. Your parents are not happy.`, 'bad', 'exam');
      } else {
        if (score >= 85) p.motivation += 4;
        ctx.say(`📝 ${ev.zh}：平均 ${score} 分。`, `📝 ${ev.en}: average ${score}.`, score >= 85 ? 'good' : 'info', 'exam');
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
        'apcs',
      );
      if (r.implLevel >= 4 && !p.flags.trainingClass) {
        p.flags.trainingClass = true;
        ctx.say('APCS 成績亮眼，大學演算法培訓班邀請你參加！', 'Your APCS result earns an invite to a university algorithms program!', 'good', 'training_invite');
      }
      break;
    }
    case 'gsat': {
      p.gsat = Math.round(Math.max(0, Math.min(60, (p.grades / 100) * 60 + normal(state.rng, 0, 4))));
      ctx.say(`🎓 學測成績：${p.gsat} / 60 級分。`, `🎓 GSAT result: ${p.gsat} / 60.`, p.gsat >= 50 ? 'good' : 'info', 'gsat');
      break;
    }
    case 'flavor': {
      p.stress += 3;
      p.energy += 10;
      ctx.say('過年了！領了紅包，也被親戚問「以後要讀什麼？」', 'Lunar New Year! Red envelopes, and relatives asking "what will you study?"', 'info', 'lunar_new_year');
      break;
    }
    case 'custom':
      if (isEligible(p, ev, info.year)) ev.run(state, info, ctx);
      break;
    case 'selection':
      // 決選結果公布: normally decided right after APIO; this is the fallback
      // for a 二階 member without an APIO result (80% / 20%).
      // An APIO still being played interactively decides it when it finishes.
      if (finalPending(state, info.year) && state.pendingContest?.contestId !== 'apio') announceFinal(state, info, ctx, state.week);
      break;
    case 'contest':
      handleContest(state, ev, info, ctx);
      break;
  }
}
