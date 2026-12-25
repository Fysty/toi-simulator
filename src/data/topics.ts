// Algorithm topics. Skill scale is roughly 0–100:
//   ~20 = can do APCS level 3, ~45 = solid NHSPC contestant,
//   ~65 = TOI 2nd-stage camp, ~80+ = IOI medal territory.
// `prereq`: learning a topic far past its prerequisites is slow.
// `freq`: how often it appears as a problem's main topic.
// 實作 (implementation) is not a topic: it is a general skill, Player.impl,
// next to speed and debug (contest/model.ts has its effect).
import type { Topic, TopicId } from '../core/types.ts';

export const TOPICS: Topic[] = [
  { id: 'math', zh: '數學', en: 'Math', prereq: [], freq: 0.8 },
  { id: 'greedy', zh: '貪心', en: 'Greedy', prereq: [], freq: 1.0 },
  { id: 'adhoc', zh: '思維構造', en: 'Ad hoc / Constructive', prereq: ['math'], freq: 0.8 },
  { id: 'ds', zh: '資料結構', en: 'Data Structures', prereq: [], freq: 1.0 },
  { id: 'dp', zh: '動態規劃', en: 'Dynamic Programming', prereq: ['math'], freq: 1.1 },
  { id: 'graph', zh: '圖論', en: 'Graphs', prereq: ['ds'], freq: 1.0 },
  { id: 'string', zh: '字串', en: 'Strings', prereq: ['ds'], freq: 0.4 },
  { id: 'geometry', zh: '計算幾何', en: 'Geometry', prereq: ['math'], freq: 0.3 },
];

export const TOPIC_IDS = TOPICS.map((t) => t.id);
/**
 * Topics by id. Lookups also cover retired ids that old saves still hold
 * (problem topics, beliefs and focus 'impl' from before 實作 became a general
 * skill), so names in history and old sessions still show; TOPICS and
 * TOPIC_IDS never list them.
 */
export const LEGACY_TOPICS: Topic[] = [{ id: 'impl' as TopicId, zh: '實作', en: 'Implementation', prereq: [], freq: 0 }];
export const TOPIC_BY_ID = Object.fromEntries([...LEGACY_TOPICS, ...TOPICS].map((t) => [t.id, t])) as Record<TopicId, Topic>;
/** True for a current topic id (not a retired one like 'impl'). */
export const isTopicId = (id: unknown): id is TopicId => TOPIC_IDS.includes(id as TopicId);
