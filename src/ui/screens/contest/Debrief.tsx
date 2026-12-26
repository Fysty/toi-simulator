import { chosenLesson, lessonChoices, studyProblems, worked } from '../../../core/contest/debrief.ts';
import type { Session } from '../../../core/types.ts';
import { campTalk, classroomExample } from '../../../data/campTalk.ts';
import { TOPIC_BY_ID } from '../../../data/topics.ts';
import { Button } from '../../components/controls.tsx';
import { Pixel } from '../../components/Pixel.tsx';
import { useI18n } from '../../i18n.ts';
import { bust } from '../../pixel/gate.ts';
import { ui } from '../../store.ts';
import s from './Results.module.css';

const speaker = bust({ head: 'glasses', outfit: 'hoodie' }, 'happy');

export function Debrief({ session }: { session: Session }) {
  const { L, tr } = useI18n();
  const standalone = ui.preview && !ui.preview.weeklyPlan;
  if (standalone && !session.awaitingRound) return null;
  const first = session.dayGap ? session.days.length - 1 : 0;
  const days = session.days.slice(first);
  const count = days.reduce((n, _, i) => n + studyProblems(session, first + i).length, 0);
  const lesson = chosenLesson(session);
  const example = lesson && !lesson.teach && classroomExample(lesson.name);
  const words = campTalk(session);
  return (
    <>
      {lesson && words && (
        <section class={s.lesson}>
          <div class={s.talk}>
            <Pixel picture={speaker} class={s.speaker} />
            <div>
              <strong>{L('國手回來分享', 'A former team member visits')}</strong>
              <p>{tr(words)}</p>
            </div>
          </div>
          <strong>{L('模考講評', 'Mock discussion')}</strong>{' '}
          <small class="muted">{L('選一題，或直接繼續聽預選的題目。不占每週時段。', 'Choose one or continue with the suggested problem. No weekly slot needed.')}</small>
          <div class={s.picks}>
            {lessonChoices(session).map(({ problem, label, teach, name }) => (
              <Button key={label + teach} command={{ type: 'contest', act: 'lesson', problem, teach }}
                title={tr(name)} aria-pressed={lesson.problem === problem && lesson.teach === teach}>
                {teach ? L(`試講 ${label} 題`, `Explain ${label}`) : L(`聽 ${label} 題`, `Listen to ${label}`)}
              </Button>
            ))}
          </div>
          <p aria-live="polite">
            <b>{lesson.label} · {tr(lesson.name)}</b>　{lesson.teach
              ? L('把自己的做法講給同學聽，一起釐清實作和除錯的細節。', 'Explain your solution to a classmate and work through coding and debugging details.')
              : L(`跟著講師推一遍解法，練習${tr(TOPIC_BY_ID[lesson.topic])}。`, `Work through the solution with the instructor to practise ${tr(TOPIC_BY_ID[lesson.topic])}.`)}
            {example && ' ' + tr(example)}
          </p>
        </section>
      )}
      {!standalone && (days.some(worked) || count > 0) && (
        <p class="small">
          {days.some(worked) && <strong class="good">{L('累積了比賽經驗。', 'Gained contest experience.')} </strong>}
          {count > 0 && L(`${count} 題收進題單，以後排「補題」時可以選。`, `Saved ${count} ${count === 1 ? 'problem' : 'problems'} for a future Upsolve slot.`)}
        </p>
      )}
    </>
  );
}
