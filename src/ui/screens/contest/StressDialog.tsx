import { useLayoutEffect, useRef } from 'preact/hooks';
import { problemView, stressChoices } from '../../../core/contestSession.ts';
import { shapeRules } from '../../../core/contest/implementation.ts';
import type { LiveSession } from '../../../core/types.ts';
import { dispatch } from '../../commands.ts';
import { Button } from '../../components/controls.tsx';
import { useI18n } from '../../i18n.ts';
import s from './StressDialog.module.css';

const cancel = { type: 'contest', act: 'cancelTest' } as const;

export function StressDialog({ session, problem }: { session: LiveSession; problem: number }) {
  const { L, tr } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const v = problemView(session, problem)!;
  const rejected = v.status === 'wa';
  const { run } = session;
  const left = run.duration - run.t;
  return (
    <dialog class={s.dialog} ref={dialog} aria-labelledby="test-title" onCancel={() => dispatch(cancel)}>
      <h2 id="test-title">{v.label} · {rejected ? L('對拍找反例', 'Find a failing case') : L('對拍後提交', 'Test & submit')}</h2>
      <p class="small muted">
        {rejected && v.debug
          ? L('找到反例後，除錯', 'Debug with a failing case') +
            ` ${Math.round(v.debug.minutes)}′ → ${v.debug.repairMinutes}′ · ${Math.round(v.debug.p * 100)}% → ${Math.round(v.debug.withExample * 100)}%`
          : L('沒找到反例就自動提交。', 'Submit automatically if no failing case turns up.')}
      </p>
      {stressChoices(run, problem).map(({ scope, minutes, setup, execute, source, limit, shape, coverage, repairMinutes }) => {
        const quick = scope === 'quick';
        const reuse = source !== null && L(`可沿用子題 ${source + 1} 的解法`, `Can reuse subtask ${source + 1}`);
        const price = setup ? L(`建置 ${setup}′ ＋ 執行 ${execute}′`, `Setup ${setup}′ + run ${execute}′`) : L('沿用工具', 'Reuse tools');
        const restriction = shape === 'all' ? '' : shape === 'chain' ? L('只測鏈', 'Paths only') : tr(shapeRules[shape]);
        const targets = coverage && coverage.total > 1 && (quick
          ? L(`抽查 ${coverage.checked} 個子題`, `Sample ${coverage.checked} subtasks`)
          : L(`涵蓋 ${coverage.total} 個子題`, `Cover ${coverage.total} subtasks`));
        const detail = quick ? L(`最多 ${limit} 筆`, `Up to ${limit} cases`) : L('含邊界', 'Edge cases');
        const warning = minutes > left ? L('時間不足', 'Too late')
          : minutes + repairMinutes > left && L('測完來不及除錯', 'No time left to debug');
        return (
          <Button key={scope} command={{ type: 'contest', act: 'verify', problem, scope }} class={s.choice}>
            <strong>{quick ? L('簡單生', 'Quick') : L('認真生', 'Thorough')}</strong>
            <strong>{minutes}′</strong>
            <small>{[targets, detail, restriction, !quick && price].filter(Boolean).join(' · ')}</small>
            {reuse && <small>{reuse}</small>}
            {warning && <small class="bad">{warning}</small>}
          </Button>
        );
      })}
      <Button command={cancel} class="link" hint="Esc">{L('取消', 'Cancel')}</Button>
    </dialog>
  );
}
