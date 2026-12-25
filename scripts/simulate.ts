// Headless balance check: play full games with heuristic autoplayers
// (personas) and report, per persona × background, skill growth, how often each
// pipeline stage is reached, the ending distribution and burnouts.
//
//   node scripts/simulate.ts [games] [--persona=a,b] [--bg=x,y] [--region=id] [--json] [--seed=1000] [--workers=N]
//
// --region plays every game in that home region (default: rolled from the
// seed, as in a real game). Each ALL row is followed by 全國賽 / 一階 rates per
// region (with the number of games there).
//
// `games` is per persona × background (default 40, or 200 when a single
// persona and background are selected). Seeds are shared across personas, so
// each persona plays the same set of students. Games run in worker threads.
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { newGame, advanceWeek } from '../src/core/game.ts';
import { makeAutoPlanner, PERSONAS, resolvePersona } from '../src/core/autoplay.ts';
import { averageSkill } from '../src/core/learning.ts';
import { BACKGROUNDS } from '../src/data/backgrounds.ts';
import { REGIONS } from '../src/data/regions.ts';
import type { BackgroundId, RegionId } from '../src/core/types.ts';

type GameSummary = ReturnType<typeof playGame>;
interface Job {
  persona: string;
  bg: BackgroundId;
  seed: number;
  region: RegionId | null;
}
type JobResult = Job & { r: GameSummary };
interface Options {
  games: number | null;
  persona: string[] | null;
  bg: BackgroundId[] | null;
  json: boolean;
  seed: number;
  workers: number | null;
  region: RegionId | null;
}

const STAGES = ['nhspc', 'toi1', 'toi2', 'ioi'];

function playGame(persona: string, backgroundId: BackgroundId, seed: number, region: RegionId | null = null) {
  const plan = makeAutoPlanner(persona);
  const s = newGame({ seed, backgroundId, ...(region ? { region } : {}) });
  const skill: number[] = [];
  while (!s.ending) {
    advanceWeek(s, plan(s));
    if (s.week % 52 === 0) skill.push(averageSkill(s.player));
  }
  const p = s.player;
  return {
    skill,
    talent: p.talent,
    reached: [...new Set(p.qualifications.map((x) => x.split('@')[0]))],
    ending: s.ending.id,
    burnouts: p.burnouts,
    region: s.region,
  };
}

if (!isMainThread) {
  const port = parentPort!;
  port.on('message', (jobs: Job[] | null) => {
    if (!jobs) process.exit(0);
    port.postMessage(jobs.map((j) => ({ ...j, r: playGame(j.persona, j.bg, j.seed, j.region) })));
  });
} else {
  await main();
}

function parseArgs(argv: string[]): Options {
  const opts: Options = { games: null, persona: null, bg: null, json: false, seed: 1000, workers: null, region: null };
  for (const a of argv) {
    const m = a.match(/^--([\w-]+)(?:=(.*))?$/);
    if (!m) opts.games = Number(a);
    else if (m[1] === 'json') opts.json = true;
    else if (m[1] === 'persona') opts.persona = m[2].split(',').map(resolvePersona);
    else if (m[1] === 'bg') opts.bg = m[2].split(',') as BackgroundId[];
    else if (m[1] === 'seed') opts.seed = Number(m[2]);
    else if (m[1] === 'workers') opts.workers = Number(m[2]);
    else if (m[1] === 'region') {
      if (!REGIONS.some((r) => r.id === m[2])) throw new Error(`Unknown region ${m[2]}`);
      opts.region = m[2] as RegionId;
    }
    else throw new Error(`Unknown option ${a}`);
  }
  return opts;
}

async function runAll(jobs: Job[], nWorkers: number): Promise<JobResult[]> {
  if (nWorkers <= 1) return jobs.map((j) => ({ ...j, r: playGame(j.persona, j.bg, j.seed, j.region) }));
  const CHUNK = 8;
  const chunks: Job[][] = [];
  for (let i = 0; i < jobs.length; i += CHUNK) chunks.push(jobs.slice(i, i + CHUNK));
  const out: JobResult[] = [];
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
      w.on('message', (res: JobResult[]) => {
        out.push(...res);
        next();
      });
      w.on('error', reject);
      next();
    })),
  );
  return out;
}

function summarize(rows: JobResult[]) {
  const n = rows.length;
  const years = Math.max(...rows.map((r) => r.r.skill.length));
  const skill = Array.from({ length: years }, (_, y) => rows.reduce((s, r) => s + (r.r.skill[y] ?? 0), 0) / n);
  const reached = Object.fromEntries(STAGES.map((q) => [q, rows.filter((r) => r.r.reached.includes(q)).length / n]));
  const endings: Record<string, number> = {};
  for (const r of rows) endings[r.r.ending] = (endings[r.r.ending] ?? 0) + 1 / n;
  const burnouts = rows.reduce((s, r) => s + r.r.burnouts, 0) / n;
  const everBurnedOut = rows.filter((r) => r.r.burnouts > 0).length / n;
  const byRegion: Partial<Record<RegionId, { games: number; nhspc: number; toi1: number }>> = {};
  for (const g of REGIONS) {
    const here = rows.filter((r) => r.r.region === g.id);
    const rate = (q: string) => here.filter((r) => r.r.reached.includes(q)).length / here.length;
    if (here.length) byRegion[g.id] = { games: here.length, nhspc: rate('nhspc'), toi1: rate('toi1') };
  }
  return { games: n, skill, reached, endings, burnouts, everBurnedOut, byRegion };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const personas = opts.persona ?? PERSONAS;
  const bgs = opts.bg ?? BACKGROUNDS.map((b) => b.id);
  for (const id of bgs) if (!BACKGROUNDS.some((b) => b.id === id)) throw new Error(`Unknown background ${id}`);
  const N = opts.games ?? (personas.length * bgs.length === 1 ? 200 : 40);

  const jobs: Job[] = [];
  for (const persona of personas) for (const bg of bgs) for (let g = 0; g < N; g++) jobs.push({ persona, bg, seed: opts.seed + g, region: opts.region });
  const nWorkers = opts.workers ?? Math.min(availableParallelism(), Math.ceil(jobs.length / 40));
  const t0 = Date.now();
  const results = await runAll(jobs, nWorkers);

  const report: ({ persona: string; bg: string } & ReturnType<typeof summarize>)[] = [];
  for (const persona of personas) {
    const mine = results.filter((r) => r.persona === persona);
    for (const bg of bgs) report.push({ persona, bg, ...summarize(mine.filter((r) => r.bg === bg)) });
    if (bgs.length > 1) report.push({ persona, bg: 'ALL', ...summarize(mine) });
  }

  if (opts.json) {
    console.log(JSON.stringify({ gamesPerCombo: N, report }, null, 2));
    return;
  }
  const pct = (x: number) => `${(100 * x).toFixed(1)}%`.padStart(6);
  const pad = (s: string, k: number) => String(s).padEnd(k);
  console.log(`${N} games per persona × background · ${jobs.length} games · ${((Date.now() - t0) / 1000).toFixed(1)}s on ${nWorkers} worker(s)\n`);
  console.log(`${pad('persona', 12)}${pad("background", 14)}${pad('skill y1/y2/y3', 17)}${STAGES.map((q) => q.padStart(7)).join('')}  burnouts  endings`);
  for (const r of report) {
    const endings = Object.entries(r.endings).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, v]) => `${k} ${(100 * v).toFixed(0)}%`).join(', ');
    console.log(
      `${pad(r.persona, 12)}${pad(r.bg, 14)}${pad(r.skill.map((x) => x.toFixed(0)).join(' / '), 17)}` +
        `${STAGES.map((q) => ` ${pct(r.reached[q])}`).join('')}  ${r.burnouts.toFixed(2).padStart(8)}  ${endings}`,
    );
    if (r.bg === 'ALL' || bgs.length === 1) {
      const parts = Object.entries(r.byRegion).map(([id, v]) => v && `${id} ${(100 * v.nhspc).toFixed(0)}/${(100 * v.toi1).toFixed(0)}% (${v.games})`);
      console.log(`  全國賽/一階 by region: ${parts.join(', ')}\n`);
    }
  }
}
