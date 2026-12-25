import { CONTESTS } from '../../../data/contests.ts';
import type { Session } from '../../../core/types.ts';
import { roundLabel } from '../../contest/labels.ts';
import { useI18n } from '../../i18n.ts';
import s from './Doors.module.css';

/** The doors of the contest hall: 3, 2, 1, and they open. Only there while ui.opening. */
export function Doors({ session }: { session: Session }) {
  const { L, tr } = useI18n();
  const def = CONTESTS[session.contestId];
  return (
    <div class={s.doors} aria-hidden="true">
      <div class={s.left}><i /><b /></div>
      <div class={s.right}><i /><b /></div>
      <div class={s.sign}>
        <strong>{tr(def)}</strong>
        {session.nDays > 1 && <span>{roundLabel(def, session.day, L)}</span>}
        <div class={s.count}>{[3, 2, 1].map((n, i) => <em key={n} style={{ '--i': String(i) }}>{n}</em>)}</div>
      </div>
    </div>
  );
}
