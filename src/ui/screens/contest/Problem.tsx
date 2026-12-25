// One problem on the contest screen: as a row of the overview, or as its own page.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { canCode, readMinutes, stressChoices, untestableTargets } from '../../../core/contestSession.ts';
import type { Belief, LiveSession, Localize, ProblemView, ReadProblem } from '../../../core/types.ts';
import { TOPIC_BY_ID } from '../../../data/topics.ts';
import { Button } from '../../components/controls.tsx';
import { attemptText, debugText, shortAttempt } from '../../contest/labels.ts';
import {
  pickPreview, problemModel, type PickPreview, type ProblemModel, type ProblemStatusId, type SubtaskChip,
} from '../../contest/problem.ts';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import { ui } from '../../store.ts';
import s from './Problem.module.css';

const STATUS: Record<ProblemStatusId, [zh: string, en: string, cls: string]> = {
  unread: ['未讀', 'Unread', 'muted'],
  blind: ['陷入盲點', 'Stuck', 'bad'],
  thinking: ['思考中', 'Thinking', 'muted'],
  idea: ['有解法', 'Idea ready', 'good'],
  draft: ['待提交', 'Ready', ''],
  counterexample: ['找到反例', 'Failing case', 'bad'],
  full: ['滿分', 'Full', 'good'],
  hacked: ['唬爛', 'Hacked', 'muted'],
  stuck: ['卡住', 'Stuck', 'muted'],
  wa: ['WA', 'WA', 'bad'],
  tle: ['TLE', 'TLE', 'bad'],
  partial: ['部分分', 'Partial', ''],
  untouched: ['未開始', 'Not started', 'muted'],
};
function useStatus({ status, view }: ProblemModel) {
  const { L } = useI18n();
  const [zh, en, cls] = STATUS[status];
  return { text: L(zh, en) + (status === 'hacked' ? ` +${view.hack}` : ''), cls };
}

/** Topic guesses, each with a small bar. */
export function Beliefs({ view }: { view: ProblemView }) {
  const { L, tr } = useI18n();
  const guesses = view.belief.filter((b) => b.conf > 0.005).sort((a, b) => b.conf - a.conf).slice(0, 3);
  return (
    <div class={cx('small', s.beliefs)}>
      <span class="muted">{L('你的猜測', 'Your guess')}：</span>
      {guesses.map((b: Belief) => {
        const pct = `${Math.round(Math.min(1, b.conf) * 100)}%`;
        return <span key={b.id} class={s.guess}><span class={s.guessBar}><i style={{ width: pct }} /></span>{tr(TOPIC_BY_ID[b.id])} {pct}</span>;
      })}
      {!guesses.length && <span class="muted">{L('還看不出來', 'no idea yet')}</span>}
    </div>
  );
}

// ---------- subtasks ----------
const subtaskName = (j: number, L: Localize) => L(`子題 ${j + 1}`, `subtask ${j + 1}`);

function chipTitle(c: SubtaskChip, j: number, L: Localize) {
  const list = c.includes.map((k) => k + 1);
  const state = c.state === 'solved'
    ? L('已通過', 'solved')
    : c.retry
      ? L('上次卡住了；累積的想法會讓下次比較容易', 'stuck last time; the ideas you collected make the next try easier')
      : c.failed && L('卡住了', 'stuck');
  return [
    `${subtaskName(j, L)}: ${c.points}${L(' 分', ' pts')}`,
    list.length > 0 && L(`也會通過子題 ${list.join('、')}`, `also passes subtask${list.length > 1 ? 's' : ''} ${list.join(', ')}`),
    state,
    c.idea && (canCode(c.idea) ? L('已想到解法', 'Solution ready') : L('已保留思考進度', 'Thinking progress saved')),
    j < 10 && L(`鍵 ${(j + 1) % 10}`, `key ${(j + 1) % 10}`),
  ].filter(Boolean).join(L('；', '; '));
}

/** A subtask to tick. preview: how the click the mouse is about to make would change things. */
function Chip({ problem, j, chip: c, preview: p }: { problem: number; j: number; chip: SubtaskChip; preview: PickPreview | null }) {
  const { L } = useI18n();
  const cls = cx(
    s.chip, c.failed && s.failed, c.state && s[c.state], ui.gain?.problem === problem && ui.gain.solved.includes(j) && s.filling,
    p?.subtask === j && s.pointed, p?.included.includes(j) && s.included, p?.adds.includes(j) && s.adds, p?.drops.includes(j) && s.drops,
  );
  return (
    <Button command={{ type: 'contest', act: 'toggle', problem, subtask: j }} class={cls} title={chipTitle(c, j, L)} data-subtask={j} data-state={c.state ?? undefined}>
      {c.points}
      {c.idea && <span class={s.dots} aria-hidden="true">{canCode(c.idea) ? '💡' : '•'.repeat(c.idea === 'close' ? 3 : c.idea === 'lead' ? 2 : 1)}</span>}
      {!c.idea && c.failed && (c.dots ? <i class={s.dots}>{'•'.repeat(c.dots)}</i> : !c.retry && '✗')}
    </Button>
  );
}

/** Which solutions make this subtask easier. Points that came along with a harder subtask leave no solution to reuse. */
function ReuseHint({ chip }: { chip: SubtaskChip }) {
  const { L } = useI18n();
  return chip.reuse.map(({ from, ready }, n) => (
    <span key={from}>
      {n > 0 && ' · '}
      {ready
        ? <strong class="good">{L(`可沿用子題 ${from + 1} 的解法`, `Using solution ${from + 1}`)}</strong>
        : L(`先寫出子題 ${from + 1} 可降低難度`, `Solve subtask ${from + 1} directly to make this easier`)}
    </span>
  ));
}

/** What the main button would do goes above it, so the button keeps its size; then what a click on the subtask under the mouse makes of it. */
function PlanLine({ model: { main, view }, preview }: { model: ProblemModel; preview: PickPreview | null }) {
  const { L } = useI18n();
  return (
    <div class={cx(s.planLine, 'small')}>
      {main?.kind === 'pick' && <span class="muted">{L('先選要寫的子題', 'Pick subtasks to write')}</span>}
      {view.debug ? debugText(view.debug, L) : main?.info && attemptText(main.info, L)}
      {view.draft?.counterexample && <strong class="good"> · {L('有反例可除錯', 'Failing case available')}</strong>}
      {preview && <span class={s.planNext} data-preview> → {preview.info ? attemptText(preview.info, L) : L('不寫', 'nothing')}</span>}
    </div>
  );
}

// ---------- actions ----------
/** Key hints only on the problem the keyboard is on, to keep the table calm. */
function Actions({ model: { index: problem, main, focused, view, status }, session }: { model: ProblemModel; session: LiveSession }) {
  const { L } = useI18n();
  const hint = (key: string) => focused && key;
  const missing = untestableTargets(session.run, problem).map((j) => j + 1).join(', ');
  const labels = {
    read: <>📖 {L('讀題', 'Read')} <small>~{Math.round(readMinutes(session.run, problem))}′</small></>,
    pick: L('思考解法', 'Think'),
    think: L('思考解法', 'Think'),
    write: L('查看解法', 'Review solution'),
    rethink: L('繼續思考', 'Keep thinking'),
    submit: L('直接提交', 'Submit now'),
    repair: L('除錯', 'Debug'),
    debug: L('除錯重交', 'Debug & resubmit'),
    optimize: L('壓常', 'Optimize'),
  };
  const writing = ui.judging?.problem === problem && ui.judging.job === 'write' && ui.judging.phase === 'write';
  const title = !writing && main?.kind === 'rethink'
    ? L('接著上次的進度想', 'Resume from where you left off')
    : undefined;
  const label = main && (writing ? L('實作中...', 'Coding...')
    : status === 'blind' && main.kind !== 'pick' && main.kind !== 'write' ? L('查看進度', 'Check progress')
    : labels[main.kind]);
  return (
    <div class={s.actions}>
      {main && <Button command={main.command} class="primary" title={title} hint={!writing && hint('W')} aria-busy={writing || undefined}>{label}</Button>}
      {view.read && (
        <>
          {missing && <small class="bad">{L(`子題 ${missing} 缺少測資，無法對拍`, `Missing cases for subtask ${missing}. Testing unavailable.`)}</small>}
          {stressChoices(session.run, problem).length > 0 && (
            <Button command={{ type: 'contest', act: 'test', problem }} hint={hint('T')}>
              {view.status === 'wa' ? L('對拍找反例', 'Find a failing case') : L('對拍後提交', 'Test & submit')}
            </Button>
          )}
          {(!view.draft || view.status === 'wa') && (
            <Button command={{ type: 'contest', act: 'hack', problem }} hint={hint('⇧H')}>{L('唬爛', 'Hack it')}</Button>
          )}
        </>
      )}
    </div>
  );
}

const Tested = ({ view }: { view: ProblemView }) => {
  const { L } = useI18n();
  return view.tested ? <span class="tag">{L('已對拍', 'tested')}</span> : null;
};
const difficulty = (v: ReadProblem, L: Localize) => v.difficultyEst === null ? L('還沒想過', 'Not explored') : `≈${v.difficultyEst}`;

/** The model of problem `index`, and what the mouse is pointing at in it. */
function useProblem(session: LiveSession, index: number) {
  const [pointed, setPointed] = useState<number | null>(null);
  const model = problemModel(ui.contest, session, index);
  const preview = pointed === null ? null : pickPreview(ui.contest, session, index, pointed);
  /** For the element around the subtasks. Touching does not count as pointing. */
  const pointer = {
    onPointerOver: (ev: PointerEvent) => {
      const chip = ev.pointerType === 'mouse' && (ev.target as Element).closest<HTMLElement>('[data-subtask]');
      setPointed(chip ? Number(chip.dataset.subtask) : null);
    },
    onPointerLeave: () => setPointed(null),
  };
  const chips = model?.chips.map((c, j) => <Chip key={j} problem={index} j={j} chip={c} preview={preview} />) ?? [];
  return { model, preview, pointer, chips };
}

interface ProblemProps {
  session: LiveSession;
  index: number;
}

// ---------- in the overview ----------
export function ProblemRow({ session, index }: ProblemProps) {
  const { L, tr } = useI18n();
  const { model, preview, pointer, chips } = useProblem(session, index);
  const status = useStatus(model!);
  const { view: v, focused } = model!;
  const open = { type: 'contest', act: 'open', problem: index } as const;
  return (
    <tr class={cx(!v.read && s.unread, focused && s.focused)} data-problem={index} data-current={focused ? 'row' : undefined} {...pointer}>
      <td><strong>{v.label}</strong></td>
      <td class={s.name}>
        <Button command={open} class="link">{tr(v.name)}</Button>
        {/* For phones, which have no task list on the side. */}
        <Button command={open} class={s.detail}>{L('詳細資訊', 'Details')}</Button>
        {v.read ? (
          <>
            <Beliefs view={v} />
            <div class={s.chips}>{chips}<Tested view={v} /></div>
            <PlanLine model={model!} preview={preview} />
            {model!.chips.map((c, j) => c.reuse.length > 0 && (
              <div key={j} class="small muted" data-reuse={j}>{subtaskName(j, L)} · <ReuseHint chip={c} /></div>
            ))}
          </>
        ) : (
          <div class="muted small">{L('還沒讀題：子題、難度、類型都不知道', 'Not read yet: subtasks, difficulty and type unknown')}</div>
        )}
      </td>
      <td class={cx('num', !v.read && 'muted')}>{v.read ? difficulty(v, L) : '?'}</td>
      <td class={status.cls} title={v.stuck ? L('目前的子題都卡住了，但還能換個角度再想', 'Every open subtask is stuck for now, but you can still rethink them') : undefined}>{status.text}</td>
      <td class="num"><strong>{v.score}</strong></td>
      <td class={s.acts}><Actions model={model!} session={session} /></td>
    </tr>
  );
}

export function Overview({ session }: { session: LiveSession }) {
  const { L } = useI18n();
  return (
    <table class={s.problems}>
      <thead>
        <tr><th>#</th><th>{L('題目 / 子題', 'Problem / subtasks')}</th><th class="num">{L('估計難度', 'Est. diff.')}</th><th>{L('狀態', 'Status')}</th><th class="num">{L('得分', 'Score')}</th><th /></tr>
      </thead>
      <tbody>{session.run.problems.map((_, i) => <ProblemRow key={i} session={session} index={i} />)}</tbody>
    </table>
  );
}

// ---------- on its own page, laid out like a judge's ----------
export function ProblemPage({ session, index }: ProblemProps) {
  const { L, tr } = useI18n();
  const { model, preview, pointer, chips } = useProblem(session, index);
  const status = useStatus(model!);
  const { view: v } = model!;
  const page = (body: ComponentChildren) => (
    <div class={s.page} {...pointer}>
      <Button command={{ type: 'contest', act: 'overview' }} class={s.back}>‹ {L('返回總覽', 'Back to overview')}</Button>
      <div class={s.head} data-current="page"><h2>{v.label}. {tr(v.name)}</h2><span class={status.cls}>{status.text}</span><strong class={s.score}>{v.score}</strong></div>
      {v.read && v.limits
        ? <p><strong>{L('整題範圍', 'Overall limits')}</strong>　{tr(v.limits)}</p>
        : <div class={cx(s.paper, !v.read && s.sealed)} aria-hidden="true">{[92, 78, 85, 40].map((w) => <i key={w} style={{ width: `${w}%` }} />)}</div>}
      {body}
      <Actions model={model!} session={session} />
    </div>
  );
  if (!v.read) return page(<p class="muted">{L('還沒讀題：子題、難度、類型都不知道。', 'Not read yet: subtasks, difficulty and type unknown.')}</p>);
  const notes = {
    solved: L('已通過', 'solved'), pending: L('待修正', 'needs a fix'), picked: v.draft ? L('已寫完', 'written') : L('準備寫', 'picked'), covered: L('會一起通過', 'covered'),
  };
  return page(
    <>
      <p>{L('估計難度', 'Estimated difficulty')} <strong>{difficulty(v, L)}</strong> <Tested view={v} /></p>
      <Beliefs view={v} />
      <table class={s.subtasks}>
        <thead><tr><th>{L('子題', 'Subtask')}</th><th>{L('分數（點選要寫的）', 'Points (click to pick)')}</th><th>{v.limits ? L('限制與沿用', 'Limits & reuse') : L('涵蓋與沿用', 'Coverage & reuse')}</th><th>{L('實作預估', 'Coding effort')}</th></tr></thead>
        <tbody>
          {model!.chips.map((c, j) => {
            const list = c.includes.map((k) => k + 1);
            return (
              <tr key={j}>
                <td>{subtaskName(j, L)}</td>
                <td>{chips[j]}</td>
                <td class="muted">
                  {v.subtasks[j].rule && <div>{tr(v.subtasks[j].rule)}</div>}
                  {list.length > 0 && L(`包含子題 ${list.join('、')}`, `includes ${list.join(', ')}`)}
                  {c.reuse.length > 0 && <div class="small" data-reuse={j}><ReuseHint chip={c} /></div>}
                </td>
                <td>
                  {c.implemented ? L('已寫出', 'implemented') : c.state ? notes[c.state] : c.failed && L('卡住，可再想', 'can rethink')}
                  {c.solo && <div class="small muted" data-solo={j}>{shortAttempt(c.solo, L)}</div>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <PlanLine model={model!} preview={preview} />
    </>,
  );
}
