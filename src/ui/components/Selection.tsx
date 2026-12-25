// The weighted scores of the TOI selection (複選 / 第二階段 / 決選), and the
// line that says how far you were from advancing.
import { selectionLines } from '../../core/history.ts';
import type { ContestId, FinalSummary, SelectionSummary } from '../../core/types.ts';
import { CONTESTS } from '../../data/contests.ts';
import { cx } from '../cx.ts';
import { useI18n } from '../i18n.ts';
import s from './Selection.module.css';

interface Outcome {
  score: number;
  gap: number | null;
  qualified: ContestId | null;
  cutoff?: number | null;
  selection?: SelectionSummary;
}

/** The big 「差 N 分晉級」 line. */
export function GapLine({ result: r }: { result: Outcome }) {
  const { L, tr } = useI18n();
  const sel = r.selection;
  if (r.qualified) {
    const next = tr(CONTESTS[r.qualified]);
    return (
      <div class="gap good">
        {sel?.stage === 'final'
          ? `🇹🇼 ${L(`入選國手！取得「${next}」資格`, `National team! You are going to the ${next}`)}`
          : `🎉 ${L(`晉級！取得「${next}」資格`, `Advanced to ${next}!`)}`}
      </div>
    );
  }
  if (sel?.stage === 'stage2') {
    return <div class="gap">{L('國手名單：APIO 之後的決選公布', 'The team is picked in the final selection after APIO')}</div>;
  }
  if (r.gap === null || r.gap <= 0) return null;
  if (sel) {
    const [gap, line, score] = [r.gap, sel.cutoff, sel.score].map((x) => x.toFixed(1));
    const final = sel.stage === 'final';
    return (
      <>
        <div class="gap bad">{final ? L(`差 ${gap} 分入選國手`, `${gap} short of the national team`) : L(`差 ${gap} 分晉級`, `${gap} short of advancing`)}</div>
        <div class="muted">
          {final
            ? L(`國手線 ${line} 分，你的決選成績 ${score} 分`, `Team line ${line}, your final score ${score}`)
            : L(`錄取線 ${line} 分，你的複選成績 ${score} 分`, `Line ${line}, your stage-1 score ${score}`)}
        </div>
      </>
    );
  }
  return (
    <>
      <div class="gap bad">{L(`差 ${r.gap} 分晉級`, `${r.gap} point${r.gap === 1 ? '' : 's'} short of advancing`)}</div>
      <div class="muted">{L(`晉級線 ${r.cutoff} 分，你拿了 ${r.score} 分`, `Cutoff ${r.cutoff}, you scored ${r.score}`)}</div>
    </>
  );
}

/** The formula lines and, for the 決選, the table of everyone. */
export function SelectionBlock({ selection: sel }: { selection: SelectionSummary | undefined }) {
  const { lang } = useI18n();
  if (!sel) return null;
  return (
    <div class={s.selection}>
      {selectionLines(sel, lang).map((x, i) => <div key={i} class={i === 0 ? s.main : 'muted'}>{x}</div>)}
      {sel.stage === 'final' && <FinalTable sel={sel} />}
    </div>
  );
}

/** The 決選: the 二階 cohort ranked, your row highlighted, a line under the team. */
function FinalTable({ sel }: { sel: FinalSummary }) {
  const { L } = useI18n();
  const { apio, topK } = sel;
  const heads = [L('複選', 'Stage 1'), L('二階模擬競試', 'Stage-2 mocks'), L('平時', 'Homework'), ...(apio ? ['APIO'] : []), L('第二階段', 'Stage 2'), L('決選', 'Final')];
  return (
    <>
      <table class={s.table}>
        <thead><tr><th class="num">#</th><th />{heads.map((h) => <th key={h} class="num">{h}</th>)}</tr></thead>
        <tbody>{sel.rows.map((x) => {
          const cells = [x.prelim, x.mockPct, x.daily, ...(apio ? [x.apioPct] : []), x.stage2].map((v) => v?.toFixed(1) ?? '—');
          return (
            <tr key={x.rank} class={cx(x.you && s.you, x.rank === topK && s.teamLine)}>
              <td class="num">{x.rank}</td>
              <td>{x.you ? L('你', 'You') : L('營隊同學', 'Camper')}{x.rank <= topK && ' 🇹🇼'}</td>
              {cells.map((v, i) => <td key={i} class="num">{v}</td>)}
              <td class="num"><strong>{x.final.toFixed(1)}</strong></td>
            </tr>
          );
        })}</tbody>
      </table>
      <p class="muted small">
        {L(
          `決選 = 複選 40% + 第二階段 60%；第二階段 = 模擬競試 ${apio ? '75% + 平時 15% + APIO 10%' : '80% + 平時 20%（沒有 APIO 成績）'}。各項先換算成 100 分。前 ${topK} 名入選國手；同分時滿分題數多者優先，再比四次模擬競試較穩定者。`,
          `Final = stage 1 40% + stage 2 60%; stage 2 = mocks ${apio ? '75% + homework 15% + APIO 10%' : '80% + homework 20% (no APIO result)'}. Every part is scaled to 100 first. The top ${topK} make the team; ties go to more full-score problems, then the steadier four mocks.`,
        )}
      </p>
    </>
  );
}
