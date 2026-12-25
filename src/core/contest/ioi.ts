import { IOI, IOI_PLANS, type IoiCard } from '../../data/problems/ioi/cards.ts';
import { TOPIC_IDS } from '../../data/topics.ts';
import { shuffle, weightedPick } from '../rng.ts';
import type { ContestDef, Rng } from '../types.ts';
import { internationalProblem } from './internationalProblem.ts';
import { makeNpc, NPC_GENERAL } from './model.ts';

export interface IoiEdition {
  level: 'friendly' | 'regular' | 'hard' | 'severe';
  opening: 'full' | 'partial';
  shortSolution: boolean;
}

// Keep the original draw for the middle and top of the field. Below 50,
// widen the gaps between entrants without tying strength to a country.
export function makeIoiNpc(rng: Rng, field: ContestDef['field']) {
  const npc = makeNpc(rng, field);
  const average = TOPIC_IDS.reduce((sum, id) => sum + npc.skills[id], 0) / TOPIC_IDS.length;
  if (average >= 50) return npc;
  const gap = 1.35 * (50 - average);
  for (const id of TOPIC_IDS) npc.skills[id] = Math.max(0, npc.skills[id] - gap);
  // Fundamentals drop by the field's general share of the gap, as they were drawn.
  const share = field.general ?? NPC_GENERAL;
  for (const stat of ['speed', 'impl', 'debug'] as const) npc[stat] = Math.max(0, npc[stat] - share * gap);
  return npc;
}

// Pick both days together. The first slot guarantees an approachable
// opening, not a particular letter. A reserved second-day slot can put
// the easiest full solution on day two. The remaining slots are shuffled.
const schedules = [
  { weight: 15, level: 'friendly', first: 0, second: 0, rest: [1, 1, 2, 3] },
  { weight: 50, level: 'regular', first: 0, rest: [1, 1, 2, 2, 3] },
  { weight: 5, level: 'regular', first: 1, second: 0, rest: [1, 2, 2, 3] },
  { weight: 20, level: 'hard', first: 0, rest: [1, 2, 2, 3, 3] },
  { weight: 5, level: 'hard', first: 1, rest: [1, 2, 2, 3, 3] },
  { weight: 5, level: 'severe', first: 2, second: 1, rest: [2, 2, 3, 3] },
] as const;

// Split each regular schedule equally within its existing weight. This
// keeps the paper codes and the RNG state after the draw unchanged.
const editions = schedules.flatMap(plan => {
  const variants = plan.level === 'regular' ? [true, false] : [plan.level === 'friendly'];
  return variants.map(shortSolution => ({ plan, shortSolution, weight: plan.weight / variants.length }));
});

const bands = [77, 89, 96, 100].map((hi, i, cut) =>
  IOI.filter(c => c.difficulty <= hi && c.difficulty > (cut[i - 1] ?? 0)));

function approachable(c: IoiCard) {
  if (c.readMinutes > 5 || c.requirements[0] > 27) return false;
  return c.points.reduce((total, pts, i) => total + (c.requirements[i] <= 68 ? pts : 0), 0) >= 40;
}

export function drawIoiCards(rng: Rng, previous: string[] = []) {
  const { plan, shortSolution } = weightedPick(rng, editions.map(e => [e, e.weight]));
  const edition: IoiEdition = { level: plan.level, opening: plan.first === 0 ? 'full' : 'partial', shortSolution };
  const slots = [plan.first, ...shuffle(rng, [...plan.rest])];
  if ('second' in plan) slots.push(plan.second);
  const past = new Set(previous);
  const selected: IoiCard[] = [];
  function fill(fresh: boolean): boolean {
    const i = selected.length;
    if (i === slots.length) return selected.some(c => c.format !== 'ordinary');
    const day = selected.slice(i < 3 ? 0 : 3);
    for (const c of shuffle(rng, [...bands[slots[i]]])) {
      if (fresh && past.has(c.name.zh)) continue;
      if (i === 0 && !approachable(c)) continue;
      if (selected.some(x => x.family === c.family)) continue;
      if (day.length === 2 && day.every(x => x.primary === c.primary)) continue;
      const next = [...selected, c];
      if (new Set(next.map(x => x.primary)).size + slots.length - next.length < 4) continue;
      if (next.filter(x => x.format !== 'ordinary').length > 3) continue;
      if (day.length === 2 && [...day, c].every(x => x.format !== 'ordinary')) continue;
      selected.push(c);
      if (fill(fresh)) return true;
      selected.pop();
    }
    return false;
  }
  if (!fill(true) && !fill(false)) throw new Error('No valid IOI paper');
  const days = [0, 3].map(start => shuffle(rng, selected.slice(start, start + 3)));
  return { edition, days };
}

export function ioiProblem(c: IoiCard, index: number, day: number) {
  // Scale the full implementation before pricing partial solutions. Keep
  // the six-minute floor for small cases and the same costs for all entrants.
  const minutes = c.minutes * 1.25;
  const intricate = c.format !== 'ordinary' || minutes >= 140;
  const card = { ...c, outputOnly: c.format === 'output', smallLimit: c.family === 'weighted' ? 8 : undefined };
  return internationalProblem(card, IOI_PLANS[c.plan], day, index, intricate, (_, j) => {
    const req = c.requirements[j];
    // The cost is for one implementation, including any groups it covers.
    // A small standalone case can still be cheap on a long problem.
    const writeMinutes = Math.round(6 + (minutes - 6) * (req / c.difficulty) ** 2.9);
    return {
      req, writeMinutes,
      complexity: req <= 30 ? 'simple' : req <= 55 ? 'normal' : intricate || req >= 85 ? 'intricate' : 'tricky',
    };
  });
}

export function drawIoi(rng: Rng, previous: string[] = []) {
  const { edition, days: cards } = drawIoiCards(rng, previous);
  const days = cards.map((ps, d) => ps.map((p, i) => ioiProblem(p, i, d)));
  if (edition.shortSolution) {
    // Apply this after building the paper. Partial solutions keep their
    // original costs, even though those costs use the card's full time.
    const easiest = days.flat().reduce((a, b) => a.difficulty <= b.difficulty ? a : b);
    const full = easiest.subtasks.at(-1)!;
    const prior = easiest.subtasks.at(-2)!;
    full.req = Math.max(60, prior.req + 1);
    full.writeMinutes = Math.max(prior.writeMinutes! + 1, Math.round(full.writeMinutes! * 0.78));
    easiest.difficulty = full.req;
  }
  return { edition, days };
}
