// Extension points so content can react to the game without editing game.ts.
//
// afterContest(state, result, def, info, ctx): runs after a contest's result
//   (score, rank, award, qualification) has been applied to the player.
// endOfWeek(state, info, ctx): runs every week after activities, drift,
//   random events and scheduled events, before the burnout check.
//
// Scheduled events of type 'custom' in schedule.ts call ev.run(state, info, ctx).
// ctx = { rng, focus, say(zh, en, tone), state }
//
// All state these hooks keep lives in player.flags as plain numbers/booleans
// (see DESIGN.md §8 for the camp write-ups this arc is based on).
import { learn, grow } from '../core/learning.ts';
import { chance, randInt, pick } from '../core/rng.ts';
import { TOPIC_IDS, TOPIC_BY_ID } from './topics.ts';
import type { ContestDef, ContestId, Ctx, FinalizedResult, GameState, Tone, WeekInfo } from '../core/types.ts';

// Contests that are multi-day camps with a social life attached.
export const CAMP_CONTESTS = new Set<ContestId>(['toi1', 'toi2', 'ioicamp']);
// Selection camps where you can be cut.
const SELECTION_CAMPS = new Set<ContestId>(['toi1', 'toi2']);
// 科學班 專題: weeks without working on it before the advisor steps in.
export const PROJECT_GRACE_WEEKS = 8;

// --- Camp social arc ---------------------------------------------------------
function campSocial(state: GameState, r: FinalizedResult, def: ContestDef, info: WeekInfo, ctx: Ctx) {
  if (!CAMP_CONTESTS.has(def.id)) return;
  const p = state.player;
  p.flags.campCount = (p.flags.campCount ?? 0) + 1;

  // Friends: the first days are lonely, until someone finds the 交誼廳.
  if (p.flags.campFriends) {
    p.stress -= 8;
    p.motivation += 4;
    ctx.say(
      '一到營隊就被上次認識的朋友拉去交誼廳，晚上照例是狼人殺跟日麻。',
      'Friends from the last camp drag you to the lounge on day one. Nights are werewolf and mahjong again.',
      'good',
    );
  } else {
    ctx.say(
      '前幾天你都一個人窩在飯店房間，下課就回房間，誰也不認識。',
      'For the first few days you stay alone in your hotel room, knowing nobody.',
      'muted',
    );
    const odds = (def.id === 'ioicamp' ? 0.35 : 0.45) + 0.15 * Math.min(2, p.flags.campCount - 1);
    if (chance(ctx.rng, odds)) {
      p.flags.campFriends = true;
      p.stress -= 10;
      p.motivation += 6;
      sayPick(
        ctx,
        [
          ['後來你發現了交誼廳：桌遊、狼人殺、日麻，大螢幕上還在放動畫。你終於有了營隊的朋友。', 'Then you discover the lounge: board games, werewolf, mahjong, anime on the big screen. You finally have camp friends.'],
          ['有人在交誼廳喊「三缺一！」，你坐了下來。從那天起，晚上都在打日麻。', 'Someone in the lounge shouts "we need a fourth!" and you sit down. Every night after that is mahjong.'],
          ['你被拉進一場狼人殺，第一晚就被刀。但你笑得比這幾天加起來都多。', 'You get pulled into a werewolf game and die on night one, but you laugh more than in all the days before.'],
        ],
        'good',
        'lounge',
      );
    }
  }

  // Peer pressure: seeing everyone grind at night.
  if (chance(ctx.rng, 0.6)) {
    if (p.flags.campFriends) {
      ctx.say(
        '晚上看到好多人在刷題，不過你跟朋友在交誼廳打桌遊，沒那麼慌。',
        'At night lots of people are grinding problems, but you are playing board games with friends and stay calm.',
        'muted',
      );
    } else {
      p.stress += 8;
      ctx.say('晚上看到好多人在刷題，我超怕。', 'At night you see so many people grinding problems. You are terrified.', 'bad');
    }
  }

  // 奧林匹亞回歸症候群: a short motivation dip once you are back at school.
  p.flags.blues = randInt(ctx.rng, 1, 2);
  p.flags.bluesFrom = state.week + 1;

  // Elimination at a selection camp. After 二階 the team is only picked in the
  // 決選 after APIO (r.pendingFinal); game.ts calls selectionCut() then.
  if (SELECTION_CAMPS.has(def.id) && !r.qualified && !r.pendingFinal) selectionCut(state, info, ctx);
}

/** Cut from the TOI selection (一階, or the 決選 after 二階 and APIO). */
export function selectionCut(state: GameState, info: WeekInfo, ctx: Ctx) {
  const p = state.player;
  p.motivation -= 8;
  p.stress += 6;
  if (p.flags.firstCutYear === undefined) p.flags.firstCutYear = info.year;
  p.flags.comeback = true;
  ctx.say(
    '名單公布，你沒有在上面。回程的接駁車上，你一個人靠著窗哭了。',
    'The list is out and your name is not on it. On the shuttle bus back, you cry alone against the window.',
    'bad',
    'cut',
  );
  if (info.grade < 12) {
    ctx.say('「明年再來。」你在心裡對自己說。', '"Next year," you tell yourself.', 'muted');
  }
}

// Say one { zh, en } pair picked at random from a pool.
function sayPick(ctx: Ctx, pairs: [zh: string, en: string][], tone: Tone, art?: string) {
  const [zh, en] = pick(ctx.rng, pairs);
  ctx.say(zh, en, tone, art);
}

// --- IOICamp: lectures and team contests --------------------------------------
function ioicampLearning(state: GameState, r: FinalizedResult, def: ContestDef, info: WeekInfo, ctx: Ctx) {
  if (def.id !== 'ioicamp') return;
  const p = state.player;
  p.flags.ioicampCount = (p.flags.ioicampCount ?? 0) + 1;
  const lectures = [pick(ctx.rng, TOPIC_IDS), pick(ctx.rng, TOPIC_IDS)];
  for (const id of lectures) learn(p, id, 3.5);
  learn(p, ctx.focus, 2);
  grow(p, 'debug', 0.8);
  grow(p, 'speed', 0.6);
  grow(p, 'impl', 0.6);
  p.motivation += 6;
  const [a, b] = lectures.map((id) => TOPIC_BY_ID[id]);
  ctx.say(
    `IOICamp 五天：早上聽課（${a.zh}、${b.zh}），下午比賽。`,
    `Five days of IOICamp: lectures in the morning (${a.en}, ${b.en}), contests in the afternoon.`,
    'good',
  );
  sayPick(
    ctx,
    [
      ['三人團體賽，你跟兩個剛認識的外校同學一隊，一個寫一個想一個對拍，竟然配合得不錯。', 'In the 3-person team contest you team up with two kids from other schools: one codes, one thinks, one stress-tests. It works.'],
      ['團體賽你們隊卡在同一題兩個小時，最後三個人一起笑出來。', 'Your team is stuck on one problem for two hours in the team contest; in the end all three of you burst out laughing.'],
      ['趣味賽的題目全是梗，你笑到沒寫完，但記住了每個人的名字。', 'The fun contest is all memes. You laugh too hard to finish, but you remember everyone’s name.'],
    ],
    'good',
  );
  const pct = r.rank / r.fieldSize;
  if (pct <= 0.1) {
    p.motivation += 4;
    ctx.say('個人賽排在前面，講師在結業式上點了你的名字。', 'You placed near the top of the individual contests; a lecturer mentions you at the closing ceremony.', 'good');
  } else if (pct >= 0.7) {
    ctx.say('個人賽排在後段，但你抄了滿滿一本筆記回家。', 'You placed low in the individual contests, but you go home with a notebook full of ideas.', 'muted');
  }
}

// --- Comeback: a bonus at the start of each school year after being cut ------
function comebackBoost(state: GameState, info: WeekInfo, ctx: Ctx) {
  const p = state.player;
  if (!p.flags.comeback || info.weekOfYear !== 0) return;
  if (p.flags.comebackYear === info.year) return;
  p.flags.comebackYear = info.year;
  p.motivation += 15;
  ctx.say(
    '新學年開始了。你想起回程接駁車上的那一天，打開了題單。很多國手都是到高三才選上的。',
    'A new school year. You remember that shuttle bus ride and open your problem list. Plenty of national team members only made it in grade 12.',
    'good',
    'comeback',
  );
}

// --- 奧林匹亞回歸症候群 ------------------------------------------------------
function olympiadBlues(state: GameState, info: WeekInfo, ctx: Ctx) {
  const p = state.player;
  const blues = p.flags.blues ?? 0;
  if (!(blues > 0) || state.week < (p.flags.bluesFrom ?? 0)) return;
  p.motivation -= 5;
  p.grades -= 0.5;
  ctx.say(
    '奧林匹亞回歸症候群：回到學校，一切都很空虛，課本上的字怎麼也看不進去。',
    'Olympiad return syndrome: back at school, everything feels hollow and the textbook words won’t go in.',
    'muted',
  );
  p.flags.blues = blues - 1;
  if (p.flags.blues <= 0) {
    delete p.flags.blues;
    delete p.flags.bluesFrom;
  }
}

// --- 科學班 專題 ----------------------------------------------------------------
function scienceProject(state: GameState, info: WeekInfo, ctx: Ctx) {
  const p = state.player;
  if (!p.flags.scienceClass) return;
  const idle = (p.flags.projectIdle ?? 0) + 1;
  p.flags.projectIdle = idle;
  if (idle <= PROJECT_GRACE_WEEKS || info.vacation) return;
  p.flags.projectIdle = Math.floor(PROJECT_GRACE_WEEKS / 2);
  p.flags.projectWarnings = (p.flags.projectWarnings ?? 0) + 1;
  p.stress += 10;
  p.motivation -= 4;
  p.grades -= 2;
  ctx.say(
    '專題指導教授寄信來：「進度呢？下週 meeting 要看到結果。」你整個週末都在補實驗。',
    'Your project advisor emails: "Where is the progress? I want results at next week’s meeting." You spend the weekend catching up.',
    'bad',
  );
}

export const HOOKS = {
  afterContest: [campSocial, ioicampLearning],
  endOfWeek: [comebackBoost, olympiadBlues, scienceProject],
};
