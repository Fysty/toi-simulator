import { ACTIVITIES, isAvailable } from './activities.ts';
import { weakestTopic } from './learning.ts';
import { leaveChance, requestLeave, slotsFor } from './game.ts';
import { weekInfo } from './calendar.ts';
import type { ActivityId, GameState, Player, Text, WeekPlan } from './types.ts';

// Heuristic players, used by the balance simulator and tests.
//
// Each persona is a function (ctx) → activity id for one slot, where ctx holds
// the slot index, the slot count, a running estimate of energy/stress/grades
// for the week, counts of what was already planned, and the player.
// Activities are looked up defensively so content can add or rename them.

/** What a persona knows when it fills slot i of n. */
interface SlotCtx {
  p: Player;
  i: number;
  n: number;
  week: number;
  vacation: boolean;
  energy: number;
  stress: number;
  grades: number;
  count: Record<ActivityId, number>;
}
interface Persona extends Text {
  /** Ignores school obligations such as the 科學班 project. */
  skipsDuties?: boolean;
  /** Asks for 公假 when the chance (leaveChance) is at least this: in practice just before contests. */
  leaveAt?: number;
  slot(c: SlotCtx): ActivityId;
}

// The balanced persona reads the book while its focus topic is below this.
const BOOK_BELOW = 15;
// The grinder takes a break above this stress, and otherwise spreads its
// slots over these activities by weight (mixPick).
const GRINDER_STRESS = 50;
const GRINDER_MIX: Partial<Record<ActivityId, number>> = { training: 1, judge: 2, club: 1, virtual: 1, stresstest: 1 };

const has = (p: Player, id: ActivityId) => !!ACTIVITIES[id] && isAvailable(p, id);
// First available activity among the candidates.
const first = (p: Player, ...ids: ActivityId[]) => ids.find((id) => has(p, id)) ?? 'rest';

// The available activity of the mix furthest behind its share of the slots so far.
function mixPick(c: SlotCtx, mix: Partial<Record<ActivityId, number>>): ActivityId {
  const ids = (Object.keys(mix) as ActivityId[]).filter((id) => has(c.p, id));
  const total = ids.reduce((a, id) => a + mix[id]!, 0);
  let best: ActivityId = 'judge';
  let behind = -Infinity;
  for (const id of ids) {
    const d = (mix[id]! / total) * (c.i + 1) - (c.count[id] ?? 0);
    if (d > behind) [behind, best] = [d, id];
  }
  return first(c.p, best, 'judge');
}

const PERSONA_DEFS: Record<string, Persona> = {
  // All in on CP: 培訓班 when it can, 刷題 for the topics, 線上比賽 and 練對拍
  // for speed, debug and impl, the CS club (practice that also lowers
  // stress); school only to keep grades just above 60, and games just when stress
  // starts to slow the practice down (learning.ts stressFactor).
  grinder: {
    zh: '刷題狂',
    en: 'Grinder',
    leaveAt: 0.5,
    slot(c) {
      const { p } = c;
      if (c.energy < 30) return 'rest';
      if (c.stress > GRINDER_STRESS) return first(p, 'games', 'rest');
      if (!c.vacation && c.grades < 62 && !c.count.study) return first(p, 'study');
      return mixPick(c, GRINDER_MIX);
    },
  },
  // Serious about CP, but keeps grades ≥ ~70, studies every school week and
  // keeps one slot for fun; rests before getting tired.
  balanced: {
    zh: '均衡型',
    en: 'Balanced',
    leaveAt: 0.6,
    slot(c) {
      const { p, i, n } = c;
      if (c.energy < 40) return 'rest';
      if (c.stress > 40) return first(p, 'sports', 'games', 'rest');
      if (!c.vacation && c.count.study < (c.grades < 72 ? 2 : 1)) return first(p, 'study');
      // Every other school week the fun slot is the CS club instead.
      if (i === n - 1) return first(p, !c.vacation && c.week % 2 === 0 ? 'club' : c.week % 4 === 1 ? 'games' : 'sports', 'rest');
      if (c.vacation && i === n - 2) return first(p, c.week % 2 ? 'games' : 'sports', 'rest');
      if (!c.count.training && has(p, 'training')) return 'training';
      if (i % 3 === 2) return first(p, (['virtual', 'stresstest', 'virtual', 'upsolve'] as const)[c.week % 4], 'upsolve', 'judge');
      // A brand-new focus topic: one slot with the book first.
      if (!c.count.book && p.skills[weakestTopic(p)] < BOOK_BELOW) return first(p, 'book', 'judge');
      return first(p, 'judge');
    },
  },
  // In it for fun: CS club, some judge practice, lots of games and basketball.
  casual: {
    zh: '佛系社員',
    en: 'Casual',
    slot(c) {
      const { p, i } = c;
      if (c.energy < 30) return 'rest';
      if (c.grades < 58 && c.count.study < 1) return first(p, 'study');
      const cycle: ActivityId[] = ['club', 'games', c.week % 2 ? 'judge' : 'book', 'sports', 'games', 'rest'];
      return first(p, cycle[i % cycle.length], 'games', 'rest');
    },
  },
  // School first: cram school and study, a single CP slot a week.
  gradesFirst: {
    zh: '成績至上',
    en: 'Grades first',
    slot(c) {
      const { p, i } = c;
      if (c.energy < 30) return 'rest';
      if (c.stress > 55) return first(p, 'sports', 'games', 'rest');
      if (i === 0) return first(p, 'cram', 'study');
      if (i === 1) return first(p, 'study');
      if (i === 2) return c.grades < 92 ? first(p, 'cram', 'study') : first(p, 'club', 'judge');
      if (i === 3) return first(p, c.week % 2 ? 'club' : 'judge', 'judge');
      return first(p, i % 2 ? 'study' : 'rest');
    },
  },
  // Never rests unless forced. Every slot is CP; ignores stress, grades and
  // school obligations such as the 科學班 project.
  reckless: {
    skipsDuties: true,
    zh: '不要命',
    en: 'Reckless',
    slot(c) {
      const { p, i } = c;
      if (has(p, 'training') && i % 2 === 1) return 'training';
      if (i % 3 === 2) return first(p, 'virtual', 'judge');
      return first(p, 'judge');
    },
  },
};

// Aliases so the CLI and tests can say grades-first.
const ALIASES: Record<string, string> = { 'grades-first': 'gradesFirst', grades_first: 'gradesFirst' };

export const PERSONAS = Object.keys(PERSONA_DEFS);
export const personaInfo = (id: string) => PERSONA_DEFS[ALIASES[id] ?? id];
export const resolvePersona = (id: string) => {
  const key = ALIASES[id] ?? id;
  if (!PERSONA_DEFS[key]) throw new Error(`Unknown persona: ${id} (have ${PERSONAS.join(', ')})`);
  return key;
};

// Obligations every persona except the reckless one keeps: the 科學班 專題
// (the advisor complains after 8 idle school weeks), done about every 6 weeks.
const PROJECT_EVERY = 6;
function duty(c: SlotCtx, def: Persona): ActivityId | null {
  if (def.skipsDuties || c.i !== 0 || c.vacation || c.energy < 30) return null;
  if (has(c.p, 'project') && (c.p.flags.projectIdle ?? 0) >= PROJECT_EVERY - 1) return 'project';
  return null;
}

// The planner may ask for 公假 first (personas with leaveAt): that changes the
// state (state.leave, 好感, one rng draw), so a planner is not a pure function
// of the state. Asking twice in a week is a no-op (leaveChance is null).
export function makeAutoPlanner(persona = 'grinder') {
  const def = PERSONA_DEFS[resolvePersona(persona)];
  return (state: GameState): WeekPlan => {
    const p = state.player;
    if (def.leaveAt != null) {
      const odds = leaveChance(state);
      if (odds !== null && odds >= def.leaveAt) requestLeave(state);
    }
    const n = slotsFor(state);
    const c: SlotCtx = {
      p,
      i: 0,
      n,
      week: state.week,
      vacation: weekInfo(state.week).vacation,
      energy: p.energy,
      stress: p.stress,
      grades: p.grades,
      count: Object.fromEntries(Object.keys(ACTIVITIES).map((id) => [id, 0])) as SlotCtx['count'],
    };
    const plan: ActivityId[] = [];
    for (let i = 0; i < n; i++) {
      c.i = i;
      const id = duty(c, def) ?? def.slot(c);
      plan.push(id);
      const act = ACTIVITIES[id];
      c.count[id] = (c.count[id] ?? 0) + 1;
      c.energy += act?.energy ?? 0;
      c.stress += act?.stress ?? 0;
      if (id === 'study') c.grades += 4 * (1 - c.grades / 120);
      if (id === 'cram') c.grades += 6.5 * (1 - c.grades / 120);
    }
    return { plan, focus: weakestTopic(p) };
  };
}

const planners: Record<string, (state: GameState) => WeekPlan> = {};
/** autoPlan(state) plays as the grinder; autoPlan(state, persona) as any persona. */
export function autoPlan(state: GameState, persona = 'grinder') {
  const key = resolvePersona(persona);
  planners[key] ??= makeAutoPlanner(key);
  return planners[key](state);
}
