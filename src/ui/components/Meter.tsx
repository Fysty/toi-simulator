import { cx } from '../cx.ts';

/** The notched bar of a value from 0 to 100. */
export const Bar = ({ value, warn = false }: { value: number; warn?: boolean }) => (
  <span class={cx('bar', warn && 'warn')}><i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></span>
);

/** One line of a stat: name, bar, number and what the last week changed. */
export function StatRow({ label, value, warn, delta = 0, upIsBad = false }: {
  label: string;
  value: number;
  warn?: boolean;
  delta?: number;
  upIsBad?: boolean;
}) {
  const d = Math.round(delta);
  return (
    <div class="stat">
      <span>{label}</span>
      <Bar value={value} warn={warn} />
      <span class="num">{Math.round(value)}</span>
      {d ? <em class={d > 0 !== upIsBad ? 'good' : 'bad'}>{d > 0 ? '+' : '−'}{Math.abs(d)}</em> : <em />}
    </div>
  );
}
