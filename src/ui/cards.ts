// The moments big enough for an event card, by the `art` of their message.
import type { Text } from '../core/types.ts';

export const CARDS: Record<string, Text> = {
  toi_final: { zh: '📋 TOI 決選', en: '📋 TOI Final Selection' },
  burnout: { zh: '燃燒殆盡', en: 'Burned out' },
  cut: { zh: '名單上沒有你', en: 'Not on the list' },
  national_team: { zh: '國手！', en: 'You made the national team!' },
  training_invite: { zh: '培訓班的邀請', en: 'An invitation' },
  gsat: { zh: '學測放榜', en: 'GSAT results' },
  rank_up: { zh: '升上新稱號', en: 'New title' },
};
export const isCard = (art: string | undefined) => !!art && Object.hasOwn(CARDS, art);
