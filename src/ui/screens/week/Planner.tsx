// This week's plan: the timetable, the slots in a row, and what to do in them.
import { useEffect, useState } from 'preact/hooks';
import { ACTIVITIES, isAvailable } from '../../../core/activities.ts';
import { leaveBlock, leaveChance, roundName, type LeaveBlock } from '../../../core/game.ts';
import type { ActivityId, GameState, StudyProblem } from '../../../core/types.ts';
import { STUDY_DESCRIPTIONS, studyFit } from '../../../core/upsolve.ts';
import { CONTESTS } from '../../../data/contests.ts';
import { TOPICS, TOPIC_BY_ID } from '../../../data/topics.ts';
import { DAY_NAMES, shortName, slotTimes, type CalendarEvent } from '../../calendarModel.ts';
import { dispatch } from '../../commands.ts';
import { feeling } from '../../contest/labels.ts';
import { Button, Kbd, PrimaryButton } from '../../components/controls.tsx';
import { Icon } from '../../components/Pixel.tsx';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import { currentPlan, currentSlot, ui } from '../../store.ts';
import { GROUP } from './activityGroup.ts';
import s from './Planner.module.css';
import { clock, SlotButton, type SlotProps } from './Slot.tsx';
import colours from './Slot.module.css';
import { Timetable } from './Timetable.tsx';

export function Planner({ game, events, class: cls }: { game: GameState; events: CalendarEvent[]; class: string }) {
  const { L } = useI18n();
  const plan = currentPlan(game);
  const slot = currentSlot(game);
  const thisWeek = events.filter((e) => e.week === game.week);
  const slots: SlotProps = { times: slotTimes(game, thisWeek), plan, slot };
  return (
    <section class={cx(cls, !ui.timetable && s.noTimetable)}>
      <Button command={{ type: 'timetable' }} class={s.toggle} aria-expanded={ui.timetable}>{ui.timetable ? L('收起時間表', 'Hide the timetable') : L('看時間表', 'Show the timetable')}</Button>
      <div class={s.timetable}><Timetable game={game} events={thisWeek} {...slots} /></div>
      <Leave game={game} />
      {(game.player.flags.burnout ?? 0) > 0 && (
        <p class={cx('bad', s.burnout)}>{L('你燃燒殆盡了，這週不管排什麼都只能休息。', 'You are burned out: whatever you plan, this week is rest.')}</p>
      )}
      <div>
        <SlotRow {...slots} />
        <Activities game={game} plan={plan} slot={slot} />
        <Notebook game={game} plan={plan} />
      </div>
      <Footer slots={plan.length} />
    </section>
  );
}

/** The activities to pick from, and what the one under the mouse does (else the picked one). */
function Activities({ game, plan, slot }: { game: GameState } & Pick<SlotProps, 'plan' | 'slot'>) {
  const { L, tr } = useI18n();
  const picked = plan[slot];
  const [pointed, setPointed] = useState<ActivityId | null>(null);
  // Someone who goes on with the keyboard wants to see what it picks, though the mouse still lies on a button.
  useEffect(() => {
    const forget = () => setPointed(null);
    window.addEventListener('keydown', forget, true);
    return () => window.removeEventListener('keydown', forget, true);
  }, []);
  const shown = ACTIVITIES[pointed ?? picked];
  return (
    <>
      <div
        class={s.activities}
        onPointerOver={(ev) => {
          const button = ev.pointerType === 'mouse' && (ev.target as Element).closest<HTMLElement>('[data-activity]');
          if (button) setPointed(button.dataset.activity as ActivityId);
        }}
        onPointerLeave={() => setPointed(null)}
      >
        {(Object.keys(ACTIVITIES) as ActivityId[]).filter((id) => isAvailable(game.player, id)).map((id) => {
          const on = id === picked;
          return (
            <Button
              key={id} command={{ type: 'pick', activity: id }} class={cx(s.activity, colours[GROUP[id]], id === 'virtual' && s.bold, on && s.on, ui.unlocked.includes(id) && s.unlocked)}
              aria-pressed={on} data-activity={id}
            >
              <Icon id={id} /><span>{tr(ACTIVITIES[id])}</span>{ui.unlocked.includes(id) && <b class={s.badge}>{L('新', 'New')}</b>}
            </Button>
          );
        })}
      </div>
      <p class={s.description}><strong>{tr(shown)}</strong>　{tr(shown.desc)}</p>
    </>
  );
}

function Notebook({ game, plan }: { game: GameState; plan: ActivityId[] }) {
  const { L, tr } = useI18n();
  const questions = game.player.notebook;
  if (!questions?.length) return null;
  const slots = plan.flatMap((id, i) => id === 'upsolve' ? [i] : []);
  const used = slots.map(i => game.upsolves?.[i]);
  const describe = (q: StudyProblem) => {
    const year = L('高' + '一二三'[q.year], 'Y' + (q.year + 1));
    const def = CONTESTS[q.contest];
    const round = def.dayGap ? tr(roundName(q.day)) : (def.days ?? 1) > 1 ? `Day ${q.day + 1}` : '';
    const contest = [tr(shortName(q.contest)), round].filter(Boolean).join(' ');
    const fit = tr(STUDY_DESCRIPTIONS[studyFit(game.player, q)]);
    return `${year} ${contest} ${q.label} · ${tr(q.name)} (${q.score}) · ${tr(TOPIC_BY_ID[q.topic])} · ${fit}`;
  };
  const list = [...questions].reverse();
  return (
    <div class={s.notebook}>
      <details>
        <summary onKeyDown={e => { if (e.key === 'Enter') e.stopPropagation(); }}>
          {L(`補題題單（${list.length} 題）`, `Problem notebook (${list.length})`)}
        </summary>
        {!slots.length && <p>{L('排一格「補題」就能指定題目。', 'Schedule an Upsolve slot to pick a problem.')}</p>}
        <ul>{list.map(q => <li key={q.id}>{describe(q)}</li>)}</ul>
      </details>
      {slots.map(i => (
        <label key={i}>
          {L(`時段 ${i + 1} 補題`, `Slot ${i + 1} · Upsolve`)}
          <select value={game.upsolves?.[i] ?? ''} onKeyDown={e => e.stopPropagation()}
            onChange={e => dispatch({ type: 'study', slot: i, id: e.currentTarget.value })}>
            <option value="">{L('自由練習弱項', 'Practise a weak topic')}</option>
            {list.map(q => (
              <option key={q.id} value={q.id} disabled={used.includes(q.id) && game.upsolves?.[i] !== q.id}>{describe(q)}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

/** Why 公假 can't be asked this week ('asked' is covered by the outcome note). */
const BLOCKED: Record<LeaveBlock, [string, string]> = {
  busy: ['現在不能請公假', 'You can\'t ask for leave right now'],
  vacation: ['放假中', 'On break'],
  asked: ['這週已經請過了', 'Already asked this week'],
  camp: ['這週本來就不用上課', 'No school for you this week anyway'],
  burnout: ['先休息吧', 'Rest first'],
  favour: ['老師和家長的好感不夠', 'The teachers and parents do not back you enough'],
};

/** 請公假: the button, a gut feeling for the chance or why it can't be asked, and how it went. */
function Leave({ game }: { game: GameState }) {
  const { L } = useI18n();
  const asked = game.leave?.week === game.week ? game.leave : null;
  const chance = leaveChance(game);
  const block = leaveBlock(game);
  const note = asked
    ? asked.granted
      ? <span class="good">{L('公假准了！這週多了 2 個時段。', 'Leave granted! 2 more slots this week.')}</span>
      : <span class="bad">{L('公假沒有准，這週照常上課。', 'Leave refused: school as usual this week.')}</span>
    : block || chance === null ? <span class="muted">{L(...BLOCKED[block ?? 'busy'])}</span>
    : <span class="muted" title={L('越接近比賽越容易准', 'The closer a contest, the likelier')}>{L('感覺', 'Feels')}：{feeling(chance, L)}</span>;
  return (
    <div class={s.leave}>
      <Button command={{ type: 'leave' }} hint="P">{L('請公假', 'Ask for leave')}</Button>
      <span class="small" data-leave={asked ? (asked.granted ? 'granted' : 'denied') : chance === null ? 'off' : 'open'}>{note}</span>
    </div>
  );
}

/** The same slots as on the timetable, in one row right above the activities. */
function SlotRow({ times, plan, slot }: SlotProps) {
  const { L, tr, lang } = useI18n();
  /** Another number each time the slot is filled, so that its content is built anew and hops again. */
  const hop = (i: number) => (ui.picked?.slot === i ? ui.picked.n : 0);
  return (
    <div class={s.slots} style={{ '--n': String(times.length) }}>
      {times.map((t, i) => (
        <SlotButton key={i} index={i} activity={plan[i]} on={i === slot} class={cx(s.slot, i === slot && s.on, ui.gained.includes(i) && colours.gained)}>
          <span class={s.when}><Kbd>{i + 1}</Kbd> {L('週', '')}{DAY_NAMES[lang][t.day]} {clock(t.from)}</span>
          <span key={`icon${hop(i)}`} class={cx(s.picture, hop(i) > 0 && colours.hop)}><Icon id={plan[i]} /></span>
          <span key={`name${hop(i)}`} class={hop(i) ? colours.hop : ''}>{tr(ACTIVITIES[plan[i]])}</span>
        </SlotButton>
      ))}
    </div>
  );
}

function Footer({ slots }: { slots: number }) {
  const { L, tr } = useI18n();
  return (
    <div class={s.foot}>
      <label>
        {L('專注主題', 'Focus topic')}{' '}
        <select
          data-action="focus" value={ui.prefs.focus}
          onChange={(ev) => dispatch({ type: 'focus', topic: TOPICS[ev.currentTarget.selectedIndex].id })}
        >
          {TOPICS.map((t) => <option key={t.id} value={t.id}>{tr(t)}</option>)}
        </select>
      </label>
      <span class="muted small key-hint">
        <Kbd>1</Kbd>–<Kbd>{slots}</Kbd> {L('選時段　', 'slot  ')}
        {['←', '↑', '↓', '→'].map((k) => <Kbd key={k}>{k}</Kbd>)} {L('換活動', 'activity')}
      </span>
      <PrimaryButton command={{ type: 'next' }}>{L('過完這週', 'Play the week')}</PrimaryButton>
    </div>
  );
}
