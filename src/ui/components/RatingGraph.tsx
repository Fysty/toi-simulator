// Rating graphs in the style of Codeforces; the geometry is in ../rating.ts.
import { useState } from 'preact/hooks';
import type { RatingPoint } from '../../core/types.ts';
import { weekRange } from '../calendarModel.ts';
import { cx } from '../cx.ts';
import { useI18n } from '../i18n.ts';
import { ratingChart, sparkline, titleOf } from '../rating.ts';
import s from './RatingGraph.module.css';

/** The small graph on the main screen. added: how many of the points are new; inside .news they get drawn in. */
export function Sparkline({ history, added }: { history: RatingPoint[]; added: number }) {
  const g = sparkline(history, added);
  if (!g) return null;
  // The graph is stretched to the box, so the end dot is an element on top of it:
  // drawn inside the svg, it comes out as a wide ellipse in Safari.
  return (
    <div class={cx(s.spark, added > 0 && s.growing)} style={{ '--rest': `${g.rest.toFixed(1)}%` }}>
      <svg viewBox={`0 0 ${g.W} ${g.H}`} preserveAspectRatio="none" aria-hidden="true">
        {g.lines.map((l, i) => <polyline key={i} class={l.cls} points={l.points} />)}
      </svg>
      <i class={g.end.cls} style={{ left: `${g.end.left}%`, top: `${g.end.top}%` }} />
    </div>
  );
}

/** The whole history; the contest under the mouse is written below. */
export function RatingChart({ history }: { history: RatingPoint[] }) {
  const { L } = useI18n();
  const [hovered, setHovered] = useState<number | null>(null);
  if (!history.length) {
    return <p class="muted">{L('還沒有紀錄。排一次「打線上比賽」，這裡就會開始畫線。', 'Nothing yet. Plan an online contest and the graph starts here.')}</p>;
  }
  const g = ratingChart(history);
  const bottom = g.H - g.bottom;
  const best = `${g.peak.rating}${L('（', ' (')}${titleOf(g.peak.rating).name}${L('）', ')')}`;
  const p = hovered === null ? null : g.points[hovered];
  const change = p?.delta == null ? '' : ` (${p.delta >= 0 ? '+' : ''}${p.delta})`;
  const firstDay = (week: number) => weekRange(week).split(' ')[0];
  return (
    <>
      <svg class={s.chart} viewBox={`0 0 ${g.W} ${g.H}`} role="img" aria-label={L('Rating 折線圖', 'Rating graph')}>
        {g.bands.map((b) => (
          <g key={b.title.name}>
            <rect class={cx(s.band, b.title.cls)} x={g.left} y={b.y} width={g.W - g.left - g.right} height={b.h} />
            {b.threshold && <text x={g.left - 6} y={b.bottom + 4} text-anchor="end">{b.title.min}</text>}
            {b.h > 20 && <text x={g.left + 6} y={b.y + 14}>{b.title.name}</text>}
          </g>
        ))}
        <polyline points={g.points.map((q) => `${q.x},${q.y}`).join(' ')} />
        <circle class={s.peak} cx={g.peak.x} cy={g.peak.y} r="5" />
        <text x={g.left} y={g.H - 6}>{firstDay(history[0].week)}</text>
        {history.length > 1 && <text x={g.W - g.right} y={g.H - 6} text-anchor="end">{firstDay(history.at(-1)!.week)}</text>}
        {g.points.map((q, i) => (
          <g key={i} class={s.point} onMouseEnter={() => setHovered(i)}>
            <rect x={q.from} y={g.top} width={g.step} height={bottom - g.top} />
            <line x1={q.x} x2={q.x} y1={g.top} y2={bottom} />
            <circle cx={q.x} cy={q.y} r="4.5" />
          </g>
        ))}
      </svg>
      <p class={s.tip}>
        {p
          ? `${weekRange(p.week)}　${p.rating}${change}　${titleOf(p.rating).name}`
          : L(`最高 ${best}。滑過圖上可以看每一場。`, `Peak ${best}. Hover the graph to see each contest.`)}
      </p>
      <details>
        <summary>{L('最近 10 場', 'Last 10 contests')}</summary>
        <table><tbody>
          {history.slice(-10).reverse().map((x, i) => (
            <tr key={i}><td>{weekRange(x.week)}</td><td class="num">{x.rating}</td><td>{titleOf(x.rating).name}</td></tr>
          ))}
        </tbody></table>
      </details>
    </>
  );
}
