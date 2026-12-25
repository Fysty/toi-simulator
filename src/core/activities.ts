import { TOPIC_IDS } from '../data/topics.ts';
import { learn, grow, weakestTopic, averageSkill } from './learning.ts';
import { normal, pick } from './rng.ts';
import type { Activity, ActivityId, Ctx, Player } from './types.ts';

// Weekly activities. Each fills one time slot.
// energy/stress/motivation are flat deltas; apply() does the rest.
// ctx = { rng, focus, say }
export const ACTIVITIES: Record<ActivityId, Activity> = {
  judge: {
    zh: '刷題',
    en: 'Grind problems',
    desc: { zh: '在 ZeroJudge、TIOJ 上寫專題題目。專注主題↑↑、實作↑', en: 'Solve problems on online judges. Focus topic ↑↑, implementation ↑' },
    energy: -12,
    stress: 3,
    apply(p, c) {
      learn(p, c.focus, 4);
      grow(p, 'speed', 0.5);
      grow(p, 'debug', 0.4);
      grow(p, 'impl', 0.3);
    },
  },
  book: {
    zh: '讀演算法書',
    en: 'Read an algorithms book',
    desc: { zh: '入門新主題最有效率，練熟的主題效果差。', en: 'Best for brand-new topics, weak for ones you already know.' },
    energy: -8,
    stress: 1,
    apply(p, c) {
      learn(p, c.focus, p.skills[c.focus] < 30 ? 5.5 : 2);
    },
  },
  virtual: {
    zh: '打線上比賽',
    en: 'Online contest',
    desc: { zh: 'Codeforces / AtCoder。速度、除錯、實作↑，更新 rating。', en: 'Codeforces / AtCoder. Speed, debugging and implementation ↑, updates rating.' },
    energy: -15,
    stress: 5,
    apply(p, c) {
      grow(p, 'speed', 1.2);
      grow(p, 'debug', 0.8);
      grow(p, 'impl', 0.2);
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
    },
  },
  upsolve: {
    zh: '補題',
    en: 'Upsolve',
    desc: { zh: '把比賽沒寫出來的題目補完。最弱主題↑、除錯↑', en: 'Finish problems you missed. Weakest topic ↑, debugging ↑' },
    energy: -10,
    stress: 1,
    apply(p) {
      learn(p, weakestTopic(p), 3);
      grow(p, 'debug', 1);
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
    stress: 2,
    apply(p) {
      grow(p, 'debug', 2.2);
      grow(p, 'impl', 0.5);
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
    stress: 3,
    apply(p) {
      p.flags.projectIdle = 0;
      p.flags.projectProgress = (p.flags.projectProgress ?? 0) + 1;
      learn(p, 'math', 1.5);
      grow(p, 'impl', 0.2);
    },
  },
  club: {
    zh: '資訊社社課',
    en: 'School CS club',
    desc: { zh: '跟學長姐、同學一起學，有機會聽到區賽備賽建議。壓力↓、動力↑', en: 'Learn with clubmates and pick up regional contest tips. Stress ↓, motivation ↑' },
    energy: -6,
    stress: -4,
    motivation: 4,
    apply(p, c) {
      learn(p, c.focus, 2);
    },
  },
  training: {
    zh: '大學演算法培訓班',
    en: 'University algorithms course',
    desc: { zh: '大學資工系的高中生培訓課程，效果最好但很累。', en: 'University-run program for high schoolers: strongest gains, very tiring.' },
    available: (p) => !!p.flags.trainingClass,
    energy: -16,
    stress: 3,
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
    stress: 2,
    apply(p) {
      p.grades += 4 * (1 - p.grades / 120);
    },
  },
  cram: {
    zh: '去補習班',
    en: 'Cram school',
    desc: { zh: '成績↑↑，但很累。', en: 'Grades ↑↑, but exhausting.' },
    energy: -14,
    stress: 4,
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
