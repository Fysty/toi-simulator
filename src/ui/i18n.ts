import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { localizer } from '../core/history.ts';
import type { Lang } from '../core/types.ts';

export const LangContext = createContext<Lang>('zh');

/** lang, L(zh, en) and tr({ zh, en }) for the current language. */
export function useI18n() {
  const lang = useContext(LangContext);
  return { lang, ...localizer(lang) };
}
