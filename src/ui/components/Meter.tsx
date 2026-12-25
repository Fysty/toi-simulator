import { cx } from '../cx.ts';

const percent = (value: number) => `${Math.max(0, Math.min(100, value))}%`;

/** The notched bar of a value from 0 to 100. from: where it grows from inside .news (see global.css). */
export const Bar = ({ value, warn = false, from = value }: { value: number; warn?: boolean; from?: number }) => (
  <span class={cx('bar', warn && 'warn')}><i style={{ width: percent(value), '--from': percent(from) }} /></span>
);

/** One line of a stat: name, bar, number and what the last week changed. */
export function StatRow({ label, value, warn, delta = 0, upIsBad = false, news = false }: {
  label: string;
  value: number;
  warn?: boolean;
  delta?: number;
  upIsBad?: boolean;
  /** Only this row just changed: it moves by itself (see .news in global.css). */
  news?: boolean;
}) {
  const d = Math.round(delta);
  return (
    <div class={cx('stat', news && 'news')}>
      <span>{label}</span>
      <Bar value={value} warn={warn} from={value - d} />
      <span class="num">{Math.round(value)}</span>
      {d ? <em class={d > 0 !== upIsBad ? 'good' : 'bad'}>{d > 0 ? '+' : '−'}{Math.abs(d)}</em> : <em />}
    </div>
  );
}
