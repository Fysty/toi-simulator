// Rating titles and graphs in the style of Codeforces: strings only, no DOM.
import { weekRange } from './calendarModel.js';

// Codeforces' own names, the same in both languages.
export const TITLES = [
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
export const titleIndex = (r) => TITLES.reduce((k, t, i) => (r >= t.min ? i : k), 0);
export const titleOf = (r) => TITLES[titleIndex(r)];

/** Best title index in a list of history points; -1 when empty. */
export const bestTitle = (hist) => (hist.length ? titleIndex(Math.max(...hist.map((x) => x.rating))) : -1);

export function sparkline(hist) {
  const pts = hist.slice(-24);
  if (pts.length < 2) return '';
  const lo = Math.min(...pts.map((x) => x.rating));
  const hi = Math.max(...pts.map((x) => x.rating));
  const X = (i) => 2 + (i / (pts.length - 1)) * 116;
  const Y = (r) => 24 - ((r - lo) / Math.max(40, hi - lo)) * 20;
  const last = pts.at(-1);
  return `<svg class="rating-spark" viewBox="0 0 122 28" aria-hidden="true"><polyline points="${pts.map((x, i) => `${X(i).toFixed(1)},${Y(x.rating).toFixed(1)}`).join(' ')}"/><circle cx="${X(pts.length - 1)}" cy="${Y(last.rating).toFixed(1)}" r="3"/></svg>`;
}

export function ratingChart(hist, { L }) {
  if (!hist.length) {
    return `<p class="muted">${L('還沒有紀錄。排一次「打線上比賽」，這裡就會開始畫線。', 'Nothing yet. Plan an online contest and the graph starts here.')}</p>`;
  }
  const W = 640;
  const H = 240;
  const [l, r, t, b] = [44, 12, 10, 24];
  const vals = hist.map((x) => x.rating);
  const lo = Math.floor((Math.min(...vals) - 60) / 100) * 100;
  const hi = Math.ceil((Math.max(...vals) + 60) / 100) * 100;
  const X = (i) => (hist.length === 1 ? (l + W - r) / 2 : l + 6 + (i / (hist.length - 1)) * (W - l - r - 12));
  const Y = (v) => t + ((hi - v) / (hi - lo)) * (H - t - b);
  const bands = TITLES.map((title, i) => {
    const top = Math.min(hi, TITLES[i + 1]?.min ?? Infinity);
    const bot = Math.max(lo, title.min);
    if (top <= bot) return '';
    const h = Y(bot) - Y(top);
    return `<rect class="band ${title.cls}" x="${l}" y="${Y(top).toFixed(1)}" width="${W - l - r}" height="${h.toFixed(1)}"/>
      ${bot > lo ? `<text x="${l - 6}" y="${(Y(bot) + 4).toFixed(1)}" text-anchor="end">${title.min}</text>` : ''}
      ${h > 20 ? `<text class="band-name" x="${l + 6}" y="${(Y(top) + 14).toFixed(1)}">${title.name}</text>` : ''}`;
  }).join('');
  const peak = vals.indexOf(Math.max(...vals));
  const step = hist.length > 1 ? X(1) - X(0) : W - l - r;
  const points = hist
    .map((x, i) => {
      const d = i ? x.rating - hist[i - 1].rating : null;
      const tip = `${weekRange(x.week)}　${x.rating}${d === null ? '' : ` (${d >= 0 ? '+' : ''}${d})`}　${titleOf(x.rating).name}`;
      return `<g class="pt" data-tip="${tip}"><rect x="${(X(i) - step / 2).toFixed(1)}" y="${t}" width="${step.toFixed(1)}" height="${H - t - b}"/>
        <line x1="${X(i).toFixed(1)}" x2="${X(i).toFixed(1)}" y1="${t}" y2="${H - b}"/><circle cx="${X(i).toFixed(1)}" cy="${Y(x.rating).toFixed(1)}" r="4.5"/></g>`;
    })
    .join('');
  const rows = hist
    .slice(-10)
    .reverse()
    .map((x) => `<tr><td>${weekRange(x.week)}</td><td class="num">${x.rating}</td><td>${titleOf(x.rating).name}</td></tr>`)
    .join('');
  return `<svg class="rating-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L('Rating 折線圖', 'Rating graph')}">
      ${bands}
      <polyline points="${hist.map((x, i) => `${X(i).toFixed(1)},${Y(x.rating).toFixed(1)}`).join(' ')}"/>
      <circle class="peak" cx="${X(peak).toFixed(1)}" cy="${Y(vals[peak]).toFixed(1)}" r="5"/>
      <text x="${l}" y="${H - 6}">${weekRange(hist[0].week).split(' ')[0]}</text>
      ${hist.length > 1 ? `<text x="${W - r}" y="${H - 6}" text-anchor="end">${weekRange(hist.at(-1).week).split(' ')[0]}</text>` : ''}
      ${points}
    </svg>
    <p class="chart-tip" data-tip-out>${L(`最高 ${vals[peak]}（${titleOf(vals[peak]).name}）。滑過圖上可以看每一場。`, `Peak ${vals[peak]} (${titleOf(vals[peak]).name}). Hover the graph to see each contest.`)}</p>
    <details><summary>${L('最近 10 場', 'Last 10 contests')}</summary><table>${rows}</table></details>`;
}
