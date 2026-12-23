// Things that go wrong (or right) on contest day. Owned by content; consumed by
// the contest session. Schema:
//   { id, weight, zh, en, minutesLost?: number, stress?: number, extraMinutes?: number }
// minutesLost: time lost before/during the contest; stress: added to the
// contestant's stress for this contest; extraMinutes: time added (e.g. rejudge).
export const CONTEST_DAY_EVENTS = [
  { id: 'late_start', weight: 2, zh: '工作人員遲遲沒來帶隊，比賽晚了 15 分鐘開始。', en: 'Staff never came to lead the group; the contest starts 15 minutes late.', stress: 4 },
  { id: 'cms_hang', weight: 2, zh: '一次開 9 個題目分頁，比賽系統卡了兩分鐘。', en: 'Opening nine problem tabs at once froze the contest system for two minutes.', minutesLost: 2 },
  { id: 'alarm', weight: 1, zh: '鬧鐘只設了平日，差點睡過頭。', en: 'Your alarm only rings on weekdays; you nearly overslept.', stress: 8 },
  { id: 'coffee', weight: 1, zh: '在高鐵上把咖啡打翻了。', en: 'You spilled coffee on the high-speed rail.', stress: 3 },
  { id: 'bad_data', weight: 1, zh: '某題測資有誤，重測後全場延長時間。', en: 'One problem had bad test data; after a rejudge everyone gets extra time.', extraMinutes: 15 },
  { id: 'upload_interval', weight: 1, zh: '最後一分鐘改好了 bug，但上傳間隔限制還沒過，只能眼睜睜看著時間結束。', en: 'You fix the bug in the last minute, but the upload-interval limit has not expired yet; you watch the clock run out.', minutesLost: 3, stress: 6 },
  { id: 'hsr_delay', weight: 1, zh: '高鐵誤點，你衝進考場時大家已經在測機了。', en: 'The high-speed rail is late; when you rush in, everyone is already testing their machines.', stress: 6 },
  { id: 'keyboard', weight: 1, zh: '考場鍵盤的配置很怪，打錯好幾次字。', en: 'The contest keyboard has a weird layout; you keep mistyping.', minutesLost: 4 },
  { id: 'ghost_bug', weight: 1, zh: '找了五十分鐘「不存在的 bug」，最後宣布測資有誤，重測並延長時間。', en: 'You hunt a "nonexistent bug" for fifty minutes; then the judges announce bad test data, rejudge, and extend the contest.', minutesLost: 10, extraMinutes: 20, stress: 5 },
  { id: 'teammates_cheer', weight: 1, zh: '進考場前，營隊朋友在門口跟你擊掌。', en: 'Your camp friends high-five you at the door before the contest.', stress: -5 },
];
