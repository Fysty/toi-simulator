// A slot of the week as a button; it is on the timetable and in the row under it.
import type { CSSProperties } from 'preact';
import type { ActivityId } from '../../../core/types.ts';
import type { TimeSlot } from '../../calendarModel.ts';
import { Button } from '../../components/controls.tsx';
import { cx } from '../../cx.ts';
import { ui } from '../../store.ts';
import { GROUP } from './activityGroup.ts';
import s from './Slot.module.css';

/** 13.5 → 13:30 */
export const clock = (x: number) => `${Math.floor(x)}:${x % 1 ? '30' : '00'}`;

/** The slots of the week: when they are, what is planned, and which one is being picked. */
export interface SlotProps {
  times: TimeSlot[];
  plan: ActivityId[];
  slot: number;
}

type SlotButtonProps = Omit<Parameters<typeof Button>[0], 'command' | 'style'> & {
  index: number;
  activity: ActivityId;
  on: boolean;
  style?: CSSProperties;
};
export function SlotButton({ index, activity, on, class: cls, style, ...rest }: SlotButtonProps) {
  return (
    <Button
      {...rest}
      command={{ type: 'slot', slot: index }}
      class={cx(cls as string, s.slot, s[GROUP[activity]], ui.playing && s.playing)}
      style={{ ...style, '--i': String(index), '--step': `${ui.playing?.step ?? 0}ms` }}
      aria-pressed={on}
    />
  );
}
