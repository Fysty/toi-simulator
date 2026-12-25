import type { Text, TopicId } from '../../../core/types.ts';
import type { FamilyId } from '../toiCamp/cards.ts';

export const STYLES = ['classic', 'insight', 'implementation', 'math', 'interactive', 'construction'] as const;
export type Style = typeof STYLES[number];

// One group is one score increment. Some plans deliberately have no
// general brute force. A score tier is a discrete approximation to a budget.
export const PLANS = {
  split: ['small', 'joint', 'base', 'special', 'middle', 'full'],
  ladder: ['small', 'base', 'joint', 'special', 'middle', 'large', 'full'],
  parallel: ['early', 'base', 'joint', 'special', 'middle', 'large', 'full'],
  cross: ['small', 'early', 'base', 'joint', 'special', 'middle', 'large', 'full'],
  branch: ['early', 'base', 'joint', 'special', 'middle', 'full'],
  network: ['small', 'path', 'base', 'joint', 'special', 'middle', 'large', 'full'],
  bridges: ['small', 'early', 'path', 'base', 'joint', 'special', 'middle', 'large', 'full'],
  forest: ['small', 'unitPath', 'path', 'unit', 'middle', 'light', 'full'],
  timber: ['unitPath', 'base', 'path', 'unit', 'middle', 'light', 'large', 'full'],
  protocol: ['special', 'loose', 'tight', 'full'],
  budget: ['small', 'special', 'loose', 'tight', 'full'],
  compression: ['loose', 'tight', 'full'],
  improve: ['valid', 'special', 'middle', 'full'],
  optimum: ['small', 'valid', 'special', 'middle', 'full'],
  construct: ['valid', 'joint', 'special', 'middle', 'large', 'full'],
} as const;

type Plan = keyof typeof PLANS;
export type Group = typeof PLANS[Plan][number];
type Protocol = 'radio' | 'probe' | 'gates';
type Checker = 'palette' | 'tour' | 'teams';
type FamilyFor<P extends Plan> =
  P extends 'protocol' | 'budget' | 'compression' ? Protocol :
  P extends 'improve' | 'optimum' | 'construct' ? Checker :
  P extends 'forest' | 'timber' ? 'weighted' :
  P extends 'network' | 'bridges' ? 'roads' :
  Exclude<FamilyId, Protocol | Checker | 'roads' | 'rearrange'>;

export interface ApioCard {
  name: Text;
  family: FamilyId | 'weighted';
  plan: Plan;
  primary: TopicId;
  secondary: TopicId;
  difficulty: number;
  minutes: number;
  points: number[];
  style: Style;
}

function author(style: Style) {
  return <P extends Plan>(
    zh: string, en: string, family: FamilyFor<P>, plan: P, primary: TopicId, secondary: TopicId,
    difficulty: number, minutes: number, points: number[] & { length: typeof PLANS[P]['length'] },
  ): ApioCard => ({ name: { zh, en }, family, plan, primary, secondary, difficulty, minutes, points, style });
}

const classic = author('classic');
const insight = author('insight');
const impl = author('implementation');
const math = author('math');
const interactive = author('interactive');
const build = author('construction');

// Each style spans all four difficulty bands. The committee can favour
// a technique without forcing the same difficulty or A/B/C order.
export const APIO: ApioCard[] = [
  classic('浮橋之間', 'Between Pontoons', 'slots', 'split', 'dp', 'greedy', 69, 86, [6, 8, 13, 14, 22, 37]),
  classic('森林鐵道', 'Forest Railway', 'weighted', 'forest', 'graph', 'dp', 74, 98, [4, 5, 12, 12, 13, 19, 35]),
  classic('滿潮時刻', 'At High Tide', 'crossings', 'parallel', 'ds', 'greedy', 77, 99, [5, 9, 10, 14, 18, 15, 29]),
  classic('隧道收費站', 'Tunnel Tolls', 'roads', 'network', 'graph', 'ds', 81, 113, [3, 7, 9, 8, 12, 16, 18, 27]),
  classic('霧中的信號', 'Signals in Fog', 'border', 'cross', 'string', 'dp', 84, 106, [4, 5, 8, 11, 13, 14, 17, 28]),
  classic('雁群南飛', 'Southbound Geese', 'climb', 'ladder', 'dp', 'ds', 88, 114, [4, 7, 10, 15, 17, 19, 28]),
  classic('極地環線', 'Polar Circuit', 'roads', 'bridges', 'graph', 'dp', 93, 128, [3, 4, 6, 8, 8, 14, 12, 18, 27]),
  classic('空港夜班', 'Red-eye Flights', 'shifts', 'parallel', 'dp', 'greedy', 98, 131, [3, 7, 9, 14, 15, 16, 36]),

  insight('收傘的順序', 'Folding Umbrellas', 'runs', 'branch', 'adhoc', 'greedy', 71, 72, [7, 9, 12, 13, 21, 38]),
  insight('無人的車廂', 'Empty Carriages', 'distance', 'ladder', 'greedy', 'math', 75, 83, [6, 10, 8, 16, 15, 17, 28]),
  insight('反方向的鐘', 'Counterclockwise', 'echoes', 'split', 'string', 'adhoc', 78, 79, [5, 6, 11, 19, 20, 39]),
  insight('空中市集', 'Market in the Sky', 'budget', 'parallel', 'greedy', 'ds', 82, 87, [4, 8, 13, 12, 14, 19, 30]),
  insight('颱風假', 'Typhoon Day', 'leaves', 'cross', 'adhoc', 'graph', 83, 90, [4, 4, 8, 7, 12, 18, 19, 28]),
  insight('玻璃迷宮', 'Glass Maze', 'grid', 'branch', 'graph', 'adhoc', 89, 98, [5, 8, 9, 19, 18, 41]),
  insight('晚霞的形狀', 'Shape of Dusk', 'bounds', 'parallel', 'geometry', 'adhoc', 91, 103, [3, 6, 8, 12, 14, 20, 37]),
  insight('風向標', 'Weather Vanes', 'relay', 'ladder', 'adhoc', 'graph', 97, 108, [4, 6, 12, 11, 16, 18, 33]),

  impl('潮間帶', 'Tidal Flats', 'grid', 'ladder', 'graph', 'ds', 70, 102, [6, 9, 11, 13, 17, 18, 26]),
  impl('海關紀錄', 'Customs Log', 'prefix', 'cross', 'ds', 'dp', 74, 107, [5, 6, 7, 10, 12, 16, 15, 29]),
  impl('升降月臺', 'Moving Platforms', 'roads', 'bridges', 'graph', 'greedy', 79, 119, [3, 5, 6, 8, 9, 10, 14, 17, 28]),
  impl('環島接力', 'Island Relay', 'slots', 'parallel', 'ds', 'greedy', 82, 116, [6, 8, 9, 16, 15, 19, 27]),
  impl('天文臺的圍籬', 'Observatory Fence', 'bounds', 'cross', 'geometry', 'ds', 85, 121, [4, 6, 7, 9, 13, 17, 18, 26]),
  impl('消失的車站', 'Vanishing Stations', 'weighted', 'timber', 'ds', 'graph', 89, 126, [3, 7, 8, 10, 13, 14, 17, 28]),
  impl('異體字典', 'Variant Dictionary', 'border', 'parallel', 'string', 'ds', 94, 132, [5, 7, 9, 11, 16, 21, 31]),
  impl('浮城航線', 'Airship Routes', 'roads', 'network', 'graph', 'geometry', 99, 142, [3, 5, 7, 9, 12, 15, 17, 32]),

  math('日蝕預報', 'Eclipse Forecast', 'digits', 'ladder', 'math', 'dp', 72, 80, [5, 11, 9, 14, 19, 17, 25]),
  math('交錯的腳印', 'Crossing Footprints', 'pairs', 'split', 'math', 'ds', 75, 88, [7, 10, 11, 16, 21, 35]),
  math('風鈴的音階', 'Chime Scales', 'squares', 'parallel', 'math', 'adhoc', 78, 87, [5, 8, 12, 13, 16, 19, 27]),
  math('無限長廊', 'Endless Corridor', 'shifts', 'cross', 'dp', 'math', 80, 96, [4, 7, 9, 8, 14, 15, 16, 27]),
  math('環形年曆', 'Circular Calendar', 'digits', 'branch', 'math', 'string', 85, 92, [4, 8, 13, 17, 18, 40]),
  math('影子的面積', 'Shadows at Noon', 'bounds', 'ladder', 'geometry', 'math', 87, 110, [3, 9, 12, 16, 14, 17, 29]),
  math('回聲的週期', 'Echo Periods', 'echoes', 'parallel', 'math', 'string', 92, 107, [4, 6, 11, 13, 14, 17, 35]),
  math('藍色等高線', 'Blue Contours', 'crossings', 'cross', 'math', 'ds', 98, 117, [3, 5, 8, 10, 11, 13, 18, 32]),

  interactive('失去聯絡', 'Out of Contact', 'radio', 'budget', 'adhoc', 'string', 72, 95, [5, 8, 20, 27, 40]),
  interactive('地底回音', 'Echoes Below', 'probe', 'protocol', 'greedy', 'adhoc', 75, 94, [9, 21, 30, 40]),
  interactive('備用電路', 'Spare Circuit', 'gates', 'budget', 'math', 'adhoc', 77, 103, [6, 9, 16, 24, 45]),
  interactive('深夜的電報', 'Midnight Telegram', 'radio', 'compression', 'string', 'math', 81, 104, [8, 17, 75]),
  interactive('沒有地圖的島', 'Uncharted Island', 'probe', 'budget', 'graph', 'ds', 84, 113, [4, 7, 18, 27, 44]),
  interactive('近地衛星', 'Low Orbit', 'radio', 'protocol', 'adhoc', 'math', 89, 111, [7, 16, 28, 49]),
  interactive('沉默的開關', 'Silent Switches', 'gates', 'protocol', 'math', 'dp', 94, 125, [6, 18, 25, 51]),
  interactive('水下聲納', 'Underwater Sonar', 'probe', 'budget', 'ds', 'adhoc', 99, 136, [3, 6, 15, 23, 53]),

  build('離島籃球賽', 'Island League', 'teams', 'construct', 'greedy', 'adhoc', 71, 89, [14, 8, 12, 15, 21, 30]),
  build('燈籠彩繪', 'Painting Lanterns', 'palette', 'optimum', 'graph', 'greedy', 74, 96, [7, 17, 14, 23, 39]),
  build('郵差的假日', 'Postal Holiday', 'tour', 'improve', 'adhoc', 'graph', 78, 98, [18, 17, 23, 42]),
  build('兩所學校', 'Two Schools', 'teams', 'optimum', 'dp', 'greedy', 82, 105, [6, 13, 18, 25, 38]),
  build('夜間導覽', 'Night Tour', 'tour', 'construct', 'graph', 'ds', 86, 112, [12, 7, 15, 17, 18, 31]),
  build('彩窗拼圖', 'Stained Glass', 'palette', 'improve', 'adhoc', 'math', 88, 110, [15, 17, 22, 46]),
  build('遷徙的鳥巢', 'Migrating Nests', 'teams', 'construct', 'math', 'adhoc', 91, 119, [10, 8, 14, 16, 19, 33]),
  build('繞境路線', 'Festival Procession', 'tour', 'optimum', 'greedy', 'graph', 97, 129, [4, 11, 18, 21, 46]),
];
