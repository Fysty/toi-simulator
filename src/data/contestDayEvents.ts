// Things that go wrong (or right) on contest day. Owned by content; consumed by
// the contest session. Schema:
//   { id, weight, zh, en, minutesLost?: number, stress?: number, extraMinutes?: number,
//     at?: number | [min, max] }
// minutesLost: time lost when the event happens; stress: added to the
// contestant's stress for this contest; extraMinutes: time added to that day
// (e.g. a rejudge).
// at: the contest minute the event happens. Omitted or 0 = before the start
//   (late start, alarm, the train…). [min, max] is rolled once per contest with
//   the game's rng. A negative value counts back from the scheduled end
//   (-10 = ten minutes before time). The event shows up in the log at that
//   minute, and its minutesLost / stress / extraMinutes apply only then; if the
//   player ends the day before it, nothing happens. NPCs always get the
//   extraMinutes in their simulated day.
import type { DayEventDef } from '../core/types.ts';
export const CONTEST_DAY_EVENTS: DayEventDef[] = [
  { id: 'late_start', weight: 2, zh: '工作人員遲遲沒來帶隊，比賽晚了 15 分鐘開始。', en: 'Staff never came to lead the group; the contest starts 15 minutes late.', stress: 4 },
  { id: 'cms_hang', weight: 2, zh: '一次開 9 個題目分頁，比賽系統卡了兩分鐘。', en: 'Opening nine problem tabs at once froze the contest system for two minutes.', minutesLost: 2, at: [2, 8] },
  { id: 'alarm', weight: 1, zh: '鬧鐘只設了平日，差點睡過頭。', en: 'Your alarm only rings on weekdays; you nearly overslept.', stress: 8 },
  { id: 'coffee', weight: 1, zh: '在高鐵上把咖啡打翻了。', en: 'You spilled coffee on the high-speed rail.', stress: 3 },
  { id: 'bad_data', weight: 1, zh: '某題測資有誤，重測後全場延長時間。', en: 'One problem had bad test data; after a rejudge everyone gets extra time.', extraMinutes: 15, at: [40, 150] },
  { id: 'judge_queue', weight: 1, zh: '最後幾分鐘大家都在狂傳，評測排隊塞車，你只能盯著「評測中」乾著急。', en: 'Everyone is submitting in the last minutes and the judge queue is jammed; all you can do is stare at "Evaluating".', minutesLost: 3, stress: 6, at: [-10, -3] },
  { id: 'hsr_delay', weight: 1, zh: '高鐵誤點，你衝進考場時大家已經在測機了。', en: 'The high-speed rail is late; when you rush in, everyone is already testing their machines.', stress: 6 },
  { id: 'keyboard', weight: 1, zh: '考場鍵盤的配置很怪，打錯好幾次字。', en: 'The contest keyboard has a weird layout; you keep mistyping.', minutesLost: 4 },
  { id: 'ghost_bug', weight: 1, zh: '找了五十分鐘「不存在的 bug」，最後宣布測資有誤，重測並延長時間。', en: 'You hunt a "nonexistent bug" for fifty minutes; then the judges announce bad test data, rejudge, and extend the contest.', minutesLost: 10, extraMinutes: 20, stress: 5, at: [60, 160] },
  { id: 'teammates_cheer', weight: 1, zh: '進考場前，營隊朋友在門口跟你擊掌。', en: 'Your camp friends high-five you at the door before the contest.', stress: -5 },
];
