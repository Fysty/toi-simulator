import { useEffect, useRef, useState } from 'preact/hooks';
import { clockNow, onTick, wantsStill } from '../clock.ts';
import { cx } from '../cx.ts';
import { actorPicture, MOOD_POSE, ORIGIN, poseAt, type Act, type Mood } from '../pixel/actor.ts';
import type { Picture } from '../pixel/canvas.ts';
import { iconPicture } from '../pixel/icons.ts';
import type { ActorAt, Stage } from '../pixel/stage.ts';

const Paths = ({ of }: { of: Picture }) => <>{of.paths.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}</>;

/** A pixel picture as SVG; one with the character in it moves. act: what the character is doing. */
export function Pixel({ picture, class: cls, act }: { picture: Picture | Stage; class?: string; act?: Act | null }) {
  const { w, h, label } = picture;
  const aria = label ? ({ role: 'img', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const);
  return (
    <svg class={cx('px', cls)} viewBox={`0 0 ${w} ${h}`} shape-rendering="crispEdges" {...aria}>
      {'actor' in picture ? (
        <><g><Paths of={picture.back} /></g><Actor {...picture.actor} act={act} /><g><Paths of={picture.front} /></g></>
      ) : <Paths of={picture} />}
    </svg>
  );
}

const poseNow = (mood: Mood, act?: Act | null) => (wantsStill() ? MOOD_POSE[mood] : poseAt(clockNow(), mood, act));

/** Only this part is drawn again as time goes by, and only when the pose is not the one on the page. */
function Actor({ x, y, look, mood, act }: ActorAt & { act?: Act | null }) {
  const [, redraw] = useState(0);
  const pose = poseNow(mood, act);
  const key = JSON.stringify(pose);
  const drawn = useRef(key);
  useEffect(() => void (drawn.current = key), [key]);
  useEffect(() => onTick(() => {
    if (JSON.stringify(poseNow(mood, act)) !== drawn.current) redraw((n) => n + 1);
  }), [mood, act]);
  return <g data-actor transform={`translate(${x - ORIGIN.x} ${y - ORIGIN.y})`}><Paths of={actorPicture(look, pose)} /></g>;
}

export const Scene = ({ picture, class: cls }: { picture: Picture | Stage; class?: string }) => <Pixel picture={picture} class={cx('scene', cls)} />;

export function Icon({ id }: { id: string }) {
  const picture = iconPicture(id);
  return picture && <Pixel picture={picture} class="icon" />;
}
