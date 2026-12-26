import { TOPIC_IDS } from '../data/topics.ts';
import { learn, grow, weakestTopic, averageSkill } from './learning.ts';
import { addFavour } from './parents.ts';
import { upsolveFromNotebook } from './upsolve.ts';
import { normal, pick } from './rng.ts';
import type { Activity, ActivityId, Ctx, Player } from './types.ts';

export const BOOK_INTRO_LIMIT = 15;
export const BOOK_REREAD_FACTOR = 0.25;

/** A week has one focus topic. Count successful readings of that topic. */
export const bookBase = (s: number, repeat = false) =>
  (s < BOOK_INTRO_LIMIT ? 8 : s < 45 ? 3 : 2) * (repeat ? BOOK_REREAD_FACTOR : 1);

/** Online ratings the CS teacher notices the first time you reach them (teacher 好感 +RATING_FAVOUR each). */
export const RATING_MILESTONES = [1400, 1700, 2000] as const;
export const RATING_FAVOUR = 3;

// Weekly activities. Each fills one time slot.
// energy/stress/motivation are flat deltas; apply() does the rest.
// ctx = { rng, focus, say }
export const ACTIVITIES: Record<ActivityId, Activity> = {
  judge: {
    zh: '刷題',
    en: 'Grind problems',
    desc: {
      zh: '在 ZeroJudge、TIOJ 上寫專題題目。專注主題↑↑，手速、除錯、實作只有一點點。壓力↑',
      en: 'Solve problems on online judges. Focus topic ↑↑, speed, debugging and implementation only a little. Stress ↑',
    },
    energy: -12,
    stress: 6,
    apply(p, c) {
      learn(p, c.focus, 4);
      grow(p, 'speed', 0.15);
      grow(p, 'debug', 0.1);
      grow(p, 'impl', 0.15);
    },
  },
  book: {
    zh: '讀演算法書',
    en: 'Read an algorithms book',
    desc: {
      zh: `專注主題低於 ${BOOK_INTRO_LIMIT} 時效果最好↑↑，越熟效果越小。同週從第二次起只剩 ${BOOK_REREAD_FACTOR * 100}% 效果。`,
      en: `Best when your focus topic is below ${BOOK_INTRO_LIMIT} ↑↑. Gains drop with skill. Rereading that week gives ${BOOK_REREAD_FACTOR * 100}% of the usual gain.`,
    },
    energy: -8,
    stress: 3,
    apply(p, c) {
      learn(p, c.focus, bookBase(p.skills[c.focus], c.completed?.includes('book')));
    },
  },
  virtual: {
    zh: '打線上比賽',
    en: 'Online contest',
    desc: {
      zh: 'Codeforces / AtCoder。手速↑↑、除錯↑、實作↑，更新 rating。壓力↑↑',
      en: 'Codeforces / AtCoder. Speed ↑↑, debugging ↑, implementation ↑, updates rating. Stress ↑↑',
    },
    energy: -15,
    stress: 8,
    apply(p, c) {
      grow(p, 'speed', 1.2);
      grow(p, 'debug', 0.8);
      grow(p, 'impl', 0.3);
      learn(p, pick(c.rng, TOPIC_IDS), 1.5);
      // 實作 counts as it did when it was one of 9 topics (weight 1/9 of the average).
      const perf = Math.round(500 + ((averageSkill(p) * 8 + p.impl) / 9) * 26 + p.speed * 4 + normal(c.rng, 0, 120));
      const old = p.rating;
      p.rating = old === null ? perf - 200 : Math.round(old + (perf - old) * 0.3);
      // Older saves have no history: it starts from the first contest after loading.
      (p.ratingHistory ??= []).push({ week: c.state?.week ?? 0, rating: p.rating });
      const d = old === null ? null : p.rating - old;
      c.say(
        `線上比賽 rating：${p.rating}${d === null ? '' : `（${d >= 0 ? '+' : ''}${d}）`}`,
        `Online contest rating: ${p.rating}${d === null ? '' : ` (${d >= 0 ? '+' : ''}${d})`}`,
        'muted',
      );
      ratingMilestones(p, c);
    },
  },
  upsolve: {
    zh: '補題',
    en: 'Upsolve',
    desc: { zh: '挑一道比賽留下的題目，或自由練弱項、除錯和實作。', en: 'Pick a past contest problem or practise a weak topic, debugging and coding.' },
    energy: -10,
    stress: 3,
    apply(p, c) {
      if (upsolveFromNotebook(p, c)) return;
      learn(p, weakestTopic(p), 3);
      grow(p, 'debug', 1);
      grow(p, 'impl', 0.3);
    },
  },
  stresstest: {
    zh: '練對拍',
    en: 'Stress-test practice',
    desc: {
      zh: '寫暴力解、隨機產生測資、跟正解對拍。除錯↑↑、實作↑，但學不太到新東西。',
      en: 'Write a brute force and a random generator, then diff against your solution. Debugging ↑↑, implementation ↑, little new theory.',
    },
    energy: -10,
    stress: 4,
    apply(p) {
      grow(p, 'debug', 2.2);
      grow(p, 'impl', 0.8);
    },
  },
  project: {
    zh: '做科學班專題',
    en: 'Science-class research project',
    desc: {
      zh: '跑實驗、寫報告、跟教授 meeting。拖太久教授會來追進度。',
      en: 'Experiments, reports, advisor meetings. Leave it too long and your advisor will chase you.',
    },
    available: (p) => !!p.flags.scienceClass,
    energy: -12,
    stress: 5,
    apply(p) {
      p.flags.projectIdle = 0;
      p.flags.projectProgress = (p.flags.projectProgress ?? 0) + 1;
      learn(p, 'math', 1.5);
      grow(p, 'impl', 0.3);
    },
  },
  club: {
    zh: '資訊社社課',
    en: 'School CS club',
    desc: {
      zh: '跟學長姐、同學一起學，有機會聽到區賽備賽建議。壓力↓、動力↑、除錯↑、實作↑',
      en: 'Learn with clubmates and pick up regional contest tips. Stress ↓, motivation ↑, debugging ↑, implementation ↑',
    },
    energy: -6,
    stress: -4,
    motivation: 4,
    apply(p, c) {
      learn(p, c.focus, 2);
      grow(p, 'debug', 0.3);
      grow(p, 'impl', 0.2);
    },
  },
  training: {
    zh: '大學演算法培訓班',
    en: 'University algorithms course',
    desc: { zh: '大學資工系的高中生培訓課程，效果最好但很累。壓力↑', en: 'University-run program for high schoolers: strongest gains, very tiring. Stress ↑' },
    available: (p) => !!p.flags.trainingClass,
    energy: -16,
    stress: 7,
    apply(p, c) {
      learn(p, c.focus, 6.5);
      grow(p, 'debug', 0.5);
    },
  },
  study: {
    zh: '讀學校課業',
    en: 'Study for school',
    desc: { zh: '段考、學測都要顧。成績↑', en: 'Midterms and the GSAT matter too. Grades ↑' },
    energy: -8,
    stress: 3,
    apply(p) {
      p.grades += 4 * (1 - p.grades / 120);
    },
  },
  cram: {
    zh: '去補習班',
    en: 'Cram school',
    desc: { zh: '成績↑↑，但很累。', en: 'Grades ↑↑, but exhausting.' },
    energy: -14,
    stress: 5,
    apply(p) {
      p.grades += 6.5 * (1 - p.grades / 120);
    },
  },
  rest: {
    zh: '睡覺耍廢',
    en: 'Sleep in',
    desc: { zh: '體力↑↑，壓力↓', en: 'Energy ↑↑, stress ↓' },
    energy: 25,
    stress: -10,
  },
  games: {
    zh: '打電動',
    en: 'Play video games',
    desc: { zh: '壓力↓↓，但成績會掉一點。', en: 'Stress ↓↓, grades slip a little.' },
    energy: 8,
    stress: -16,
    motivation: 3,
    apply(p) {
      p.grades -= 0.5;
    },
  },
  sports: {
    zh: '打籃球',
    en: 'Play basketball',
    desc: { zh: '壓力↓↓、動力↑', en: 'Stress ↓↓, motivation ↑' },
    energy: -4,
    stress: -14,
    motivation: 2,
  },
};

/** After a 線上比賽: the first time the rating reaches a milestone, the teacher notices (好感 +3, once per milestone). */
function ratingMilestones(p: Player, c: Ctx) {
  for (const m of RATING_MILESTONES) {
    if (p.rating === null || p.rating < m || (p.flags.ratingNoticed ?? 0) >= m) continue;
    p.flags.ratingNoticed = m;
    addFavour(p, RATING_FAVOUR, 0);
    c.say(
      `資訊老師在走廊叫住你：「我看到你 Codeforces 上 ${m} 了，不錯喔。」`,
      `Your CS teacher stops you in the hallway: "I saw you passed ${m} on Codeforces. Nice work."`,
      'good',
    );
  }
}

export const isAvailable = (p: Player, id: ActivityId) => !!ACTIVITIES[id] && (ACTIVITIES[id].available?.(p) ?? true);

/** Whether the student actually took part in this slot. */
export function performActivity(p: Player, id: ActivityId, ctx: Ctx): boolean {
  const act = ACTIVITIES[id];
  if (!isAvailable(p, id)) {
    ctx.say(`無法進行：${act?.zh ?? id}`, `Unavailable: ${act?.en ?? id}`, 'muted');
    return false;
  }
  if (act.energy < 0 && p.energy + act.energy < 0) {
    p.energy += 5;
    p.stress += 2;
    ctx.say(`你太累了，${act.zh}到一半就在書桌前睡著了。`, `Too tired: you fell asleep at your desk during "${act.en}".`, 'bad');
    return false;
  }
  p.energy += act.energy;
  p.stress += act.stress ?? 0;
  p.motivation += act.motivation ?? 0;
  act.apply?.(p, ctx);
  return true;
}
