// Random events drawn from more write-ups (user's notes 「更多心得」:
// https://wiwiho.me/). Same schema as RANDOM_EVENTS in events.ts, which
// includes these: { id, weight, when?(state, info), apply(player, ctx) }.
// Each entry cites the post it comes from in a comment. Everyone in them is
// fictional; the posts only gave the situations.
import { weekInfo } from '../core/calendar.ts';
import { learn, grow } from '../core/learning.ts';
import { hasQual } from '../core/player.ts';
import type { GameState, RandomEvent, ResultId } from '../core/types.ts';

/** This year's result for a contest, if the player sat it. */
const resultOf = (s: GameState, id: ResultId, year: number) => s.results.find((r) => r.contestId === id && r.year === year);
/** An NHSPC rank right after the 3 一等獎. */
const justShort = (rank: number) => rank >= 4 && rank <= 5;

export const BLOG_EVENTS: RandomEvent[] = [
  {
    // 臺北市資訊學科能力競賽 2020 (/2020/11/15/thspc2020/): a printed
    // codebook is allowed, so the template is typed in first thing.
    id: 'codebook',
    weight: 3,
    when: (s, info) => info.weekOfYear >= 10 && info.weekOfYear <= 11,
    apply(p, c) {
      p.energy -= 4;
      grow(p, 'impl', 0.5);
      c.say(
        '區賽可以帶紙本資料。你花了一個晚上整理 codebook：線段樹、並查集、快速冪，全部印出來夾好。',
        'The regional contest allows printed notes. You spend an evening putting together a codebook: segment tree, DSU, fast power, all printed and clipped.',
        'info',
      );
    },
  },
  {
    // 臺北市資訊學科能力競賽 2021 (/2021/11/18/thspc2021/): chased the full
    // solution and only learned afterwards that brute force was worth 80.
    id: 'brute_force_80',
    weight: 5,
    when: (s, info) => info.weekOfYear >= 13 && info.weekOfYear <= 14 && !!resultOf(s, 'regional', info.year),
    apply(p, c) {
      p.stress += 3;
      learn(p, c.focus, 1);
      c.say(
        '區賽後對答案，才發現你想了一個多小時滿分解的那題，暴力就有 80 分。下次先拿部分分。',
        'Comparing answers after the regional contest, you find that the problem you spent an hour chasing a full solution on gave 80 points to brute force. Partial points first, next time.',
        'bad',
      );
    },
  },
  {
    // 全國賽模擬賽 2020 (/2020/12/15/nhspc-pre2020/): a full-length mock a
    // few days before the national final; a first solve on one problem.
    id: 'nhspc_mock',
    weight: 5,
    when: (s, info) => info.weekOfYear >= 15 && info.weekOfYear <= 16 && hasQual(s.player, 'nhspc', info.year),
    apply(p, c) {
      p.energy -= 6;
      p.motivation += 5;
      learn(p, c.focus, 2);
      c.say(
        '全國賽前的模擬賽，一樣五小時。你搶到了一題首殺，最後一分鐘還壓常壓過了一題。',
        'A five-hour mock before the national final. You get a first solve on one problem, and squeeze another under the time limit in the last minute.',
        'good',
      );
    },
  },
  {
    // 全國資訊學科能力競賽 2020 (/2020/12/20/nhspc2020/): out-of-town
    // contestants stay in a university guesthouse; everyone crowds into one
    // room for games the night before.
    id: 'guesthouse_night',
    weight: 4,
    when: (s, info) => info.weekOfYear === 17 && hasQual(s.player, 'nhspc', info.year),
    apply(p, c) {
      p.stress -= 6;
      p.motivation += 3;
      p.energy -= 3;
      c.say(
        '全國賽前一晚住大學招待所，晚餐很豐盛。一群選手擠在同一間房玩桌遊，你差點忘了明天要比賽。',
        'The night before the national final you stay in a university guesthouse with a generous dinner. A crowd of contestants packs into one room for board games; you almost forget about tomorrow.',
        'good',
      );
    },
  },
  {
    // 2021 全國賽 (/2021/12/19/nhspc2021/): fourth again, after avoiding a
    // problem that looked like a classic and solving it ten seconds later.
    // Ranks 4–5: just past the 3 一等獎 (still 二等獎). 「又」 only when an
    // earlier year's final ended the same way.
    id: 'fourth_again',
    weight: 6,
    when: (s, info) => {
      const r = resultOf(s, 'nhspc', info.year);
      return info.weekOfYear >= 18 && info.weekOfYear <= 19 && !!r && justShort(r.rank);
    },
    apply(p, c) {
      p.stress += 4;
      p.motivation += 5;
      const { year } = weekInfo(c.state.week);
      const again = c.state.results.some((r) => r.contestId === 'nhspc' && r.year < year && justShort(r.rank));
      c.say(
        again
          ? '全國賽又差一點點就一等獎了。那題你看起來像經典題就不敢碰，賽後十秒就想出來了。'
          : '全國賽差一點點就一等獎。那題你看起來像經典題就不敢碰，賽後十秒就想出來了。',
        again
          ? 'Just short of a first prize at the national final, again. You avoided the problem that looked like a classic, then solved it ten seconds after the contest.'
          : 'Just short of a first prize at the national final. You avoided the problem that looked like a classic, then solved it ten seconds after the contest.',
        'bad',
      );
    },
  },
  {
    // NPSC 2021 (/2021/11/21/npsc2021/): a team splits the problem set, one
    // reading from the front and one from the back.
    id: 'team_read_order',
    weight: 2,
    when: (_s, info) => !info.vacation,
    apply(p, c) {
      p.stress -= 3;
      p.motivation += 3;
      grow(p, 'speed', 0.5);
      c.say(
        '社團組隊打團體練習賽：一個人從第一題往後讀，一個人從最後一題往前讀，你負責寫 code。',
        'The club runs a team practice contest: one teammate reads from the first problem forward, another from the last one back, and you do the coding.',
        'good',
      );
    },
  },
  {
    // APIO 2022 (/2022/06/02/apio2022/) and IOI 2021 (/2021/07/01/ioi2021/):
    // stepping out to the restroom when stuck clears the head, and a proof
    // falls into place there.
    id: 'restroom_proof',
    weight: 2,
    when: (s) => s.player.stress >= 50,
    apply(p, c) {
      p.stress -= 4;
      learn(p, c.focus, 2);
      c.say(
        '卡題卡到快哭，你起身去上個廁所。洗手的時候，證明突然通了。',
        'Stuck and close to tears, you get up for a restroom break. While washing your hands, the proof falls into place.',
        'good',
      );
    },
  },
  {
    // APIO 2021 (/2021/05/27/apio2021/): a warning that a weak APIO counts
    // against you in the selection.
    id: 'apio_counts',
    weight: 5,
    when: (s, info) => info.weekOfYear >= 38 && info.weekOfYear <= 40 && hasQual(s.player, 'toi2', info.year),
    apply(p, c) {
      p.stress += 5;
      p.motivation += 4;
      c.say(
        '學長提醒：「APIO 也算進第二階段的成績，不要當成練習賽。」你把這週的模擬題又刷了一遍。',
        'An upperclassman warns you: "APIO counts toward the second-stage score. Don\'t treat it as practice." You redo this week\'s mock problems.',
        'info',
      );
    },
  },
  {
    // APIO 2020 (/2020/10/08/apio2020/): at the end of 高一, glad about a
    // year's climb in rating.
    id: 'year_in_review',
    weight: 4,
    when: (s, info) => info.year === 0 && info.weekOfYear >= 42 && info.weekOfYear <= 46 && (s.player.rating ?? 0) >= 1600,
    apply(p, c) {
      p.motivation += 6;
      c.say(
        '高一快結束了。翻開一年前的 rating 紀錄，你發現自己真的往上爬了好幾個顏色。',
        'The end of 高一 is near. Looking back at your rating from a year ago, you see you have climbed several colours.',
        'good',
      );
    },
  },
];
