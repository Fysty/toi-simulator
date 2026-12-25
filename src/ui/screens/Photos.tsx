import { useEffect, useRef, useState } from 'preact/hooks';
import type { Message, Player } from '../../core/types.ts';
import { weekRange } from '../calendarModel.ts';
import { withoutEmoji } from '../components/Message.tsx';
import { Still } from '../components/Pixel.tsx';
import { cx } from '../cx.ts';
import { useI18n } from '../i18n.ts';
import { picture } from '../pixel/scenes.ts';
import { ui } from '../store.ts';
import s from './Photos.module.css';

/** Big moments as photos. With animations on, each one falls onto the page when it is scrolled to. */
export function Photos({ moments, player }: { moments: { week: number; m: Message }[]; player: Player }) {
  const { tr } = useI18n();
  const list = useRef<HTMLOListElement>(null);
  // How long after now each photo that came into view falls; null: all of them are simply there.
  const [seen, setSeen] = useState<Record<number, number> | null>(() => (ui.anim && 'IntersectionObserver' in globalThis ? {} : null));
  useEffect(() => {
    if (!seen || !list.current) return;
    const photos = [...list.current.children];
    const observer = new IntersectionObserver((entries) => {
      const now = entries.filter((e) => e.isIntersecting).map((e) => e.target);
      for (const el of now) observer.unobserve(el);
      if (now.length) setSeen((old) => ({ ...old, ...Object.fromEntries(now.map((el, k) => [photos.indexOf(el), k * 140])) }));
    }, { threshold: 0.15 });
    for (const el of photos) observer.observe(el);
    return () => observer.disconnect();
    // Once: what has been seen stays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <ol class={s.photos} ref={list}>
      {moments.map(({ week, m }, i) => (
        <li key={i} class={seen ? (i in seen ? s.falling : s.waiting) : ''} style={{ '--tilt': `${((i * 37) % 7) - 3}deg`, '--late': `${seen?.[i] ?? 0}ms` }}>
          <div class={cx(s.photo, m.tone === 'bad' && s.sad)}>
            <Still picture={picture(m.art!, player)} />
            <time>{weekRange(week)}</time>
            <p>{withoutEmoji(tr(m))}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
