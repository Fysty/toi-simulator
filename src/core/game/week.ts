// The weekly turn: a new game, then advanceWeek (activities, drift, random
// and scheduled events, burnout, the history log).
import { RANDOM_EVENTS } from '../../data/events.ts';
import { maybeRegionalTip } from '../../data/regionalTips.ts';
import { HOOKS } from '../../data/hooks.ts';
import { SCHEDULE } from '../../data/schedule.ts';
import { TOPIC_IDS, isTopicId } from '../../data/topics.ts';
import { performActivity } from '../activities.ts';
import { TOTAL_WEEKS, weekInfo } from '../calendar.ts';
import { runApcs } from '../contest.ts';
import { statsSnapshot } from '../history.ts';
import { clampPlayer, createPlayer } from '../player.ts';
import { createRng, nextFloat, normal, weightedPick } from '../rng.ts';
import { addFavour, favourAfterExam, initialFavour, parentReaction, rollParents } from '../parents.ts';
import { rollRegion } from '../region.ts';
import { SAVE_VERSION } from '../save.ts';
import { finalPending } from '../selection.ts';
import { handleContest, playNextRound } from './contests.ts';
import { endGame } from './end.ts';
import { isEligible, makeUpThisWeek, slotsFor } from './schedule.ts';
import { announceFinal } from './selection.ts';
import { LEAVE_GRADES, leaveThisWeek } from './leave.ts';
import { sayInto } from './messages.ts';
import type { ActivityId, BackgroundId, RegionId, Ctx, GameState, Look, Message, Player, RandomEvent, ScheduleEvent, WeekInfo, WeekPlan } from '../types.ts';

const RANDOM_EVENT_CHANCE = 0.35;

// School has a cost (user's notes: low grades should hurt), the same for
// every parent type:
// - below GRADES_MOOD_FROM, each school week adds stress (homework piling up,
//   teachers on your case: (60 − grades) / 8, grades 0 → +7.5) and motivation
//   drifts toward a lower level (60 − half the shortfall: grades 0 → 30);
// - a final exam (期末考) below CREDIT_FAIL_SCORE fails a credit: the next
//   MAKE_UP_WEEKS vacation weeks have MAKE_UP_SLOTS (3) slots instead of 6
//   (重補修; a break week away at 國培 / IOI / IOICamp is skipped and the
//   make-up moves on, what is left at the next school week expires:
//   makeUpThisWeek in schedule.ts), and three failed credits end the game as 暑修常客
//   (credit_trouble) when nothing better happened.
export const GRADES_MOOD_FROM = 60;
export const GRADES_STRESS_DIV = 8;
export const CREDIT_FAIL_SCORE = 50;
export const MAKE_UP_WEEKS = 4;
/** The level motivation drifts toward each week. */
export const motivationTarget = (grades: number) => 60 - Math.max(0, GRADES_MOOD_FROM - grades) / 2;

// A new game state (plain JSON, see ../game.ts).
export function newGame(
  { seed, name, backgroundId, look, region }: { seed?: number; name?: string; backgroundId?: BackgroundId; look?: Look; region?: RegionId } = {},
): GameState {
  const s = (seed ?? Math.floor(Math.random() * 2 ** 32)) >>> 0;
  const rng = createRng(s);
  const player = createPlayer({ name, backgroundId, look, rng });
  // Home region: rolled from the seed unless given (the roll is drawn either
  // way, so a given region doesn't shift the rest of the game's randomness).
  const rolled = rollRegion(rng);
  // The parents (hidden, parents.ts), rolled after the region so a seed keeps
  // its student and region; 好感 starts from them.
  player.parents = rollParents(rng);
  player.favour = initialFavour(player);
  return {
    version: SAVE_VERSION,
    seed: s,
    rng,
    week: 0,
    player,
    startStats: statsSnapshot(player), // history: the stats before week 1 (see history.ts)
    log: [], // per week { week, label, messages, plan, focus, stats }
    results: [],
    lastContest: null,
    pendingContest: null, // an interactive contest session waiting for the player
    selection: null, // this year's TOI selection cohort (一階 → 二階 → APIO → 決選), see selection.ts
    roundContest: null, // a staged (dayGap > 0) contest between rounds; see playNextRound()
    ending: null,
    endingSeen: null, // false: the game is over but the player has not pressed 看結局 yet
    region: region ?? rolled, // where the player takes the 區賽 (data/regions.ts)
    leave: null, // this week's 公假 request (game/leave.ts)
  };
}

/**
 * Play one week.
 * state: mutated in place. plan: one activity per slot.
 * interactiveContests: leave contests in state.pendingContest for the player
 *   instead of auto-resolving them.
 * Returns the week's messages.
 */
export function advanceWeek(
  state: GameState,
  { plan, focus: asked, upsolves = state.upsolves }: WeekPlan,
  opts: { interactiveContests?: boolean } = {},
): Message[] {
  if (state.ending) throw new Error('The game is over');
  if (state.pendingContest) throw new Error('Finish the pending contest first');
  const interactive = !!opts.interactiveContests;
  const info = weekInfo(state.week);
  const p = state.player;
  // A retired topic (a plan remembered from before 實作 became a general skill) studies the first topic.
  const focus = asked != null && !isTopicId(asked) ? TOPIC_IDS[0] : asked;
  p.grade = info.grade;
  const messages: Message[] = [];
  const say = sayInto(messages);
  const ctx: Ctx = { rng: state.rng, focus, say, state, interactive };

  const leave = leaveThisWeek(state);
  let actions = plan.slice(0, slotsFor(state));
  if (makeUpThisWeek(state)) {
    p.flags.makeUpWeeks! -= 1;
    p.grades += 1;
    say('重補修：這週假期有一半的時段要回學校上課。', 'Make-up classes for a failed credit: half of this break week is back at school.', 'muted', 'make_up');
  } else if (!info.vacation && (p.flags.makeUpWeeks ?? 0) > 0) {
    // Make-up weeks left when school starts again (camps took the break) expire.
    delete p.flags.makeUpWeeks;
  }
  if (leave?.granted) {
    p.grades -= LEAVE_GRADES;
    say('請了公假，這週多了兩個時段，不過課也落後了一點。', 'You got school leave (公假): two extra slots this week, but you fell a little behind in class.', 'good', 'leave');
  } else if (leave) {
    say('公假沒有批下來，這週照常上課。', 'Your leave request (公假) was turned down: school as usual this week.', 'muted', 'leave');
  }
  state.leave = null;
  const burnout = p.flags.burnout ?? 0;
  if (burnout > 0) {
    actions = actions.map(() => 'rest');
    p.flags.burnout = burnout - 1;
    say('你燃燒殆盡了，這週什麼都做不了，只能休息。', 'You are burned out. All you can do this week is rest.', 'bad', 'tired');
  }
  const completed: ActivityId[] = [];
  ctx.completed = completed;
  for (const [slot, id] of actions.entries()) {
    ctx.upsolve = id === 'upsolve' ? upsolves?.[slot] : undefined;
    if (performActivity(p, id, ctx)) completed.push(id);
  }
  delete state.upsolves;
  const club = actions.filter((id) => id === 'club').length;
  if (club) addFavour(p, club, 0); // 社課: the teachers notice
  ctx.plan = actions; // camp weeks: 平時成績 counts the practice in the plan

  weeklyDrift(p, info);
  maybeRandomEvent(ctx, info, burnout > 0 ? [] : completed);
  if (state.roundContest && (state.roundContest.nextWeek ?? 0) <= state.week) playNextRound(state, info, ctx);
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

/** The week's drift: energy back, stress down, grades slip in school weeks, school worries, motivation. */
export function weeklyDrift(p: Player, info: WeekInfo) {
  p.energy += info.vacation ? 25 : 15;
  p.stress -= info.vacation ? 8 : 3;
  if (!info.vacation) p.grades -= 0.8;
  if (!info.vacation && p.grades < 50) addFavour(p, -1, 0); // falling behind in class
  if (!info.vacation) p.stress += Math.max(0, GRADES_MOOD_FROM - p.grades) / GRADES_STRESS_DIV;
  p.motivation += (motivationTarget(p.grades) - p.motivation) * 0.05;
}

function maybeRandomEvent(ctx: Ctx, info: WeekInfo, completed: ActivityId[]) {
  const { state } = ctx;
  const roll = nextFloat(state.rng);
  if (roll >= RANDOM_EVENT_CHANCE) {
    // Reuse the quiet part of the roll. Advice never displaces another
    // event or moves the RNG on to a different contest or opponent.
    return maybeRegionalTip(ctx, info, completed, (roll - RANDOM_EVENT_CHANCE) / (1 - RANDOM_EVENT_CHANCE));
  }
  const pool = RANDOM_EVENTS.filter((e) => !e.when || e.when(state, info));
  if (!pool.length) return;
  const ev = weightedPick(state.rng, pool.map((e): [RandomEvent, number] => [e, e.weight]));
  ev.apply(state.player, { ...ctx, say: (zh, en, tone) => ctx.say(zh, en, tone, ev.id) });
}

function handleScheduled(state: GameState, ev: ScheduleEvent, info: WeekInfo, ctx: Ctx) {
  const p = state.player;
  if (ev.grades && !ev.grades.includes(p.grade)) return;
  switch (ev.type) {
    case 'exam': {
      const score = Math.round(Math.max(0, Math.min(100, p.grades + normal(state.rng, 0, 6))));
      favourAfterExam(p, score);
      if (score < 60) {
        // How the parents take it depends on who they are (parents.ts, never named).
        const r = parentReaction(p, state.rng, 12);
        p.stress += r.stress;
        ctx.say(`📝 ${ev.zh}：平均 ${score} 分。${r.line.zh}`, `📝 ${ev.en}: average ${score}. ${r.line.en}`, r.bad ? 'bad' : 'info', 'exam');
      } else {
        if (score >= 85) p.motivation += 4;
        ctx.say(`📝 ${ev.zh}：平均 ${score} 分。`, `📝 ${ev.en}: average ${score}.`, score >= 85 ? 'good' : 'info', 'exam');
      }
      if (ev.final && score < CREDIT_FAIL_SCORE) {
        p.flags.creditsFailed = (p.flags.creditsFailed ?? 0) + 1;
        p.flags.makeUpWeeks = MAKE_UP_WEEKS;
        p.motivation -= 3;
        ctx.say(
          '期末成績不及格，有學分被當了：接下來的假期前四週（出去集訓的週不算），每週有一半時間要回學校重補修。',
          'You failed a credit at the final: for the first four weeks of the coming break (not counting weeks away at a camp), half of each week goes to make-up classes.',
          'bad',
          'credit_failed',
        );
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
