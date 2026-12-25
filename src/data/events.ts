import { TOPIC_BY_ID, TOPIC_IDS } from './topics.ts';
import { learn, grow } from '../core/learning.ts';
import { pick } from '../core/rng.ts';
import { hasQual } from '../core/player.ts';
import { parentNag } from '../core/parents.ts';
import type { RandomEvent } from '../core/types.ts';
import { BLOG_EVENTS } from './blogEvents.ts';

/** The 大學演算法培訓班 invite needs 實作 ≥ TRAINING_IMPL or a rating ≥ TRAINING_RATING (and motivation ≥ 70). */
export const TRAINING_IMPL = 25;
export const TRAINING_RATING = 1500;

// Random weekly events. At most one fires per week (see game.ts).
// when(state, info) → eligible?   apply(player, ctx)
export const RANDOM_EVENTS: RandomEvent[] = [
  {
    id: 'typhoon',
    weight: 4,
    when: (s, info) => [7, 8, 9, 10].includes(info.month) && !info.vacation,
    apply(p, c) {
      p.energy += 20;
      p.stress -= 10;
      c.say('颱風假！停班停課，你在家睡了一整天。', 'Typhoon day! School is cancelled and you sleep all day.', 'good');
    },
  },
  {
    id: 'bubble_tea',
    weight: 3,
    apply(p, c) {
      p.energy += 8;
      c.say('同學請你喝了一杯珍奶，全糖去冰。', 'A classmate treats you to bubble tea: full sugar, no ice.', 'good');
    },
  },
  {
    id: 'epiphany',
    weight: 2,
    apply(p, c) {
      const id = pick(c.rng, TOPIC_IDS);
      learn(p, id, 4);
      const t = TOPIC_BY_ID[id];
      c.say(`洗澡的時候突然想通了「${t.zh}」的一個技巧！`, `In the shower, a ${t.en} trick suddenly clicks!`, 'good');
    },
  },
  {
    id: 'parents',
    weight: 5,
    when: (s) => s.player.grades < 60,
    // How it goes depends on the (hidden) parents: core/parents.ts.
    apply(p, c) {
      const r = parentNag(p, c.rng);
      p.stress += r.stress;
      c.say(r.line.zh, r.line.en, r.bad ? 'bad' : 'info');
    },
  },
  {
    id: 'night_market',
    weight: 2,
    apply(p, c) {
      p.stress -= 8;
      p.energy -= 5;
      p.motivation += 3;
      c.say('跟社團朋友去逛夜市，吃了大腸包小腸。', 'You hit the night market with club friends.', 'good');
    },
  },
  {
    id: 'hacked',
    weight: 2,
    when: (s) => s.player.rating !== null,
    apply(p, c) {
      p.stress += 5;
      p.debug += 1;
      c.say('你在 Codeforces 的解被 hack 了⋯⋯原來忘了開 long long。', 'Your Codeforces solution got hacked... you forgot long long.', 'bad');
    },
  },
  {
    id: 'senpai_notes',
    weight: 2,
    when: (s) => s.player.grade === 10,
    apply(p, c) {
      learn(p, c.focus, 3);
      c.say('資訊社學長借你他的演算法筆記。', 'A club upperclassman lends you their algorithm notes.', 'good');
    },
  },
  {
    id: 'pc_broken',
    weight: 1,
    apply(p, c) {
      p.energy -= 10;
      p.stress += 6;
      c.say('電腦藍屏了，重灌花了一整個週末。', 'Your PC blue-screened; reinstalling ate the whole weekend.', 'bad');
    },
  },
  {
    id: 'earthquake',
    weight: 1,
    apply(p, c) {
      c.say('地震！搖了一下。大家繼續上課。', 'Earthquake! A little shaking; class carries on.', 'muted');
    },
  },
  {
    id: 'training_invite',
    weight: 3,
    // Either solid 實作 or an online rating of 1500 gets you in.
    when: (s) => !s.player.flags.trainingClass && s.player.motivation >= 70 && (s.player.impl >= TRAINING_IMPL || (s.player.rating ?? 0) >= TRAINING_RATING),
    apply(p, c) {
      p.flags.trainingClass = true;
      c.say('你錄取了大學資工系辦的演算法培訓班！（解鎖新活動）', 'You got into a university algorithms program! (new activity unlocked)', 'good');
    },
  },
  // --- From contestants' write-ups (DESIGN.md §8) ---
  {
    id: 'teacher_regional',
    weight: 6,
    // A first push: early in 高一, before the regional contest, nothing entered yet.
    when: (s, info) =>
      info.year === 0 && info.weekOfYear >= 4 && info.weekOfYear <= 11 && !s.player.flags.teacherPush && s.results.length === 0,
    apply(p, c) {
      p.flags.teacherPush = true;
      p.motivation += 10;
      p.stress += 3;
      grow(p, 'impl', 1);
      c.say(
        '資訊老師把你叫到辦公室：「我幫你報名區賽了，去試試看。」你根本還沒準備好。',
        'Your CS teacher calls you into the office: "I signed you up for the regional contest. Give it a try." You are nowhere near ready.',
        'good',
      );
    },
  },
  {
    id: 'april_fools',
    weight: 4,
    when: (s, info) => info.month === 4,
    apply(p, c) {
      p.stress -= 6;
      p.motivation += 4;
      learn(p, 'adhoc', 1.5);
      c.say(
        'TIOJ 愚人節賽！題目全是陷阱和梗，你笑著寫完了一整晚。',
        'The TIOJ April Fools contest! Every problem is a trap or a joke; you spend the whole night laughing and coding.',
        'good',
      );
    },
  },
  {
    id: 'vim',
    weight: 2,
    when: (s) => !s.player.flags.vim,
    apply(p, c) {
      p.flags.vim = true;
      p.stress += 3;
      grow(p, 'speed', 1.5);
      c.say(
        '你決定練 vim。第一天連怎麼離開都不知道，一週後手已經離不開 hjkl 了。',
        'You decide to learn vim. On day one you cannot even quit; a week later your fingers live on hjkl.',
        'info',
      );
    },
  },
  {
    id: 'mock_exam_clash',
    weight: 5,
    // The NHSPC final collides with 段考 and 模擬考.
    when: (s, info) => info.weekOfYear >= 14 && info.weekOfYear <= 17 && hasQual(s.player, 'nhspc', info.year),
    apply(p, c) {
      p.stress += 8;
      p.grades -= 1;
      c.say(
        '全國賽前一週剛好撞上模擬考。「不然我大概會沒有大學可以讀⋯⋯」你兩邊都只能顧一半。',
        'The week before the national final collides with a mock exam. "Otherwise I might not get into any university..." You can only half-prepare for each.',
        'bad',
      );
    },
  },
  {
    id: 'senpai_admission',
    weight: 2,
    when: (s) => s.player.grade === 11,
    apply(p, c) {
      p.motivation += 5;
      c.say(
        '學長靠著選訓營的資歷推甄上了資工系，回來社團分享：「那幾年犧牲的成績，是值得的。」',
        'An upperclassman got into a CS department on the strength of the selection camps. Back at the club, they say: "The grades I gave up were worth it."',
        'good',
      );
    },
  },
  {
    id: 'discord_night',
    weight: 2,
    when: (s) => !!s.player.flags.campFriends,
    apply(p, c) {
      p.stress -= 6;
      p.energy -= 5;
      learn(p, c.focus, 1.5);
      c.say(
        '營隊認識的朋友半夜在 Discord 開語音，一起討論一題到凌晨兩點。',
        'Your camp friends start a late-night Discord call; you discuss one problem until 2 a.m.',
        'good',
      );
    },
  },
  {
    id: 'science_credit',
    weight: 6,
    // 科學班: humanities and PE credits are a real risk when grades slip.
    when: (s, info) => !!s.player.flags.scienceClass && s.player.grades < 55 && !info.vacation,
    apply(p, c) {
      p.flags.creditsFailed = (p.flags.creditsFailed ?? 0) + 1;
      p.stress += 12;
      p.motivation -= 3;
      const [zh, en] = pick(c.rng, [
        ['國文', 'Chinese'],
        ['歷史', 'history'],
        ['體育', 'PE'],
      ]);
      c.say(
        `導師提醒你：再這樣下去，${zh}學分會被當，要去暑修。`,
        `Your homeroom teacher warns you: keep this up and you will fail ${en} and need summer school.`,
        'bad',
      );
    },
  },
  {
    id: 'stresstest_epiphany',
    weight: 2,
    when: (s) => s.player.debug >= 25,
    apply(p, c) {
      grow(p, 'debug', 1);
      c.say(
        '對拍跑了十分鐘終於噴出反例，原來是暴力解自己寫錯了。',
        'After ten minutes of stress-testing a counterexample pops out: the brute force itself was wrong.',
        'info',
      );
    },
  },
  ...BLOG_EVENTS,
];
