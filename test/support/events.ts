// For testing events, activities and hooks on their own, outside the week loop.

/** Has non-empty Chinese and English text. */
export const bilingual = (x) => typeof x?.zh === 'string' && x.zh.length > 0 && typeof x?.en === 'string' && x.en.length > 0;

/** The context an event's apply() gets. Collects say() output, like game.ts does. */
export function makeCtx(state, focus = 'dp') {
  const messages = [];
  return { rng: state.rng, focus, state, messages, say: (zh, en, tone) => messages.push({ zh, en, tone }) };
}
