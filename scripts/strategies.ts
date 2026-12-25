// Strategy check: simple parametric weekly planners against the personas,
// on the same seeds, to make sure no easy strategy beats the tuned personas
// by much (DESIGN.md §3.3). Also reports IOI medals per entry.
//
//   node scripts/strategies.ts [games] [--only=name,name] [--seed=9000] [--workers=N] [--json|--raw]
// --raw emits one JSON record per career for paired comparisons by seed.
//
// `games` per strategy (default 150; backgrounds cycle with the seed). A
// strategy fills each slot in order: rest below `restBelow` energy, the
// relief activity above `stressCap` stress, one 讀學校課業 a school week while
// grades are below `gradesMin`, otherwise the mix (spread by weight). It asks
// for 公假 when the chance is at least `leave`, does the 科學班 專題 when the
// advisor is about to complain, and focuses on the weakest topic.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { newGame, advanceWeek, leaveChance, makeUpThisWeek, requestLeave, slotsFor } from '../src/core/game.ts';
import { ACTIVITIES, BOOK_INTRO_LIMIT, isAvailable } from '../src/core/activities.ts';
import { makeAutoPlanner } from '../src/core/autoplay.ts';
import { averageSkill, weakestTopic } from '../src/core/learning.ts';
import { weekInfo } from '../src/core/calendar.ts';
import { BACKGROUNDS } from '../src/data/backgrounds.ts';
import { SCHEDULE } from '../src/data/schedule.ts';
import type { ActivityId, GameState, Player, WeekPlan } from '../src/core/types.ts';

interface Strat {
  restBelow: number;
  stressCap: number;
  relief: ActivityId;
  gradesMin: number;
  school?: 'cram' | 'finals';
  skipProject?: boolean;
  book?: 'all' | 'once' | 'early';
  leave: number | null;
  mix: Partial<Record<ActivityId, number>>;
}
type Planner = (s: GameState) => WeekPlan;

const BASE: Strat = { restBelow: 30, stressCap: 65, relief: 'games', gradesMin: 60, leave: 0.5, mix: { judge: 1 } };
const strat = (o: Partial<Strat>) => (): Planner => planner({ ...BASE, ...o });
const persona = (id: string) => (): Planner => makeAutoPlanner(id);
const allRound = { stressCap: 50, mix: { training: 1, judge: 2, club: 1, virtual: 1, stresstest: 1 } };
const clubMix = { stressCap: 45, mix: { club: 1, virtual: 1, training: 1, judge: 1 } };
const earlyClub: Partial<Strat> = { ...clubMix, book: 'early' };
const finals = new Set(SCHEDULE.filter(e => e.type === 'exam' && e.final).map(e => e.week));

/** The strategies, in report order. The first two are the personas the targets are measured on. */
export const STRATEGIES: [string, () => Planner][] = [
  ['grinder', persona('grinder')],
  ['balanced', persona('balanced')],
  ['只刷題', strat({})],
  ['只刷題 ignore school', strat({ gradesMin: 0 })],
  ['只刷題 grades 70', strat({ gradesMin: 70 })],
  ['只刷題 no relief', strat({ stressCap: Infinity })],
  ['只刷題 relief 45 sports', strat({ stressCap: 45, relief: 'sports' })],
  ['只刷題 no leave', strat({ leave: null })],
  ['mixed', strat({ mix: { judge: 3, virtual: 1, stresstest: 1, upsolve: 1 } })],
  ['mixed + relief 45', strat({ stressCap: 45, relief: 'sports', mix: { judge: 3, virtual: 1, stresstest: 1, upsolve: 1 } })],
  ['judge3 virtual1', strat({ mix: { judge: 3, virtual: 1 } })],
  ['training+judge+virtual', strat({ mix: { training: 1, judge: 2, virtual: 1 } })],
  ['club2 judge2', strat({ mix: { club: 2, judge: 2 } })],
  ['club only', strat({ mix: { club: 1 } })],
  ['all-round', strat(allRound)],
  ['all-round ignore school', strat({ ...allRound, gradesMin: 0 })],
  ['all-round skip all', strat({ ...allRound, gradesMin: 0, skipProject: true })],
  ['all-round cram', strat({ ...allRound, school: 'cram' })],
  ['all-round finals', strat({ ...allRound, school: 'finals' })],
  ['all-round no relief', strat({ ...allRound, stressCap: Infinity })],
  ['book30', strat({ ...allRound, book: 'all' })],
  ['bookOnce', strat({ ...allRound, book: 'once' })],
  ['clubMix', strat(clubMix)],
  ['bookClub', strat({ ...clubMix, book: 'all' })],
  ['bookOnceClub', strat({ ...clubMix, book: 'once' })],
  ['bookEarlyClub', strat(earlyClub)],
  ['bookEarlyClub cram', strat({ ...earlyClub, school: 'cram' })],
  ['bookEarlyClub ignore school', strat({ ...earlyClub, gradesMin: 0 })],
  ['bookEarlyClub skip all', strat({ ...earlyClub, gradesMin: 0, skipProject: true })],
  ['virtual only', strat({ mix: { virtual: 1 } })],
  ['stresstest only', strat({ mix: { stresstest: 1 } })],
];

const has = (p: Player, id: ActivityId) => !!ACTIVITIES[id] && isAvailable(p, id);

function planner(st: Strat): Planner {
  return (s) => {
    const p = s.player;
    if (st.leave !== null) {
      const odds = leaveChance(s);
      if (odds !== null && odds >= st.leave) requestLeave(s);
    }
    const n = slotsFor(s);
    const { vacation, weekOfYear } = weekInfo(s.week);
    const school = st.school ? 'cram' : 'study';
    let { energy, stress, grades } = p;
    const count: Partial<Record<ActivityId, number>> = {};
    const plan: ActivityId[] = [];
    const mix = (Object.keys(st.mix) as ActivityId[]).filter((id) => has(p, id) && (st.mix[id] ?? 0) > 0);
    const total = mix.reduce((a, id) => a + st.mix[id]!, 0);
    for (let i = 0; i < n; i++) {
      let id: ActivityId = 'judge';
      if (i === 0 && !vacation && !st.skipProject && has(p, 'project') && (p.flags.projectIdle ?? 0) >= 5) id = 'project';
      else if (energy < st.restBelow) id = 'rest';
      else if (stress > st.stressCap) id = has(p, st.relief) ? st.relief : 'rest';
      else if (!vacation && grades < st.gradesMin && (st.school === 'finals' ? finals.has(weekOfYear) : !count[school])) id = school;
      else {
        // The mix activity furthest behind its share so far.
        let behind = -Infinity;
        for (const m of mix) {
          const d = (st.mix[m]! / total) * (plan.length + 1) - (count[m] ?? 0);
          if (d > behind) [behind, id] = [d, m];
        }
      }
      plan.push(id);
      count[id] = (count[id] ?? 0) + 1;
      energy += ACTIVITIES[id].energy;
      stress += ACTIVITIES[id].stress ?? 0;
      if (id === 'study') grades += 4 * (1 - grades / 120);
      if (id === 'cram') grades += 6.5 * (1 - grades / 120);
    }
    const focus = weakestTopic(p);
    // Replay the original book strategies exactly. Substitute after planning
    // so the comparison keeps the same rest and stress decisions in each week.
    if (st.book && p.skills[focus] < (st.book === 'early' ? BOOK_INTRO_LIMIT : 30)) {
      for (const [i, id] of plan.entries()) {
        if (id !== 'judge' && id !== 'training') continue;
        plan[i] = 'book';
        if (st.book !== 'all') break;
      }
    }
    return { plan, focus };
  };
}

const TIERS = ['gold', 'silver', 'bronze', 'none'] as const;
type Tier = (typeof TIERS)[number];

function playGame(strategy: number, seed: number) {
  const backgroundId = BACKGROUNDS[seed % BACKGROUNDS.length].id;
  const s = newGame({ seed, backgroundId });
  const plan = STRATEGIES[strategy][1]();
  let maxStress = 0;
  let seen = 0;
  let makeup = 0;
  const apio: { tier: Tier; rank?: number; score: number }[] = [];
  const ioi: { tier: Tier; topics: number; general: number }[] = [];
  while (!s.ending) {
    const before = { topics: averageSkill(s.player), general: (s.player.speed + s.player.debug + s.player.impl) / 3 };
    if (makeUpThisWeek(s)) makeup++;
    advanceWeek(s, plan(s));
    maxStress = Math.max(maxStress, s.player.stress);
    for (; seen < s.results.length; seen++) {
      const r = s.results[seen];
      if (r.contestId === 'ioi') ioi.push({ tier: (r.award?.tier as Tier) ?? 'none', ...before });
      if (r.contestId === 'apio') apio.push({ tier: (r.award?.tier as Tier) ?? 'none', rank: r.apioTeamRank, score: r.score });
    }
  }
  const p = s.player;
  const slots = s.log.flatMap(w => w.plan ?? []);
  return {
    backgroundId,
    study: slots.filter(id => id === 'study').length,
    cram: slots.filter(id => id === 'cram').length,
    project: slots.filter(id => id === 'project').length,
    failed: p.flags.creditsFailed ?? 0,
    makeup,
    apio,
    reached: [...new Set(p.qualifications.map((x) => x.split('@')[0]))],
    burnouts: p.burnouts,
    grades: p.grades,
    skill: averageSkill(p),
    general: [p.speed, p.debug, p.impl],
    maxStress,
    ending: s.ending.id,
    ioi,
  };
}
type Game = ReturnType<typeof playGame>;
interface Job {
  strategy: number;
  seed: number;
}

async function runAll(jobs: Job[], nWorkers: number): Promise<(Job & { r: Game })[]> {
  if (nWorkers <= 1) return jobs.map((j) => ({ ...j, r: playGame(j.strategy, j.seed) }));
  const chunks: Job[][] = [];
  for (let i = 0; i < jobs.length; i += 8) chunks.push(jobs.slice(i, i + 8));
  const out: (Job & { r: Game })[] = [];
  await Promise.all(
    Array.from({ length: nWorkers }, () => new Promise<void>((resolve, reject) => {
      const w = new Worker(new URL(import.meta.url));
      const next = () => {
        const c = chunks.shift();
        if (c) w.postMessage(c);
        else {
          w.postMessage(null);
          resolve();
        }
      };
      w.on('message', (res: (Job & { r: Game })[]) => {
        out.push(...res);
        next();
      });
      w.on('error', reject);
      next();
    })),
  );
  return out;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

function summarize(games: Game[]) {
  const n = games.length;
  const rate = (q: string) => games.filter((g) => g.reached.includes(q)).length / n;
  const entries = games.flatMap((g) => g.ioi);
  const tiers = Object.fromEntries(TIERS.map((t) => [t, entries.length ? entries.filter((e) => e.tier === t).length / entries.length : NaN])) as Record<Tier, number>;
  return {
    games: n,
    nhspc: rate('nhspc'),
    toi1: rate('toi1'),
    toi2: rate('toi2'),
    ioi: rate('ioi'),
    burnouts: mean(games.map((g) => g.burnouts)),
    grades: mean(games.map((g) => g.grades)),
    skill: mean(games.map((g) => g.skill)),
    general: [0, 1, 2].map((k) => mean(games.map((g) => g.general[k]))),
    maxStress: mean(games.map((g) => g.maxStress)),
    creditTrouble: games.filter((g) => g.ending === 'credit_trouble').length / n,
    study: mean(games.map(g => g.study)),
    cram: mean(games.map(g => g.cram)),
    failed: mean(games.map(g => g.failed)),
    makeup: mean(games.map(g => g.makeup)),
    apioEntries: games.reduce((n, g) => n + g.apio.length, 0),
    apioMedals: games.reduce((n, g) => n + g.apio.filter(a => a.tier !== 'none').length, 0),
    ioiEntries: entries.length,
    ioiTiers: tiers,
    goldPerGame: games.filter((g) => g.ioi.some((e) => e.tier === 'gold')).length / n,
    atIoi: { topics: mean(entries.map((e) => e.topics)), general: mean(entries.map((e) => e.general)) },
  };
}

async function main() {
  let games = 150;
  let seed = 9000;
  let workers: number | null = null;
  let json = false;
  let raw = false;
  let only: string[] | null = null;
  for (const a of process.argv.slice(2)) {
    const m = a.match(/^--([\w-]+)(?:=(.*))?$/);
    if (!m) games = Number(a);
    else if (m[1] === 'json') json = true;
    else if (m[1] === 'raw') raw = true;
    else if (m[1] === 'seed') seed = Number(m[2]);
    else if (m[1] === 'workers') workers = Number(m[2]);
    else if (m[1] === 'only') only = m[2].split(',');
    else throw new Error(`Unknown option ${a}`);
  }
  const picked = STRATEGIES.map((_, i) => i).filter((i) => !only || only.includes(STRATEGIES[i][0]));
  if (!picked.length) throw new Error(`No strategy matches ${only?.join(', ')} (have ${STRATEGIES.map((s) => s[0]).join(', ')})`);
  const jobs: Job[] = picked.flatMap((strategy) => Array.from({ length: games }, (_, g) => ({ strategy, seed: seed + g })));
  const nWorkers = workers ?? Math.min(availableParallelism(), Math.ceil(jobs.length / 40));
  const t0 = Date.now();
  const results = await runAll(jobs, nWorkers);
  if (raw) {
    results.sort((a, b) => a.strategy - b.strategy || a.seed - b.seed);
    for (const { strategy, seed, r } of results) console.log(JSON.stringify({ plan: STRATEGIES[strategy][0], seed, ...r }));
    return;
  }
  const report = picked.map((i) => ({ strategy: STRATEGIES[i][0], ...summarize(results.filter((r) => r.strategy === i).map((r) => r.r)) }));
  if (json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  const pct = (x: number) => (Number.isNaN(x) ? '—' : (100 * x).toFixed(1)).padStart(6);
  const num = (x: number, d = 0) => (Number.isNaN(x) ? '—' : x.toFixed(d));
  console.log(`${games} games per strategy (seeds ${seed}–${seed + games - 1}) · ${((Date.now() - t0) / 1000).toFixed(1)}s on ${nWorkers} worker(s)\n`);
  console.log(`${'strategy'.padEnd(24)} nhspc   toi1   toi2    ioi  burn grades skill spd/dbg/impl stress credit`);
  for (const r of report) {
    console.log(
      `${r.strategy.padEnd(24)}${[r.nhspc, r.toi1, r.toi2, r.ioi].map(pct).join(' ')} ${num(r.burnouts, 2).padStart(5)} ${num(r.grades).padStart(6)} ${num(r.skill, 1).padStart(5)} ` +
        `${r.general.map((x) => num(x)).join('/').padStart(12)} ${num(r.maxStress).padStart(6)} ${pct(r.creditTrouble)}`,
    );
  }
  console.log('\nSchool slots and costs per game, APIO medals / entries');
  console.log('strategy                  study  cram  fails  make-up weeks   APIO');
  for (const r of report) {
    console.log(`${r.strategy.padEnd(24)}${[r.study, r.cram, r.failed, r.makeup].map(x => num(x, 2).padStart(6)).join(' ')}    ${r.apioMedals}/${r.apioEntries}`);
  }
  console.log(`\nIOI: per entry gold / silver / bronze / none, gold in % of games, stats at the IOI (topic average, speed/debug/impl average)`);
  for (const r of report) {
    if (!r.ioiEntries) continue;
    const t = r.ioiTiers;
    console.log(
      `${r.strategy.padEnd(24)}${String(r.ioiEntries).padStart(4)} entries  ${TIERS.map((k) => pct(t[k])).join(' ')}   gold/game ${pct(r.goldPerGame)}   topics ${num(r.atIoi.topics, 1)} general ${num(r.atIoi.general)}`,
    );
  }
  const g = report.find((r) => r.strategy === 'grinder');
  if (g) {
    const best = report.filter((r) => r.strategy !== 'grinder').sort((a, b) => b.ioi - a.ioi)[0];
    if (best) console.log(`\nBest 國手 rate besides grinder: ${best.strategy} ${pct(best.ioi).trim()}% (${g.ioi ? (best.ioi / g.ioi).toFixed(2) : '∞'}× grinder's ${pct(g.ioi).trim()}%)`);
  }
}

// Last, so everything above is initialised before main() runs.
if (!isMainThread) {
  const port = parentPort!;
  port.on('message', (jobs: Job[] | null) => {
    if (!jobs) process.exit(0);
    port.postMessage(jobs.map((j) => ({ ...j, r: playGame(j.strategy, j.seed) })));
  });
} else if (import.meta.main) {
  await main();
}
