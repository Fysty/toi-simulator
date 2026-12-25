// A contest day being played, laid out like a judge.
import { ThinkDialog } from './ThinkDialog.tsx';
import { StressDialog } from './StressDialog.tsx';
import { BLIND_SPOT_MINUTES, currentScore, FINAL_WINDOW, problemView, readMinutes, roundGap } from '../../../core/contestSession.ts';
import { fmtClock, formatEvent } from '../../../core/history.ts';
import type { GameState, LiveSession, Run, RunEvent } from '../../../core/types.ts';
import { CONTESTS } from '../../../data/contests.ts';
import { Button, Kbd, Toggles } from '../../components/controls.tsx';
import { Count } from '../../components/Count.tsx';
import { Bar } from '../../components/Meter.tsx';
import { Scene } from '../../components/Pixel.tsx';
import { roundLabel } from '../../contest/labels.ts';
import { focusedProblem, openProblem } from '../../contest/state.ts';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import { withRegion } from '../../region.ts';
import { contestScene, type ContestMood } from '../../pixel/scenes.ts';
import { lookOf } from '../../pixel/look.ts';
import { contestHabits } from '../../pixel/clips.ts';
import type { ScreenShow } from '../../pixel/screen.ts';
import { ui } from '../../store.ts';
import s from './Live.module.css';
import { Overview, ProblemPage } from './Problem.tsx';

const VERDICTS = new Set<RunEvent['kind']>(['think', 'ac', 'wa', 'tle', 'hack', 'draft', 'repair', 'test', 'stuck', 'debugfail', 'optfail', 'blocked', 'timeout']);
/** Nothing was submitted, and there is work left. */
const UNSENT = new Set<RunEvent['kind']>(['think', 'draft', 'repair', 'test']);
const lastVerdict = (run: Run) => run.events.findLast((e) => VERDICTS.has(e.kind));

/** The contest hall: the character works, waits for the judge and takes the verdict. */
function Hall({ game, session }: { game: GameState; session: LiveSession }) {
  const { run } = session;
  const { judging, act } = ui;
  const left = Math.max(0, run.duration - run.t);
  const nerves = left <= FINAL_WINDOW ? 'final' : run.me.stress > 70 ? 'worried' : 'calm';
  const e = lastVerdict(run);
  // The last verdict stays on the face until something else happens.
  const kind = !judging && e && run.t - e.t < 1 ? e.kind : null;
  const mood: ContestMood = kind === 'ac' ? 'ac' : kind === 'wa' || kind === 'tle' ? 'wa' : nerves;
  const show: ScreenShow | null = judging ? (judging.job === 'test' && judging.phase === 'write' ? 'test' : judging.phase) : kind === 'tle' ? 'tle' : act?.clip === 'type' ? 'test' : null;
  return (
    <div class={cx(s.hall, (judging || ui.reacting) && s.pinned)}>
      <Scene
        picture={contestScene(session.contestId, {
          look: lookOf(game.player), mood, left: left / run.duration, habits: kind && !UNSENT.has(kind) ? [] : contestHabits(nerves),
          screen: show && { show, since: judging?.since ?? act?.at ?? 0 },
        })}
        act={act}
      />
    </div>
  );
}

/** ended: the time is up, and the player is having a last look. */
export function Live({ game, session, ended }: { game: GameState; session: LiveSession; ended: boolean }) {
  const { L } = useI18n();
  const { run } = session;
  const left = Math.max(0, run.duration - run.t);
  const over = ended && !(ui.anim && ui.reacting); // the reaction to the last verdict comes first
  const open = openProblem(ui.contest, session);
  return (
    <div class={cx(s.judge, left <= FINAL_WINDOW && s.finalMinutes, ui.bell && s.bell)}>
      {ui.contest.thinking && <ThinkDialog session={session} thinking={ui.contest.thinking} />}
      {ui.contest.testing !== null && <StressDialog session={session} problem={ui.contest.testing} />}
      <Header game={game} session={session} />
      <TimeBar run={run} />
      <Side session={session} />
      <main class={s.main}>
        <Verdict run={run} ended={over} />
        <section class={cx('panel', s.work)}>
          {open === null ? <Overview session={session} /> : <ProblemPage key={open} session={session} index={open} />}
          <Rules />
          <KeyLine run={run} onPage={open !== null} />
        </section>
        <section class={cx('panel', s.submissions)}><h2>{L('評測紀錄', 'Submissions')}</h2><Log run={run} open={open} /></section>
        <Hall game={game} session={session} />
      </main>
    </div>
  );
}

function Header({ game, session }: { game: GameState; session: LiveSession }) {
  const { L, tr } = useI18n();
  const def = CONTESTS[session.contestId];
  const prev = session.days.map((d, i) => `${roundLabel(def, i, L)}: ${d.run.score}`).join(' · ');
  return (
    <header class={cx('top', s.top)}>
      <div>
        <h1>{tr(withRegion(def, def.id, game, true))}</h1>
        <span>{session.apio && L(`主辦地 · ${session.apio.host.zh}`, `Hosted by ${session.apio.host.en}`)}
          {session.nDays > 1 && `${roundLabel(def, session.day, L)} / ${session.nDays}`}{prev && `　${prev}`}</span>
      </div>
      <div class="row"><span>{L('考生', 'Contestant')} <strong>{game.player.name}</strong></span><Toggles /></div>
    </header>
  );
}

/** Time used so far; the hatched end is the last 15 minutes. */
function TimeBar({ run }: { run: Run }) {
  const { L } = useI18n();
  const passed = Math.min(100, (run.t / run.duration) * 100);
  return (
    <div class={s.timeBar} role="progressbar" aria-label={L('已過時間', 'Time used')} aria-valuenow={Math.round(passed)}>
      <i style={{ width: `${passed.toFixed(1)}%` }} />
      <b style={{ width: `${((FINAL_WINDOW / run.duration) * 100).toFixed(1)}%` }} />
    </div>
  );
}

// ---------- the side: time, score, problems, actions ----------
function Side({ session }: { session: LiveSession }) {
  const { L } = useI18n();
  const { run } = session;
  const left = run.duration - run.t;
  const final = left <= FINAL_WINDOW;
  const stress = Math.round(run.me.stress);
  const score = currentScore(session);
  const { gain } = ui;
  const unread = run.progress.filter((p) => !p.read).length;
  const endLabel = session.day + 1 >= session.nDays
    ? L('提早交卷', 'End contest early')
    : roundGap(CONTESTS[session.contestId]) > 0 ? L('結束這一場', 'End this round') : L('結束今天', 'End this day');
  return (
    <aside class={s.side}>
      <div class={s.info}>
        <div class={cx(s.clock, final && s.final)}><small>{L('剩餘時間', 'Time left')}</small>{fmtClock(Math.max(0, left))}</div>
        <p class={cx('small', final ? 'bad' : 'muted')}>
          {final
            ? L('最後 15 分鐘：沒有上傳間隔限制', 'Final 15 min: no submission interval')
            : L(`已過 ${fmtClock(run.t)}，共 ${fmtClock(run.duration)}`, `${fmtClock(run.t)} of ${fmtClock(run.duration)} used`)}
        </p>
        <div class={s.line}><span>{L('總分', 'Score')}</span><span><strong class={cx(s.score, gain && s.scored)}><Count value={score} from={gain ? score - gain.points : undefined} /></strong> / {session.maxScore}{gain && <b class={s.gain} aria-hidden="true">+{gain.points}</b>}</span></div>
        <div class={s.line}><span>{L('緊張度', 'Nerves')}</span><Bar value={stress} warn={run.me.stress > 70} /><span>{stress}</span></div>
      </div>
      <Tasks session={session} />
      <div class={s.acts}>
        <Button command={{ type: 'contest', act: 'read' }} hint="⇧R">
          📖 {unread === run.problems.length ? L('先把所有題目讀完', 'Read all problems') : L('讀完剩下的題目', 'Read the rest')} <small>~{Math.round(readMinutes(run))}′</small>
        </Button>
        <Button command={{ type: 'contest', act: 'rest' }} hint="⇧B">🧋 {L('休息、喝飲料', 'Break & a drink')} <small>~8′</small></Button>
      </div>
      <div class={cx(s.acts, s.leave)}>
        <Button command={{ type: 'contest', act: 'end' }}>{endLabel}</Button>
        <Button command={{ type: 'contest', act: 'auto' }} title={L('輪流想各題，每次最多 15 分鐘，有解就寫，不對拍、不唬爛。', 'Rotate through problems, think up to 15 minutes at a time, then code. No testing or hacking.')}>{L('自動打完這場', 'Auto-play this contest')}</Button>
      </div>
    </aside>
  );
}

/** The judge's task list: always visible, shows only what you know. */
function Tasks({ session }: { session: LiveSession }) {
  const { L, tr } = useI18n();
  const open = openProblem(ui.contest, session);
  const focus = focusedProblem(ui.contest, session);
  return (
    <nav class={s.tasks}>
      <Button command={{ type: 'contest', act: 'overview' }} class={cx(s.task, s.overview, open === null && s.open)} hint={open !== null && 'Backspace'}>
        <b>≡</b><span class={s.name}>{L('總覽', 'Overview')}</span>
      </Button>
      {session.run.problems.map((_, i) => {
        const v = problemView(session, i)!;
        return (
          <Button key={i} command={{ type: 'contest', act: 'open', problem: i }} class={cx(s.task, open === i && s.open, focus === i && s.focused)} data-current={focus === i ? 'nav' : undefined}>
            <b>{v.label}</b>
            <span class={s.name}>{tr(v.name)}</span>
            <span class={s.taskScore}>{v.read && v.score}</span>
            <span class={s.boxes}>
              {v.read ? v.subtasks.map((x, j) => <i key={j} class={cx(x.solved ? s.solved : x.failed && s.failed, ui.gain?.problem === i && ui.gain.solved.includes(j) && s.filling)} />) : <small>{L('未讀', 'unread')}</small>}
            </span>
          </Button>
        );
      })}
    </nav>
  );
}

// ---------- the main part ----------
/**
 * What is going on (writing, 「評測中…」), then the verdict. The strip is always
 * there, so nothing moves when a verdict comes in, and it turns into the way out
 * when the time is up.
 */
function Verdict({ run, ended }: { run: Run; ended: boolean }) {
  const { L, tr } = useI18n();
  const { judging } = ui;
  if (judging) {
    const what = judging.phase === 'judge' ? L('評測中⋯⋯', 'Judging...') : {
      write: L('寫程式中⋯⋯', 'Writing code...'), debug: L('除錯中⋯⋯', 'Debugging...'), test: L('對拍中⋯⋯', 'Stress-testing...'), submit: '',
      optimize: L('壓常中⋯⋯', 'Optimizing...'), hack: L('唬爛中⋯⋯', 'Hacking something together...'),
    }[judging.job];
    return (
      <div class={cx(s.verdict, s.none, s.busy)} role="status">
        <span>{what}</span>
        {judging.phase === 'judge' && <span class={s.lights} aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ '--i': String(i) }} />)}</span>}
        <small class="muted">{L('按任意鍵或點一下跳過', 'Press any key or click to skip')}</small>
      </div>
    );
  }
  const e = lastVerdict(run);
  const { text, cls } = e ? formatEvent(e, run.problems, L, tr) : { text: L('還沒有送出任何程式', 'Nothing submitted yet'), cls: s.none };
  return (
    <div class={cx(s.verdict, cls, ended && s.ended)} role="status">
      {ended && <strong class={s.timeOver}>{run.t >= run.duration ? 'TIME OVER!' : L('比賽結束！', 'All done!')}</strong>}
      <span class={s.outcome}>{text}</span>
      {ended && <Button command={{ type: 'contest', act: 'results' }} class={s.toResults} hint="↵">{L('查看結果', 'See the results')} <b>➜</b></Button>}
    </div>
  );
}

/** Newest first. open: the problem page on screen; the other problems' lines step back. */
function Log({ run, open }: { run: Run; open: number | null }) {
  const { L, tr } = useI18n();
  return (
    <div class={cx('timeline', s.log)}>
      {run.events.map((e, i) => {
        const { text, cls } = formatEvent(e, run.problems, L, tr);
        const [time, ...rest] = text.split(' ');
        const elsewhere = open !== null && e.problem !== undefined && e.problem !== open;
        return <div key={i} class={cx(cls, elsewhere && s.elsewhere)}><time>{time}</time><span>{rest.join(' ')}</span></div>;
      }).reverse()}
      {!run.events.length && <div class={cx('muted', s.empty)}>{L('比賽開始！先決定要讀哪一題。', 'The contest begins! Pick a problem to read.')}</div>}
    </div>
  );
}

function Rules() {
  const { L } = useI18n();
  return (
    <details class={s.rules}>
      <summary>{L('怎麼玩', 'How it works')}</summary>
      <p>
        {L(
          `讀題後勾選子題，最後一個是滿分解，淺色標示一起通過的子題。選擇最多想多久，想到解法會提早停下，也可能先想到部分分解法。換題會保留進度，圓點越多越接近想通，💡 表示可以寫了。想過才會顯示估計難度和實作時間。同題連想 ${BLIND_SPOT_MINUTES} 分鐘會陷入盲點，先休息或做點別的事再回來。記得留時間寫程式，寫完可直接提交或先對拍。WA 也能對拍，找到反例更容易除錯。TLE 要靠壓常。讀過的題目可以唬爛搶部分分，之後就不能再認真寫這題了。`,
          `Read a problem and pick subtasks. The last is the full solution. Lighter marks show what it covers. Set a time limit for thinking. You stop early on a breakthrough, including a partial solution. Switching problems keeps your progress. More dots mean you are getting closer. A 💡 means you can code. Thinking reveals estimated difficulty and coding time. After ${BLIND_SPOT_MINUTES} minutes of consecutive thinking on one problem, take a break or do other work to clear tunnel vision. Leave time to code, then submit or test. You can also test after WA. Finding a failing case helps debugging. Optimize after TLE. Hacking a read problem for partial credit ends all work on it.`,
        )}
      </p>
    </details>
  );
}

/** The most used keys, under the problems. */
function KeyLine({ run, onPage }: { run: Run; onPage: boolean }) {
  const { L } = useI18n();
  const range = (a: string, b: string) => <><Kbd>{a}</Kbd>–<Kbd>{b}</Kbd></>;
  return (
    <p class={cx('key-hint muted small', s.keys)}>
      <span>{range(run.problems[0].label, run.problems.at(-1)!.label)} {L('選題', 'pick a problem')}</span>
      <span>{onPage ? <><Kbd>Backspace</Kbd> {L('回總覽', 'overview')}</> : <><Kbd>↵</Kbd> {L('進入單題', 'open it')}</>}</span>
      <span>{range('1', '9')} {L('選子題', 'tick subtasks')}</span>
      <span><Kbd>W</Kbd> {L('讀題、思考、實作', 'read / think / code')}</span>
      <span><Kbd>T</Kbd> {L('對拍', 'stress-test')}</span>
      <span><Kbd>?</Kbd> {L('全部快捷鍵', 'all shortcuts')}</span>
    </p>
  );
}
