// Topic beliefs: the player's noisy, improving guess at a problem's hidden
// topics (progress.ev / progress.belief).
import { TOPIC_IDS } from '../../data/topics.ts';
import { normal } from '../rng.ts';
import { sigmoid, round2 } from '../util.ts';
import { problemTopics } from './model.ts';
import { BELIEF_K, BELIEF_MID, BELIEF_SHOW, BELIEF_MAX } from './rules.ts';

export const trueWeights = (pr) => Object.fromEntries(problemTopics(pr).map((t) => [t.id, t.w]));

export function beliefList(ev) {
  const all = Object.entries(ev)
    .map(([id, e]) => ({ id, e, conf: round2(sigmoid(BELIEF_K * (e - BELIEF_MID))) }))
    .sort((a, b) => b.e - a.e || (a.id < b.id ? -1 : 1));
  const shown = all.filter((b) => b.conf >= BELIEF_SHOW).slice(0, BELIEF_MAX);
  return (shown.length ? shown : all.slice(0, 1)).map(({ id, conf }) => ({ id, conf }));
}

// First impression after reading the statement.
export function initBelief(run, i, rng) {
  if (!run.track) return;
  const st = run.progress[i];
  const tw = trueWeights(run.problems[i]);
  st.ev = {};
  for (const id of TOPIC_IDS) st.ev[id] = round2((tw[id] ? 0.8 + 2.2 * tw[id] : -0.5) + normal(rng, 0, 1.5));
  st.belief = beliefList(st.ev);
}

// Work on a problem teaches you what it is really about.
export function observe(run, i, q, rng) {
  const st = run.progress[i];
  st.obs = round2((st.obs ?? 0) + q);
  if (!run.track || !st.ev) return;
  const tw = trueWeights(run.problems[i]);
  for (const id of TOPIC_IDS) {
    st.ev[id] = round2((st.ev[id] ?? 0) + q * (tw[id] ? 0.4 + 1.2 * tw[id] : -0.5) + normal(rng, 0, 0.6 * q));
  }
  st.belief = beliefList(st.ev);
}
