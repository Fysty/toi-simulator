// Rating titles and graphs in the style of Codeforces: the numbers
// behind them (components/RatingGraph.tsx draws them).
import type { RatingPoint } from '../core/types.ts';

// Codeforces' own names, the same in both languages.
export interface Title {
  min: number;
  name: string;
  /** Colour class, in global.css. */
  cls: string;
}
export const TITLES: Title[] = [
  { min: -Infinity, name: 'Newbie', cls: 'r0' },
  { min: 1200, name: 'Pupil', cls: 'r1' },
  { min: 1400, name: 'Specialist', cls: 'r2' },
  { min: 1600, name: 'Expert', cls: 'r3' },
  { min: 1900, name: 'Candidate Master', cls: 'r4' },
  { min: 2100, name: 'Master', cls: 'r5' },
  { min: 2300, name: 'International Master', cls: 'r6' },
  { min: 2400, name: 'Grandmaster', cls: 'r7' },
  { min: 2600, name: 'International Grandmaster', cls: 'r8' },
  { min: 3000, name: 'Legendary Grandmaster', cls: 'r9' },
];
export const titleIndex = (r: number) => TITLES.reduce((k, t, i) => (r >= t.min ? i : k), 0);
export const titleOf = (r: number) => TITLES[titleIndex(r)];

/** Best title index in a list of history points; -1 when empty. */
export const bestTitle = (hist: RatingPoint[]) => (hist.length ? titleIndex(Math.max(...hist.map((x) => x.rating))) : -1);

type Point = [x: number, rating: number];

/**
 * Cut a rating line where it crosses a title's threshold: [{ title, pts: [[i, rating], ...] }],
 * i being the (fractional) contest number. Each run ends where the next one starts.
 */
export function titleRuns(ratings: number[]) {
  const runs: { title: number; pts: Point[] }[] = [];
  const add = (title: number, p: Point) => {
    if (runs.at(-1)?.title !== title) runs.push({ title, pts: runs.length ? [runs.at(-1)!.pts.at(-1)!] : [] });
    runs.at(-1)!.pts.push(p);
  };
  for (let i = 1; i < ratings.length; i++) {
    const [a, b] = [ratings[i - 1], ratings[i]];
    const cuts = TITLES.map((t) => t.min).filter((m) => m > Math.min(a, b) && m < Math.max(a, b));
    if (b < a) cuts.reverse();
    let from = a;
    if (i === 1) runs.push({ title: titleIndex((a + (cuts[0] ?? b)) / 2), pts: [[0, a]] });
    for (const to of [...cuts, b]) {
      add(titleIndex((from + to) / 2), [i - 1 + (a === b ? 1 : (to - a) / (b - a)), to]);
      from = to;
    }
  }
  return runs;
}

/** The small graph on the main screen: the last 24 contests, each stretch in its title's colour. Null: nothing to draw yet. */
export function sparkline(hist: RatingPoint[], added = 0) {
  const vals = hist.slice(-24).map((x) => x.rating);
  if (vals.length < 2) return null;
  const W = 120;
  const H = 40;
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const X = (i: number) => Number((4 + (i / (vals.length - 1)) * 112).toFixed(2));
  const Y = (r: number) => Number((36 - ((r - lo) / Math.max(40, hi - lo)) * 32).toFixed(2));
  const last = vals.at(-1)!;
  return {
    W,
    H,
    lines: titleRuns(vals).map(({ title, pts }) => ({ cls: TITLES[title].cls, points: pts.map(([i, r]) => `${X(i)},${Y(r)}`).join(' ') })),
    /** How much of the box, in percent, is right of where the line ended before the last `added` points. */
    rest: 100 - (X(Math.max(0, vals.length - 1 - added)) / W) * 100,
    /** Where the line ends, in percent of the box. */
    end: { cls: titleOf(last).cls, left: (X(vals.length - 1) / W) * 100, top: (Y(last) / H) * 100 },
  };
}

/** Geometry of the big graph. */
export function ratingChart(hist: RatingPoint[]) {
  const W = 640;
  const H = 240;
  const [left, right, top, bottom] = [44, 12, 10, 24];
  const vals = hist.map((x) => x.rating);
  const lo = Math.floor((Math.min(...vals) - 60) / 100) * 100;
  const hi = Math.ceil((Math.max(...vals) + 60) / 100) * 100;
  const px = (x: number) => Number(x.toFixed(1));
  const X = (i: number) => (hist.length === 1 ? (left + W - right) / 2 : left + 6 + (i / (hist.length - 1)) * (W - left - right - 12));
  const Y = (v: number) => top + ((hi - v) / (hi - lo)) * (H - top - bottom);
  const bands = TITLES.flatMap((title, i) => {
    const from = Math.max(lo, title.min);
    const to = Math.min(hi, TITLES[i + 1]?.min ?? Infinity);
    if (to <= from) return [];
    return [{ title, y: px(Y(to)), h: px(Y(from) - Y(to)), bottom: px(Y(from)), threshold: from > lo }];
  });
  const step = hist.length > 1 ? X(1) - X(0) : W - left - right;
  const points = hist.map((p, i) => ({
    ...p,
    x: px(X(i)),
    y: px(Y(p.rating)),
    /** The strip that reacts to the mouse. */
    from: px(X(i) - step / 2),
    delta: i ? p.rating - hist[i - 1].rating : null,
  }));
  const peak = points[vals.indexOf(Math.max(...vals))];
  return { W, H, left, right, top, bottom, bands, points, peak, step: px(step) };
}
