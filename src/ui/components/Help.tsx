import { Fragment } from 'preact';
import { useI18n } from '../i18n.ts';
import { Button, Kbd } from './controls.tsx';
import s from './Help.module.css';

/** The shortcut list, in a corner over any screen. */
export function Help() {
  const { L } = useI18n();
  const sections: [title: string, rows: [keys: string[], what: string][]][] = [
    [L('全部畫面', 'Everywhere'), [
      [['↵'], L('主要按鈕（開始、過完這週、進入比賽、下一天、繼續、看結局）', 'Main button (start, play week, enter the contest, next day, continue, see the ending)')],
      [['L'], L('切換語言', 'Switch language')],
      [['?'], L('顯示 / 隱藏這個說明', 'Show / hide this help')],
    ]],
    [L('每週計畫', 'Weekly plan'), [
      [['1', '…', '6'], L('選第 N 個時段', 'Go to slot N')],
      [['←', '↑', '↓', '→'], L('換這個時段的活動', "Change the slot's activity")],
      [['⇧↑', '⇧↓'], L('換專注主題', 'Change the focus topic')],
      [['P'], L('請公假：這週多 2 個時段（要老師和家長答應）', 'Ask for leave: 2 more slots this week (if the teachers and parents agree)')],
      [['G'], L('Rating 折線圖', 'Rating graph')],
      [['R'], L('比賽路線圖：每場比賽的時間和條件', 'Roadmap: when each contest is and what it takes')],
      [['H'], L('📜 紀錄：回顧整輪遊戲（結局畫面也可以）', '📜 History: look back over the run (also on the ending screen)')],
    ]],
    [L('比賽中', 'During a contest'), [
      [['A', '…', 'K'], L('選題（用題號）', 'Pick a problem by its label')],
      [['↑', '↓'], L('上一題 / 下一題', 'Previous / next problem')],
      [['↵'], L('進入單題頁', 'Open its page')],
      [['Backspace'], L('回總覽', 'Back to the overview')],
      [['V'], L('切換總覽和單題頁', 'Switch between overview and problem page')],
      [['1', '…', '9'], L('勾選 / 取消第 N 個子題', 'Tick / untick subtask N')],
      [['1', '–', '4'], L('思考視窗內選擇時間上限', 'Pick a time limit in the thinking dialog')],
      [['S'], L('在原目標與簡化部分分解法之間切換', 'Switch between the original goal and simplifying a partial solution')],
      [['W'], L('讀題、思考、實作、提交或修正程式', 'Read, think, code, submit or fix')],
      [['T'], L('對拍', 'Stress-test')],
      [['O'], L('壓常 / 除錯重交', 'Optimize / debug & resubmit')],
      [['⇧H'], L('唬爛', 'Hack it')],
      [['⇧R'], L('讀完剩下的題目', 'Read the rest')],
      [['⇧B'], L('休息、喝飲料', 'Break & a drink')],
      [['Esc'], L('回總覽、取消選題', 'Back to overview, unpick the problem')],
    ]],
  ];
  return (
    <div class={s.help}>
      <div class={s.card}>
        <div class={s.head}>
          <strong>{L('快捷鍵', 'Keyboard shortcuts')}</strong>
          <Button command={{ type: 'help' }} title={L('關閉', 'Close')}>✕</Button>
        </div>
        <table>
          <tbody>
            {sections.map(([title, rows]) => (
              <Fragment key={title}>
                <tr><th colSpan={2}>{title}</th></tr>
                {rows.map(([keys, what]) => (
                  <tr key={keys.join()}><td>{keys.map((k, i) => <Fragment key={k}>{i > 0 && ' '}<Kbd>{k}</Kbd></Fragment>)}</td><td>{what}</td></tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
        <p class="muted small">{L('提早交卷和自動打完請用滑鼠點。', 'Ending early and auto-play are mouse-only.')}</p>
      </div>
    </div>
  );
}
