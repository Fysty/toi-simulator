import { card, type Card } from './cards.ts';

// Each row contains alternatives for one position. The last two numbers
// are the full solution's difficulty and base minutes. See SOURCES.md for
// the inspiration for each style. Any home region can draw any style.
type Pools = [Card[], Card[], Card[], Card[], Card[]];

export const COMMON: Pools = [
  [
    card('社團貼紙', 'Club Stickers', 'tally', 'short', 14, 7),
    card('今日值日生', 'On Duty', 'runs', 'short', 15, 8),
    card('取件號碼', 'Pickup Number', 'digits', 'narrow', 16, 7),
  ], [
    card('午餐加菜', 'Extra Lunch', 'budget', 'short', 21, 18),
    card('借球登記', 'Ball Checkout', 'pairs', 'split', 25, 21),
    card('拍手節奏', 'Clap Along', 'echoes', 'narrow', 22, 17),
  ], [
    card('借用攝影棚', 'Studio Rental', 'slots', 'split', 30, 29),
    card('跳格子', 'Hopscotch', 'shifts', 'ladder', 33, 31),
    card('美術展板', 'Exhibition Boards', 'bounds', 'short', 28, 27, 'math'),
  ], [
    card('球場燈號', 'Stadium Lights', 'grid', 'split', 38, 38, 'adhoc'),
    card('圖書館動線', 'Library Traffic', 'crossings', 'ladder', 41, 43),
    card('跑腿費', 'Errand Fees', 'prefix', 'rich', 40, 39, 'math'),
  ], [
    card('接力賽的替補', 'Relay Reserves', 'climb', 'ladder', 53, 47, 'ds'),
    card('地下管道', 'Underground Pipes', 'relay', 'split', 51, 46, 'ds'),
    card('重疊的校歌', 'School Song', 'border', 'narrow', 49, 45, 'dp'),
  ],
];

export const REGIONAL = {
  branches: [
    [card('月台標線', 'Platform Lines', 'runs', 'short', 16, 8),
     card('路跑分組', 'Race Heats', 'tally', 'short', 17, 8)],
    [card('轉乘折扣', 'Transfer Discount', 'pairs', 'split', 26, 23, 'math'),
     card('操場借道', 'Track Detour', 'slots', 'split', 24, 22)],
    [card('屋頂天線', 'Rooftop Aerials', 'bounds', 'split', 34, 32, 'greedy'),
     card('紅綠燈週期', 'Traffic Cycles', 'shifts', 'ladder', 32, 31, 'math')],
    [card('分站廣播', 'Station Announcements', 'relay', 'split', 43, 40, 'dp'),
     card('手扶梯兩側', 'Escalator Etiquette', 'crossings', 'split', 40, 38, 'greedy')],
    [card('地下街閘門', 'Arcade Gates', 'leaves', 'split', 55, 46, 'ds'),
     card('河濱逆風', 'Riverside Headwind', 'climb', 'ladder', 53, 49, 'ds')],
  ],
  strings: [
    [card('跑馬燈換行', 'Marquee Breaks', 'echoes', 'short', 15, 8),
     card('集點換色', 'Color Streak', 'runs', 'narrow', 14, 8)],
    [card('影印店佇列', 'Copy Shop Queue', 'prefix', 'short', 22, 19),
     card('校慶找零', 'Festival Change', 'pairs', 'split', 23, 21)],
    [card('刪掉重複段落', 'Repeated Paragraphs', 'border', 'ladder', 30, 30),
     card('雨天備案', 'Rain Plan', 'rearrange', 'narrow', 29, 33, 'greedy')],
    [card('摺疊站牌', 'Folding Signs', 'echoes', 'split', 38, 39, 'ds'),
     card('改號通知', 'Number Changes', 'crossings', 'ladder', 39, 38, 'adhoc')],
    [card('河岸留言牆', 'Riverside Messages', 'border', 'split', 52, 47, 'dp'),
     card('轉運站的失物', 'Lost in Transit', 'prefix', 'split', 50, 46, 'greedy')],
  ],
  geometry: [
    [card('餘數徽章', 'Remainder Badges', 'squares', 'short', 16, 7),
     card('週期票根', 'Periodic Stubs', 'digits', 'narrow', 15, 7)],
    [card('逆風列車', 'Against the Wind', 'distance', 'short', 25, 18, 'math'),
     card('分組上車', 'Board in Groups', 'budget', 'narrow', 24, 17)],
    [card('風箏的影子', 'Kite Shadows', 'bounds', 'split', 33, 27, 'math'),
     card('操場對角線', 'Diagonal Sprint', 'squares', 'ladder', 34, 28, 'geometry')],
    [card('搶修時窗', 'Repair Windows', 'slots', 'narrow', 40, 34, 'ds'),
     card('端點的約定', 'Endpoint Pact', 'bounds', 'split', 42, 37, 'greedy')],
    [card('島嶼交換日', 'Island Exchange', 'rearrange', 'narrow', 55, 41, 'math'),
     card('對折幾次', 'Repeated Folds', 'climb', 'ladder', 54, 43, 'geometry')],
  ],
  networks: [
    [card('班車到站', 'The Shuttle Arrives', 'runs', 'short', 15, 8),
     card('計時卡', 'Clock Cards', 'digits', 'short', 17, 8)],
    [card('彩排順序', 'Rehearsal Order', 'slots', 'split', 24, 21),
     card('叫號時間', 'Queue Times', 'prefix', 'short', 22, 20)],
    [card('步道盡頭', 'Trail Ends', 'leaves', 'split', 31, 33),
     card('水管接力', 'Pipe Relay', 'relay', 'split', 32, 32)],
    [card('路口車流', 'Junction Traffic', 'crossings', 'ladder', 39, 40, 'adhoc'),
     card('廣場巡查', 'Square Patrol', 'grid', 'split', 38, 39, 'ds')],
    [card('纜車運轉圖', 'Gondola Diagram', 'relay', 'split', 52, 48, 'dp'),
     card('環山道路', 'Mountain Ring', 'shifts', 'ladder', 51, 46, 'graph')],
  ],
  grids: [
    [card('港口燈色', 'Harbor Lights', 'tally', 'short', 15, 7),
     card('船名縮寫', 'Ship Initials', 'echoes', 'short', 17, 9)],
    [card('貨櫃編號', 'Container IDs', 'digits', 'short', 21, 20),
     card('拼接信號旗', 'Signal Flags', 'runs', 'split', 22, 21)],
    [card('船塢排班', 'Shipyard Shifts', 'rearrange', 'narrow', 30, 28, 'greedy'),
     card('珊瑚群落', 'Coral Colonies', 'grid', 'rich', 31, 33)],
    [card('空拍碼頭', 'Dock Survey', 'bounds', 'split', 40, 39, 'graph'),
     card('迷途的拖船', 'Lost Tugboat', 'grid', 'ladder', 39, 40, 'dp')],
    [card('燈海方陣', 'Parade Formation', 'rearrange', 'split', 51, 46, 'math'),
     card('浮橋維護', 'Floating Bridges', 'leaves', 'split', 53, 49, 'ds')],
  ],
  precision: [
    [card('門票末碼', 'Ticket Check Digit', 'digits', 'short', 13, 6),
     card('班級代碼', 'Class Codes', 'runs', 'narrow', 15, 7)],
    [card('缺席名單', 'Absence List', 'tally', 'short', 20, 17),
     card('布袋印花', 'Bag Prints', 'echoes', 'short', 22, 18)],
    [card('土壤讀數', 'Soil Readings', 'squares', 'rich', 30, 28, 'adhoc'),
     card('換算表', 'Conversion Chart', 'prefix', 'ladder', 29, 30, 'math')],
    [card('稽核流水號', 'Serial Audit', 'digits', 'split', 39, 40, 'dp'),
     card('姓名縮排', 'Name Indentation', 'border', 'split', 40, 38, 'ds')],
    [card('倉庫帳本', 'Warehouse Ledger', 'pairs', 'ladder', 52, 49, 'math'),
     card('車票排版', 'Ticket Typesetting', 'shifts', 'split', 53, 47, 'string')],
  ],
  stages: [
    [card('招牌換色', 'Sign Colors', 'runs', 'short', 16, 7),
     card('每日總量', 'Daily Totals', 'tally', 'short', 15, 7)],
    [card('巷弄里程', 'Alley Mileage', 'prefix', 'rich', 23, 22),
     card('攤車接單', 'Cart Orders', 'slots', 'short', 24, 20)],
    [card('座位留空', 'Seats Apart', 'shifts', 'ladder', 31, 32),
     card('古蹟階梯', 'Old Steps', 'climb', 'rich', 32, 32)],
    [card('水圳灌溉', 'Canal Flow', 'prefix', 'ladder', 40, 39, 'dp'),
     card('街區連廊', 'Covered Walks', 'grid', 'ladder', 39, 41, 'ds')],
    [card('繞境打卡點', 'Procession Stops', 'climb', 'ladder', 53, 47, 'graph'),
     card('夜市分段', 'Night Market Sections', 'shifts', 'ladder', 51, 48, 'ds')],
  ],
  smallInputs: [
    [card('海風觀測', 'Sea Breeze', 'tally', 'short', 13, 7),
     card('重複站名', 'Duplicate Stops', 'echoes', 'short', 15, 8)],
    [card('雙人獨木舟', 'Tandem Canoes', 'pairs', 'rich', 23, 20),
     card('兩排石子', 'Pebble Rows', 'distance', 'short', 21, 20)],
    [card('漂流木刻字', 'Driftwood Letters', 'border', 'rich', 32, 31),
     card('辨認鳥鳴', 'Bird Calls', 'echoes', 'ladder', 31, 32, 'adhoc')],
    [card('縱谷取景', 'Valley Frames', 'bounds', 'rich', 40, 39, 'math'),
     card('山徑足跡', 'Trail Marks', 'climb', 'rich', 39, 38)],
    [card('雲層紀錄', 'Cloud Records', 'crossings', 'ladder', 52, 47, 'dp'),
     card('遠方的回音', 'Distant Echoes', 'border', 'rich', 53, 48, 'dp')],
  ],
  scheduling: [
    [card('登船時段', 'Boarding Times', 'runs', 'short', 15, 7),
     card('分送水壺', 'Bottle Run', 'tally', 'short', 16, 8)],
    [card('補給站採購', 'Supply Shopping', 'budget', 'short', 22, 17),
     card('共乘集合點', 'Carpool Pickup', 'distance', 'narrow', 25, 18)],
    [card('趕船的旅客', 'Catch the Ferry', 'slots', 'split', 30, 31),
     card('站牌順序', 'Stop Order', 'crossings', 'ladder', 32, 30)],
    [card('島上接駁', 'Island Shuttle', 'shifts', 'split', 39, 39, 'greedy'),
     card('區間票價', 'Zone Fares', 'prefix', 'ladder', 41, 38, 'greedy')],
    [card('海岸補給線', 'Coastal Supply Line', 'relay', 'split', 52, 46, 'greedy'),
     card('候潮航班', 'Tidal Timetable', 'slots', 'ladder', 53, 47, 'ds')],
  ],
} satisfies Record<string, Pools>;

export type RegionalStyle = keyof typeof REGIONAL;
export const STYLE_IDS = Object.keys(REGIONAL) as RegionalStyle[];

export interface RegionalMix {
  main: RegionalStyle;
  secondary: RegionalStyle;
}
