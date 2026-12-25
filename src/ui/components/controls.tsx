// Buttons and the header bar.
import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';
import { commandId, dispatch, isEnabled, type Command } from '../commands.ts';
import { useI18n } from '../i18n.ts';
import { ui } from '../store.ts';

export const Kbd = ({ children }: { children: ComponentChildren }) => <kbd>{children}</kbd>;

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'command'> & {
  command: Command;
  /** Shortcut shown after the label. */
  hint?: ComponentChildren;
};
/** A button that sends a command; disabled while the command is out of reach. */
export function Button({ command, hint, children, ...rest }: ButtonProps) {
  return (
    <button {...rest} data-action={commandId(command)} disabled={!isEnabled(command)} onClick={() => dispatch(command)}>
      {children}
      {hint && <Kbd>{hint}</Kbd>}
    </button>
  );
}

/** The one button that goes on: Enter presses it. */
export const PrimaryButton = ({ command, children }: { command: Command; children: ComponentChildren }) => (
  <Button command={command} class="primary" hint="↵">{children}</Button>
);

export function HistoryButton() {
  const { L } = useI18n();
  return <Button command={{ type: 'history' }} hint="H">📜 {L('紀錄', 'History')}</Button>;
}

/** Language, animation, shortcut help and About, in every header. */
export function Toggles() {
  const { lang, L } = useI18n();
  return (
    <>
      <Button command={{ type: 'lang' }} hint="L">{lang === 'zh' ? 'English' : '中文'}</Button>
      <Button command={{ type: 'anim' }} aria-pressed={ui.anim}>{L('動畫', 'Animation')}：{ui.anim ? L('開', 'on') : L('關', 'off')}</Button>
      <Button command={{ type: 'help' }} class="keyboard-only" title={L('快捷鍵', 'Keyboard shortcuts')}><Kbd>?</Kbd></Button>
      <Button command={{ type: 'about', open: true }}>{L('關於', 'About')}</Button>
    </>
  );
}

/** A page with a title bar: everything but the week and the live contest. */
export function Page({ title, actions, class: cls = '', children }: {
  title: ComponentChildren;
  actions?: ComponentChildren;
  class?: string;
  children: ComponentChildren;
}) {
  return (
    <div class={`page ${cls}`}>
      <header class="top">
        {title}
        <div class="row">{actions ?? <Toggles />}</div>
      </header>
      {children}
    </div>
  );
}
