import type { Message as GameMessage } from '../../core/types.ts';
import { cx } from '../cx.ts';
import { useI18n } from '../i18n.ts';
import { artIcon } from '../pixel/icons.ts';
import s from './Message.module.css';
import { Icon } from './Pixel.tsx';

/** A text without the emoji it starts with, for next to a picture. */
export const withoutEmoji = (text: string) => text.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '');

/** A journal line. isNew: it is written in as you watch. */
export function Message({ message: m, isNew = false }: { message: GameMessage; isNew?: boolean }) {
  const { tr } = useI18n();
  const icon = artIcon(m.art);
  return (
    <div class={cx(s.msg, m.tone, isNew && s.new)}>
      {icon && <Icon id={icon} />}
      <span>{icon ? withoutEmoji(tr(m)) : tr(m)}</span>
    </div>
  );
}
