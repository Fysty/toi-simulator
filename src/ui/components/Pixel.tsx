import { cx } from '../cx.ts';
import type { Picture } from '../pixel/canvas.ts';
import { iconPicture } from '../pixel/icons.ts';

/** A pixel picture as SVG. */
export function Pixel({ picture, class: cls }: { picture: Picture; class?: string }) {
  const { w, h, paths, label } = picture;
  const aria = label ? ({ role: 'img', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const);
  return (
    <svg class={cx('px', cls)} viewBox={`0 0 ${w} ${h}`} shape-rendering="crispEdges" {...aria}>
      {paths.map(([fill, d]) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  );
}

export const Scene = ({ picture, class: cls }: { picture: Picture; class?: string }) => <Pixel picture={picture} class={cx('scene', cls)} />;

export function Icon({ id }: { id: string }) {
  const picture = iconPicture(id);
  return picture && <Pixel picture={picture} class="icon" />;
}
