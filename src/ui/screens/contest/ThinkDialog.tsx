import { useLayoutEffect, useRef } from 'preact/hooks';
import { BLIND_SPOT_MINUTES, REST_MINUTES, SIMPLIFY_FACTOR, SIMPLIFY_MINUTES, THINK_BUDGETS } from '../../../core/contestSession.ts';
import { fmtClock } from '../../../core/history.ts';
import type { LiveSession } from '../../../core/types.ts';
import { dispatch } from '../../commands.ts';
import { Button, Kbd } from '../../components/controls.tsx';
import { feeling } from '../../contest/labels.ts';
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
  const { v, goal, candidate, ready } = thinkingPlan(ui.contest, session, problem)!;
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

  const room = BLIND_SPOT_MINUTES - v.consecutiveMinutes;
  const blocked = room <= 0;
  const choices = [L('稍微想想', 'Briefly'), L('認真思考', 'Focus'), L('深入思考', 'Dig deeper'), 'All in'];
  const progress = goal.idea === 'close' ? L('快想通了', 'Almost there')
    : goal.idea === 'lead' ? L('有點方向', 'Found a lead')
    : goal.idea === 'search' ? L('還在摸索', 'Still exploring')
    : goal.p === null ? L('還沒想過', 'Not explored') : feeling(goal.p, L);
  const title = blocked && !candidate ? L('好像一直在繞圈子⋯⋯', 'I’m going in circles…')
    : ready ? (goal.idea === 'simplified' ? L('解法簡化好了！', 'Simpler solution ready!')
      : L('好像會了，要直接開始寫嗎？', 'I think I’ve got it. Start coding?'))
    : candidate ? L('有部分分解法了，要先寫嗎？', 'Found a partial solution. Code it first?')
    : goal.idea === 'close' ? L('好像快想通了！', 'Almost there!')
    : goal.idea === 'lead' ? L('有點方向了，再想一下？', 'I’ve got a lead. Keep going?')
    : goal.idea === 'search' ? L('還沒頭緒，要繼續嗎？', 'No clear idea yet. Keep going?')
    : L('這題要想多久？', 'How long should I think?');
  const summary = (info: typeof goal) => {
    const list = info.set.map(j => j + 1).join(', ');
    if (info.minutes === null) return L(`子題 ${list} · +${info.gain} 分`, `Subtask ${list} · +${info.gain} pts`);
    const m = Math.round(info.minutes);
    return L(`子題 ${list} · +${info.gain} 分 · 實作約 ${m} 分鐘`, `Subtask ${list} · +${info.gain} pts · ~${m} min to code`);
  };
  return (
    <dialog ref={dialog} class={s.dialog} aria-labelledby="thinking-title" onCancel={() => dispatch(cancel)}>
      <header><strong>{v.label} · {tr(v.name)}</strong><span>{L('剩餘', 'Left')} {fmtClock(left)}</span></header>
      <div class={s.body}>
        <div aria-live="polite">
          <h2 id="thinking-title">{title}</h2>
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
        {blocked ? <>
          <strong class="bad">{L(`連續想了 ${BLIND_SPOT_MINUTES} 分鐘，陷入盲點了。`, `Tunnel vision after ${BLIND_SPOT_MINUTES} minutes on this problem.`)}</strong>
          <div class="small">{L('先休息、讀別題、想別題或動手寫，再回來接著想。只切換畫面或子題沒用。', 'Rest, read or think about another problem, or start coding. Just switching pages or subtasks won’t help.')}</div>
          <Button command={{ type: 'contest', act: 'rest' }}>{L('休息、喝飲料', 'Break & a drink')} · {REST_MINUTES}′</Button>
        </> : ready ? goal.idea !== 'simplified' && goal.minutes !== null && room >= SIMPLIFY_MINUTES && (
          <Button command={{ type: 'contest', act: 'think', problem, budget: SIMPLIFY_MINUTES }}>
            {L(`再想 ${SIMPLIFY_MINUTES} 分鐘，簡化解法`, `Simplify it in ${SIMPLIFY_MINUTES} min`)} <Kbd>1</Kbd>
            <small>{L('實作時間', 'Coding time')} {Math.round(goal.minutes)}′ → {Math.round(goal.minutes * SIMPLIFY_FACTOR)}′</small>
          </Button>
        ) : <>
          <div class={s.goal}>
            <strong>{candidate ? L('繼續想原目標', 'Keep working towards') : L('目標', 'Goal')} · {progress}</strong>
            <div class="small">{summary(goal)}</div>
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
          <div class="small muted">
            {left <= room
              ? L('想到解法會提早停下。小心用光時間，記得留時間寫程式。', 'Stop early on a discovery. Leave enough time to code.')
              : L(`想到解法會提早停下。再連想 ${room} 分鐘就會陷入盲點。`, `Stop early on a discovery. Tunnel vision in ${room} more minutes on this problem.`)}
          </div>
        </>}
        <Button command={cancel} class="link" hint="Esc">{v.thoughtMinutes ? L('先換題，保留進度', 'Switch away and keep progress') : L('先不想', 'Cancel')}</Button>
      </div>
    </dialog>
  );
}
