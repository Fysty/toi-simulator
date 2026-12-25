import { useLayoutEffect, useRef } from 'preact/hooks';
import { dispatch } from '../commands.ts';
import { useI18n } from '../i18n.ts';
import s from './About.module.css';
import { Button } from './controls.tsx';

const close = { type: 'about', open: false } as const;
/** Which build this page is running: what CI put in VITE_APP_VERSION. */
const version = import.meta.env.VITE_APP_VERSION || 'testing build';

/** About this site, over any screen. */
export function About() {
  const { L } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog class={s.about} ref={dialog} aria-labelledby="about-title" onCancel={() => dispatch(close)} onClick={(ev) => ev.target === ev.currentTarget && dispatch(close)}>
      <div class={s.body}>
        <div class={s.head}><h2 id="about-title">{L('關於', 'About')}</h2><Button command={close} hint="Esc">{L('關閉', 'Close')}</Button></div>
        <p>{L('版本', 'Version')}{L('：', ': ')}<span class={s.version}>{version}</span></p>
      </div>
    </dialog>
  );
}
