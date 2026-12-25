import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { clockNow, onTick, wantsStill } from '../clock.ts';
import { cx } from '../cx.ts';
import { actorPicture, MOOD_POSE, ORIGIN, poseAt, type Act } from '../pixel/actor.ts';
import type { Picture } from '../pixel/canvas.ts';
import { iconPicture } from '../pixel/icons.ts';
import { screenPicture, type Screen } from '../pixel/screen.ts';
import { SKY_FRAME_MS, skyPicture, type Sky } from '../pixel/sky.ts';
import type { ActorAt, Arrival, Stage } from '../pixel/stage.ts';
import { TITLE_FRAME_MS, titleClouds, titleLife, titleScene } from '../pixel/title.ts';
import { ui } from '../store.ts';
import s from './Pixel.module.css';

export const Paths = ({ of }: { of: Picture }) => <>{of.paths.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}</>;

/** A pixel picture as SVG; one with the character in it moves. act: what the character is doing. */
export function Pixel({ picture, class: cls, act }: { picture: Picture | Stage; class?: string; act?: Act | null }) {
  const { w, h, label } = picture;
  const aria = label ? ({ role: 'img', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const);
  return (
    <svg class={cx('px', cls)} viewBox={`0 0 ${w} ${h}`} shape-rendering="crispEdges" {...aria}>
      {'actor' in picture ? (
        <>
          <g><Paths of={picture.back} /></g>
          {picture.sky && <Weather sky={picture.sky} />}
          {picture.arrival?.how === 'slap' && <Arriving {...picture.arrival} />}
          <Actor {...picture.actor} act={act} item={picture.item} jumps={picture.arrival?.how === 'rise'}>
            {picture.arrival?.how === 'rise' && <Arriving {...picture.arrival} />}
            <g><Paths of={picture.front} /></g>
            {picture.screen && <Monitor screen={picture.screen} />}
          </Actor>
        </>
      ) : <Paths of={picture} />}
    </svg>
  );
}

/** Draw this component again whenever `now()` is no longer what it drew. */
function useClock<T>(now: () => T): T {
  const [, redraw] = useState(0);
  const value = now();
  const latest = useRef({ now, key: '' });
  useEffect(() => void (latest.current = { now, key: JSON.stringify(value) }));
  useEffect(() => onTick(() => {
    if (JSON.stringify(latest.current.now()) !== latest.current.key) redraw((n) => n + 1);
  }), []);
  return value;
}

/** Only this part is drawn again as time goes by. children: what is in front of the character. */
function Actor({ x, y, look, mood, habits, act, item, jumps, children }: ActorAt & Pick<Stage, 'item'> & { act?: Act | null; jumps: boolean; children: ComponentChildren }) {
  const pose = useClock(() => {
    const still = wantsStill();
    return poseAt(clockNow(), mood, still && !ui.anim ? null : act, habits, still);
  });
  const thing = item && item.id !== pose.prop && iconPicture(item.id);
  return (
    <>
      <g class={jumps ? s.jump : undefined}><g data-actor transform={`translate(${x - ORIGIN.x} ${y - ORIGIN.y})`}><Paths of={actorPicture(look, pose)} /></g></g>
      {children}
      {thing && <g transform={`translate(${item.x} ${item.y})`}><Paths of={thing} /></g>}
    </>
  );
}

const Arriving = ({ how, x, y, picture }: Arrival) => <g transform={`translate(${x} ${y})`}><g class={s[how]} data-arrival={how}><Paths of={picture} /></g></g>;

function Monitor({ screen }: { screen: Screen }) {
  const ms = useClock(() => (wantsStill() && !(ui.anim && ui.judging) ? 1000 : Math.floor((clockNow() - screen.since) / 40) * 40));
  return <g data-screen={screen.show} transform={`translate(${screen.x} ${screen.y})`}><Paths of={screenPicture(screen, Math.max(0, ms))} /></g>;
}

function Weather({ sky }: { sky: Sky }) {
  const frame = useClock(() => (wantsStill() ? 0 : Math.floor(clockNow() / SKY_FRAME_MS)));
  return <g data-sky={sky.weather} transform={`translate(${sky.x} ${sky.y})`}><Paths of={skyPicture(sky, frame)} /></g>;
}

export const Scene = ({ picture, class: cls, act }: { picture: Picture | Stage; class?: string; act?: Act | null }) => <Pixel picture={picture} act={act} class={cx('scene', cls)} />;

/** A picture with the character in it, as a photo: nothing moves. */
export function Still({ picture: { w, h, back, front, actor, arrival } }: { picture: Stage }) {
  return (
    <svg class="px" viewBox={`0 0 ${w} ${h}`} shape-rendering="crispEdges" aria-hidden="true">
      <Paths of={back} />
      <g transform={`translate(${actor.x - ORIGIN.x} ${actor.y - ORIGIN.y})`}><Paths of={actorPicture(actor.look, MOOD_POSE[actor.mood])} /></g>
      {arrival && <g transform={`translate(${arrival.x} ${arrival.y})`}><Paths of={arrival.picture} /></g>}
      <Paths of={front} />
    </svg>
  );
}

/** The school on the start screen. */
export function Title({ class: cls, label }: { class?: string; label: string }) {
  const { w, h, far, near } = titleScene();
  return (
    <svg class={cx('px scene', cls)} viewBox={`0 0 ${w} ${h}`} shape-rendering="crispEdges" role="img" aria-label={label}>
      <Paths of={far} />
      <Moving frames={titleClouds} />
      <g><Paths of={near} /></g>
      <Moving frames={titleLife} />
    </svg>
  );
}
function Moving({ frames }: { frames: (frame: number) => Picture }) {
  const frame = useClock(() => (wantsStill() ? 0 : Math.floor(clockNow() / TITLE_FRAME_MS)));
  return <g data-moving><Paths of={frames(frame)} /></g>;
}

export function Icon({ id }: { id: string }) {
  const picture = iconPicture(id);
  return picture && <Pixel picture={picture} class="icon" />;
}
