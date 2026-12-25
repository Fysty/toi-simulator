import type { BackgroundId } from '../../core/types.ts';
import { BACKGROUNDS } from '../../data/backgrounds.ts';
import { setName } from '../commands.ts';
import { Button, Page, PrimaryButton } from '../components/controls.tsx';
import { Pixel, Scene } from '../components/Pixel.tsx';
import { cx } from '../cx.ts';
import { useI18n } from '../i18n.ts';
import { portrait, titleScene } from '../pixel/scenes.ts';
import { NAME_LENGTH } from '../prefs.ts';
import { ui } from '../store.ts';
import s from './Start.module.css';

/** Character creation. */
export function Start() {
  const { L, tr } = useI18n();
  const picked: BackgroundId = ui.prefs.bg ?? 'ordinary';
  return (
    <Page title={<h1>{L('TOI 模擬器：資訊選手之路', 'TOI Sim: Road to IOI')}</h1>}>
      <div class={cx('panel', s.start)}>
        <Scene class={s.title} picture={titleScene(L('黃昏的學校，頂樓的電腦教室還亮著', 'A school at dusk; the computer room upstairs is still lit'))} />
        <p>
          {L(
            '你是一個剛升上高一的台灣學生。接下來三年，你要在課業、生活和程式競賽之間取捨——區賽、全國賽、TOI 選訓營，最後也許能站上 IOI 的舞台。',
            'You are a Taiwanese student starting 10th grade. Over three years you will juggle school, life, and competitive programming: regional and national contests, the TOI selection camps, and maybe the IOI itself.',
          )}
        </p>
        <div class="row">
          <label>
            {L('名字', 'Name')}{' '}
            <input id="name" value={ui.prefs.name ?? L('小明', 'Ming')} maxLength={NAME_LENGTH} onInput={(ev) => setName(ev.currentTarget.value)} />
          </label>
          <label>
            {L('種子（可留空）', 'Seed (optional)')}{' '}
            <input id="seed" inputMode="numeric" size={12} value={ui.seed} onInput={(ev) => (ui.seed = ev.currentTarget.value)} />
          </label>
        </div>
        <h2>{L('你的背景', 'Your background')}</h2>
        <div class={s.backgrounds}>
          {BACKGROUNDS.map((b) => {
            const on = b.id === picked;
            return (
              <Button key={b.id} command={{ type: 'background', id: b.id }} class={cx(s.background, on && s.selected)} aria-pressed={on}>
                <Pixel picture={portrait(b.id, on ? 'happy' : 'normal')} />
                <span><strong>{tr(b)}</strong><span class={s.desc}>{tr(b.desc)}</span></span>
              </Button>
            );
          })}
        </div>
        <PrimaryButton command={{ type: 'start' }}>{L('開始高中生活', 'Start high school')}</PrimaryButton>
      </div>
    </Page>
  );
}
