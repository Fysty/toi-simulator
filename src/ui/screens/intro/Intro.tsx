// The opening of a new game: registration day at the school gate, where a 學長 of
// the CS club explains how it goes. It can be skipped at any time.
import type { ComponentChildren } from 'preact';
import { ACTIVITIES, BOOK_REREAD_FACTOR } from '../../../core/activities.ts';
import { NERVES_FROM } from '../../../core/contest.ts';
import { CREDIT_FAIL_SCORE, GRADES_MOOD_FROM, MAKE_UP_WEEKS } from '../../../core/game.ts';
import { STRESS_LEARN_FROM } from '../../../core/learning.ts';
import type { ActivityId, GameState } from '../../../core/types.ts';
import { Button, PrimaryButton } from '../../components/controls.tsx';
import { StatRow } from '../../components/Meter.tsx';
import { Icon, Paths, Pixel } from '../../components/Pixel.tsx';
import { Roadmap } from '../../components/Roadmap.tsx';
import { cx } from '../../cx.ts';
import { useI18n } from '../../i18n.ts';
import { bust, gateScene } from '../../pixel/gate.ts';
import { lookOf } from '../../pixel/look.ts';
import { ui } from '../../store.ts';
import s from './Intro.module.css';
import { INTRO, type BoardId } from './lines.ts';

const GATE = gateScene();

export function Intro({ game }: { game: GameState }) {
  const { L, tr } = useI18n();
  const { step, at, guide } = ui.intro!;
  const { who, text, board, you } = INTRO[step];
  const talking = { clip: 'say', at } as const;
  return (
    <main class={s.intro}>
      <Gate dim={!!who} />
      <div class={s.skip}><Button command={{ type: 'introSkip' }} hint="Esc">{L('跳過教學', 'Skip')}</Button></div>
      <div class={s.stage}>
        {board && <div key={board} class={cx('panel', s.board)}><Board id={board} game={game} /></div>}
        {who && !board && (
          <div class={s.people} aria-hidden="true">
            <Pixel picture={bust(lookOf(game.player), you ? 'happy' : 'normal')} class={s.you} act={you && { clip: you, at }} />
            <Pixel picture={bust(guide, 'happy')} class={s.guide} act={talking} />
          </div>
        )}
      </div>
      <div class={cx('panel', s.dialog)}>
        {board && <Pixel picture={bust(guide, 'happy')} class={s.face} act={talking} />}
        <div class={s.words} aria-live="polite">
          {who && <strong class={s.name}>{L('資訊社學長', 'CS club senior')}</strong>}
          <p key={step} class={s.line}>{tr(text(game.player.name))}</p>
        </div>
        <PrimaryButton command={{ type: 'introNext' }}>{step === INTRO.length - 1 ? L('開始遊戲', 'Start playing') : L('繼續', 'Continue')}</PrimaryButton>
      </div>
    </main>
  );
}

/** The whole background: the gate, the clubs at their tables, and new students walking in. dim: somebody stands in front of it. */
function Gate({ dim }: { dim: boolean }) {
  const { L } = useI18n();
  const { w, h, back, walkers, clubs } = GATE;
  return (
    <svg class={cx(s.gate, dim && s.dim)} viewBox={`0 0 ${w} ${h}`} shape-rendering="crispEdges" preserveAspectRatio="xMidYMid slice" role="img" aria-label={L('校門口，好多社團在擺攤', 'The school gate, with many clubs at their tables')}>
      <Paths of={back} />
      <text class={s.banner} x={w / 2} y="29.4" text-anchor="middle">{L('歡迎新生', 'WELCOME')}</text>
      {walkers.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`}><g class={s.step} style={{ '--i': String(i % 3) }}><Paths of={p.picture} /></g></g>
      ))}
      {clubs.map((c, i) => (
        <g key={i} transform={`translate(${c.x} ${c.y})`}>
          <g class={s.step} style={{ '--i': String(i % 3) }}><Paths of={c.person} /></g>
          <Paths of={c.table} />
          <text class={s.club} x="20" y="42.8" text-anchor="middle">{L(c.name.zh, c.name.en)}</text>
        </g>
      ))}
    </svg>
  );
}

function Board({ id, game }: { id: BoardId; game: GameState }) {
  const { L } = useI18n();
  if (id === 'roadmap') return <><h2>{L('通往 IOI 的路', 'The road to the IOI')}</h2><Roadmap game={game} /></>;
  if (id === 'week') return <WeekBoard />;
  return <StatsBoard game={game} />;
}

function WeekBoard() {
  const { L, tr } = useI18n();
  const groups: [title: string, what: string, ids: ActivityId[]][] = [
    [L('練程式', 'Coding'), L(`新主題先讀書，同週再讀只剩 ${BOOK_REREAD_FACTOR * 100}% 效果。補題可選舊題或練弱項。`, `Read about new topics. Rereading that week gives ${BOOK_REREAD_FACTOR * 100}% of the gain. Upsolve a past problem or practise a weak topic.`), ['judge', 'book', 'virtual', 'upsolve', 'stresstest']],
    [L('資訊社社課', 'CS club'), L('輕鬆學一點，壓力↓、動力↑。', 'Learn a little at ease: stress ↓, motivation ↑.'), ['club']],
    [L('學校課業', 'School'), L('上課期間成績會慢慢往下掉，要花時間顧。', 'Grades slowly slip during the term, so give them some time.'), ['study', 'cram']],
    [L('休息', 'Rest'), L('睡覺補體力，打電動和打球減壓力。', 'Sleep restores energy; games and basketball lower stress.'), ['rest', 'games', 'sports']],
  ];
  return (
    <>
      <h2>{L('每週可以做的事', 'What a week can hold')}</h2>
      <dl class={s.rows}>
        {groups.map(([title, what, ids]) => (
          <Row key={title} title={title} what={what}>
            {ids.map((id) => <span key={id} class={s.activity}><Icon id={id} />{tr(ACTIVITIES[id])}</span>)}
          </Row>
        ))}
      </dl>
    </>
  );
}
const Row = ({ title, what, children }: { title: string; what: string; children: ComponentChildren }) => (
  <div><dt>{title}</dt><dd><div class={s.activities}>{children}</div><p>{what}</p></dd></div>
);

function StatsBoard({ game: { player: p } }: { game: GameState }) {
  const { L } = useI18n();
  const rows: [label: string, value: number, what: string][] = [
    [L('體力', 'Energy'), p.energy, L('不夠的話，活動做到一半就會睡著，白白浪費一個時段。', 'Without enough, you fall asleep halfway and the slot is wasted.')],
    [L('壓力', 'Stress'), p.stress, L(`超過 ${STRESS_LEARN_FROM} 練習效果變差，超過 ${NERVES_FROM} 比賽就會緊張；滿 100 就會崩潰，接下來兩週只能休息。`, `Above ${STRESS_LEARN_FROM} practice sticks less, and above ${NERVES_FROM} contests get nervy; at 100 you crash, and the next two weeks are rest only.`)],
    [L('動力', 'Motivation'), p.motivation, L('越高，練習的效果越好。', 'The higher, the more you get out of practice.')],
    [L('在校成績', 'Grades'), p.grades, L(`影響段考、學測和師長好感。低於 ${GRADES_MOOD_FROM}，上課週壓力增加，動力也比較難維持。期末考低於 ${CREDIT_FAIL_SCORE} 分要重補修，假期前 ${MAKE_UP_WEEKS} 週（不含集訓或比賽）只剩一半時段。`, `Grades affect exams, the GSAT and support from adults. Below ${GRADES_MOOD_FROM}, school weeks add stress and motivation is harder to sustain. A final below ${CREDIT_FAIL_SCORE} means make-up classes. You lose half the slots in the first ${MAKE_UP_WEEKS} break weeks outside camps and contests.`)],
    [L('老師好感', 'Teachers'), p.favour.teacher, L('老師和家長的好感夠高，就能請公假，那週多 2 個時段。', 'If teachers and parents back you, you can ask for leave: 2 more slots that week.')],
  ];
  return (
    <>
      <h2>{L('要照顧好的數值', 'Numbers to look after')}</h2>
      {rows.map(([label, value, what]) => <div key={label} class={s.stat}><StatRow label={label} value={value} /><p>{what}</p></div>)}
    </>
  );
}
