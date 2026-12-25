import { useLayoutEffect, useRef } from 'preact/hooks';
import { BLIND_SPOT_MINUTES, REST_MINUTES, THINK_BUDGETS } from '../../../core/contestSession.ts';
import { fmtClock } from '../../../core/history.ts';
import type { LiveSession } from '../../../core/types.ts';
import { dispatch } from '../../commands.ts';
import { Button, Kbd } from '../../components/controls.tsx';
import { codingHint, feeling } from '../../contest/labels.ts';
import { thinkingPlan, type ContestUi } from '../../contest/state.ts';
import { useI18n } from '../../i18n.ts';
import { ui } from '../../store.ts';
import { Beliefs } from './Problem.tsx';
import s from './ThinkDialog.module.css';

const cancel = { type: 'contest', act: 'cancelPlan' } as const;
type Thinking = NonNullable<ContestUi['thinking']>;

export function ThinkDialog({ session, thinking }: { session: LiveSession; thinking: Thinking }) {
  const { L, tr } = useI18n();
  const { problem, spent, previousEstimate } = thinking;
  const { v, goal, candidate, ready, target, canSwitch } = thinkingPlan(ui.contest, session, problem)!;
  const left = session.run.duration - session.run.t;
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    dialog.current?.querySelector<HTMLButtonElement>('[data-default]')?.focus();
  }, [left, ready]);

  const simplifying = target.idea === 'ready';
  const canThink = !ready || simplifying;
  const blocked = canThink && (simplifying ? v.simplifyingMinutes : v.consecutiveMinutes) >= BLIND_SPOT_MINUTES;
  const choices = [L('稍微想想', 'Briefly'), L('認真思考', 'Focus'), L('深入思考', 'Dig deeper'), 'All in'];
  const stage = simplifying ? target.simplification : goal.idea;
  const progress = stage === 'close' ? L('快想通了', 'Almost there')
    : stage === 'lead' ? L('有點方向', 'Found a lead')
    : stage === 'search' ? L('還在摸索', 'Still exploring')
    : simplifying ? '' : goal.p === null ? L('還沒想過', 'Not explored') : feeling(goal.p, L);
  const last = spent !== undefined ? session.run.events.at(-1) : undefined;
  const title = last?.idea === 'unchanged' ? L('沒想到更簡單的寫法。', 'No simpler way came to mind.')
    : last?.idea === 'simplified' ? L('解法簡化好了！', 'Simpler solution ready!')
    : blocked ? L('好像一直在繞圈子⋯⋯', 'I’m going in circles…')
    : simplifying && target.simplification ? L('還在想有沒有更簡單的寫法⋯⋯', 'Still looking for a simpler way to code it…')
    : ready ? L('好像會了，要直接開始寫嗎？', 'I think I’ve got it. Start coding?')
    : candidate ? L('有部分分解法了，要先寫嗎？', 'Found a partial solution. Code it first?')
    : goal.idea === 'close' ? L('好像快想通了！', 'Almost there!')
    : goal.idea === 'lead' ? L('有點方向了，再想一下？', 'I’ve got a lead. Keep going?')
    : goal.idea === 'search' ? L('還沒頭緒，要繼續嗎？', 'No clear idea yet. Keep going?')
    : L('這題要想多久？', 'How long should I think?');
  const summary = (info: typeof goal) => {
    const list = info.set.map(j => j + 1).join(', ');
    if (info.minutes === null) {
      const points = L(`子題 ${list} · +${info.gain} 分`, `Subtask ${list} · +${info.gain} pts`);
      return [points, codingHint(info, L)].filter(Boolean).join(' · ');
    }
    const m = Math.round(info.minutes);
    return L(`子題 ${list} · +${info.gain} 分 · 實作約 ${m} 分鐘`, `Subtask ${list} · +${info.gain} pts · ~${m} min to code`);
  };
  return (
    <dialog ref={dialog} class={s.dialog} aria-labelledby="thinking-title" onCancel={() => dispatch(cancel)}>
      <header><strong>{v.label} · {tr(v.name)}</strong><span>{L('剩餘', 'Left')} {fmtClock(left)}</span></header>
      <div class={s.body}>
        <div aria-live="polite">
          <h2 id="thinking-title">{title}</h2>
          {last?.inspiration && <strong class="good">{last.inspiration === 'ready'
            ? L('等一下，連滿分解也想到了！', 'Wait, I’ve got the full solution too!')
            : L('想著怎麼寫，滿分解也有了新線索！', 'That gave me a lead on the full solution!')}</strong>}
          <div class="small muted">
            {spent !== undefined && L(`這次想了 ${spent} 分鐘 · `, `${spent} min spent · `)}
            {L(`本題共想了 ${v.thoughtMinutes ?? 0} 分鐘`, `${v.thoughtMinutes ?? 0} min on this problem`)}
          </div>
          <div class={s.estimate}>
            <span>{L('估計難度', 'Est. difficulty')} <b>{previousEstimate !== undefined && previousEstimate !== v.difficultyEst && `${previousEstimate} → `}{v.difficultyEst ?? L('還沒想過', 'Not explored')}</b></span>
            <Beliefs view={v} />
          </div>
        </div>
        {candidate && <>
          <Button class="primary" command={{ type: 'contest', act: 'write', problem }} data-default="true">
            {L('開始實作', 'Start coding')} <Kbd>W</Kbd>
            <small>{summary(candidate)}</small>
          </Button>
          {candidate.minutes !== null && candidate.minutes > left && <strong class="small bad">{L('照目前的估計，可能寫不完。', 'You may run out of time while coding.')}</strong>}
        </>}
        {canSwitch && (
          <div class={s.aim} role="group" aria-label={L('思考目標', 'Thinking goal')}>
            <Button command={{ type: 'contest', act: 'aim', problem, simplify: false }} aria-pressed={!simplifying} hint={simplifying && 'S'}>
              {L('繼續想原目標', 'Keep working on the goal')}
            </Button>
            <Button command={{ type: 'contest', act: 'aim', problem, simplify: true }} aria-pressed={simplifying} hint={!simplifying && 'S'}>
              {L('簡化部分分解法', 'Simplify the partial solution')}
            </Button>
          </div>
        )}
        {blocked ? <>
          <strong class="bad">{simplifying ? L('想實作時陷入盲點了。', 'Tunnel vision while planning the code.') : L('想解法時陷入盲點了。', 'Tunnel vision while looking for a solution.')}</strong>
          <Button command={{ type: 'contest', act: 'rest' }}>{L('休息、喝飲料', 'Break & a drink')} · {REST_MINUTES}′</Button>
        </> : canThink && <>
          <div class={s.goal}>
            <strong>{simplifying ? L('簡化解法', 'Simplify the solution') : L('目標', 'Goal')}{progress && ` · ${progress}`}</strong>
            <div class="small">{simplifying ? L('有機會減少實作時間', 'May reduce coding time') : summary(goal)}</div>
          </div>
          <div class={s.choices}>
            {THINK_BUDGETS.map((budget, k) => (
              <Button key={budget} command={{ type: 'contest', act: 'think', problem, budget }}
                class={!candidate && budget === 15 ? 'primary' : ''} data-default={!candidate && budget === 15 || undefined}>
                <span><Kbd>{k + 1}</Kbd> {choices[k]}</span>
                <small>{budget === 'all' ? L('想到底', 'Keep going') : L(`最多 ${budget} 分鐘`, `Up to ${budget} min`)}</small>
              </Button>
            ))}
          </div>
        </>}
        <Button command={cancel} class="link" hint="Esc">{v.thoughtMinutes ? L('先換題，保留進度', 'Switch away and keep progress') : L('先不想', 'Cancel')}</Button>
      </div>
    </dialog>
  );
}
