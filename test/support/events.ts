// For testing events, activities and hooks on their own, outside the week loop.
import type { GameState, Message, Say, Text, TopicId } from '../../src/core/types.ts';

/** Has non-empty Chinese and English text. */
export const bilingual = (x: Partial<Text> | null | undefined) => typeof x?.zh === 'string' && x.zh.length > 0 && typeof x?.en === 'string' && x.en.length > 0;

/** The context an event's apply() gets. Collects say() output, like game.ts does. */
export function makeCtx(state: GameState, focus: TopicId = 'dp') {
  const messages: Message[] = [];
  const say: Say = (zh, en, tone) => messages.push({ zh, en, tone: tone! });
  return { rng: state.rng, focus, state, messages, say };
}
