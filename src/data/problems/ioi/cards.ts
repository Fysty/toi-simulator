import type { Text, TopicId } from '../../../core/types.ts';
import { PLANS, type FamilyFor, type Plan } from '../international.ts';

// Constraints, points and skill requirements are parallel arrays. Size
// limits can cross a special case, so these are increments, not milestones.
export const IOI_PLANS = {
  ...PLANS,
  towers: ['small', 'unitPath', 'base', 'path', 'middle', 'unit', 'large', 'full'],
  steps: ['small', 'mini', 'base', 'joint', 'special', 'middle', 'wide', 'large', 'full'],
  fine: ['small', 'mini', 'early', 'base', 'joint', 'special', 'middle', 'wide', 'large', 'full'],
  range: ['small', 'mini', 'base', 'middle', 'wide', 'large', 'full'],
} as const;

type Layout = keyof typeof IOI_PLANS;
type Family<P extends Layout> = P extends Plan ? FamilyFor<P> : P extends 'towers' ? 'weighted' : FamilyFor<'ladder'>;
type Values<P extends Layout> = number[] & { length: typeof IOI_PLANS[P]['length'] };
type Format = 'ordinary' | 'interactive' | 'construction' | 'communication' | 'circuit' | 'output';

export interface IoiCard {
  name: Text;
  format: Format;
  family: Family<Layout>;
  plan: Layout;
  primary: TopicId;
  secondary: TopicId;
  readMinutes: number;
  minutes: number;
  points: number[];
  requirements: number[];
  difficulty: number;
}

function author(format: Format) {
  return <P extends Layout>(
    zh: string, en: string, family: Family<P>, plan: P, primary: TopicId, secondary: TopicId,
    readMinutes: number, minutes: number, points: Values<P>, requirements: Values<P>,
  ): IoiCard => ({
    name: { zh, en }, format, family, plan, primary, secondary, readMinutes, minutes,
    points, requirements, difficulty: requirements.at(-1)!,
  });
}

const task = author('ordinary');
const ask = author('interactive');
const build = author('construction');
const send = author('communication');
const circuit = author('circuit');
const output = author('output');

export const IOI: IoiCard[] = [
  // Graphs and trees
  task('訊號塔', 'Signal Towers', 'weighted', 'towers', 'graph', 'dp', 5, 165,
    [4, 5, 9, 12, 14, 15, 17, 24], [18, 28, 43, 55, 63, 74, 87, 98]),
  task('螢火蟲步道', 'Firefly Trail', 'relay', 'split', 'graph', 'greedy', 4, 76,
    [8, 8, 16, 16, 22, 30], [20, 32, 42, 49, 55, 65]),
  task('舊城纜車', 'Old Town Cable Cars', 'roads', 'bridges', 'graph', 'ds', 7, 159,
    [3, 5, 8, 9, 12, 15, 14, 16, 18], [24, 35, 44, 49, 57, 61, 69, 83, 97]),
  task('海岬列車', 'Cape Express', 'weighted', 'timber', 'graph', 'greedy', 6, 138,
    [7, 9, 11, 13, 12, 14, 16, 18], [33, 44, 49, 56, 62, 70, 80, 89]),
  task('浮冰', 'Drift Ice', 'grid', 'range', 'graph', 'adhoc', 4, 89,
    [7, 6, 11, 15, 13, 20, 28], [17, 32, 40, 46, 52, 62, 74]),
  task('地下河', 'Underground River', 'roads', 'network', 'graph', 'dp', 5, 117,
    [5, 10, 8, 16, 12, 14, 17, 18], [23, 37, 45, 51, 58, 66, 75, 84]),
  task('離巢', 'First Flight', 'leaves', 'parallel', 'graph', 'math', 6, 155,
    [4, 7, 12, 23, 12, 13, 29], [44, 53, 62, 69, 76, 88, 100]),
  task('雙向渡輪', 'Crossing Ferries', 'roads', 'bridges', 'graph', 'greedy', 8, 144,
    [4, 3, 7, 8, 9, 15, 11, 13, 30], [29, 38, 46, 51, 57, 63, 71, 84, 95]),
  task('黑松林', 'Black Pines', 'weighted', 'forest', 'graph', 'ds', 5, 151,
    [5, 7, 13, 11, 17, 20, 27], [24, 36, 46, 53, 60, 74, 93]),
  task('燈塔值班員', 'Lighthouse Keepers', 'relay', 'ladder', 'graph', 'dp', 4, 110,
    [6, 8, 10, 15, 21, 16, 24], [22, 39, 45, 55, 63, 71, 82]),
  task('河谷鐵路', 'Valley Railway', 'roads', 'network', 'graph', 'ds', 8, 175,
    [3, 4, 6, 5, 13, 10, 18, 41], [26, 47, 58, 66, 72, 80, 90, 99]),
  task('紅樹林', 'Mangroves', 'leaves', 'cross', 'graph', 'adhoc', 5, 125,
    [4, 6, 8, 10, 11, 16, 17, 28], [25, 35, 42, 49, 56, 61, 78, 90]),

  // Dynamic programming and optimization
  task('水庫', 'Reservoirs', 'shifts', 'cross', 'dp', 'greedy', 4, 119,
    [5, 7, 9, 8, 12, 15, 18, 26], [20, 32, 41, 47, 56, 63, 75, 84]),
  task('海邊的郵筒', 'Seaside Mailboxes', 'distance', 'ladder', 'dp', 'math', 5, 101,
    [4, 10, 9, 13, 20, 14, 30], [17, 37, 43, 51, 57, 66, 77]),
  task('玻璃溫室', 'Glasshouses', 'slots', 'steps', 'dp', 'ds', 7, 149,
    [3, 4, 9, 9, 14, 16, 10, 15, 20], [33, 44, 51, 57, 61, 66, 74, 82, 96]),
  task('遠征隊', 'Expedition', 'climb', 'fine', 'dp', 'graph', 4, 162,
    [3, 4, 5, 6, 5, 5, 13, 17, 13, 29], [21, 32, 47, 55, 60, 64, 71, 77, 89, 99]),
  task('環形劇場', 'Amphitheatre', 'shifts', 'branch', 'dp', 'adhoc', 6, 139,
    [6, 9, 17, 13, 20, 35], [43, 48, 56, 63, 74, 94]),
  task('冬季作息', 'Winter Schedule', 'slots', 'split', 'dp', 'greedy', 4, 82,
    [9, 7, 13, 18, 20, 33], [23, 37, 42, 50, 58, 72]),
  task('蜜蜂旅館', 'Bee Hotel', 'weighted', 'towers', 'dp', 'graph', 7, 166,
    [4, 8, 7, 13, 18, 13, 17, 20], [26, 38, 46, 51, 59, 65, 80, 100]),
  task('鐵琴', 'Glockenspiel', 'echoes', 'range', 'dp', 'string', 5, 112,
    [5, 6, 14, 13, 16, 19, 27], [22, 36, 46, 52, 61, 72, 86]),
  task('星圖', 'Star Chart', 'grid', 'parallel', 'dp', 'geometry', 7, 142,
    [6, 11, 10, 13, 15, 17, 28], [38, 46, 53, 58, 66, 78, 93]),
  task('雨季遷徙', 'Monsoon Migration', 'climb', 'ladder', 'dp', 'ds', 5, 137,
    [5, 9, 13, 15, 17, 18, 23], [28, 39, 47, 55, 61, 74, 88]),

  // Data structures and offline queries
  task('行李轉盤', 'Baggage Carousel', 'crossings', 'ladder', 'ds', 'greedy', 5, 99,
    [5, 9, 12, 13, 16, 18, 27], [23, 34, 40, 48, 55, 66, 76]),
  task('博物館的鑰匙', 'Museum Keys', 'prefix', 'steps', 'ds', 'dp', 6, 145,
    [4, 5, 8, 10, 11, 14, 9, 15, 24], [31, 42, 47, 53, 62, 66, 74, 81, 96]),
  task('纜線維修', 'Cable Maintenance', 'weighted', 'timber', 'ds', 'graph', 8, 170,
    [4, 8, 10, 14, 15, 14, 16, 19], [30, 44, 51, 58, 63, 69, 81, 99]),
  task('天文臺日誌', 'Observatory Log', 'pairs', 'range', 'ds', 'math', 4, 121,
    [6, 8, 13, 15, 14, 17, 27], [20, 35, 46, 53, 61, 76, 86]),
  task('折返點', 'Turning Points', 'climb', 'fine', 'ds', 'dp', 5, 150,
    [3, 5, 5, 7, 8, 8, 14, 16, 16, 18], [25, 34, 40, 46, 51, 57, 61, 68, 79, 95]),
  task('等高線', 'Contour Lines', 'bounds', 'branch', 'ds', 'geometry', 7, 159,
    [4, 7, 11, 17, 26, 35], [48, 55, 62, 67, 76, 98]),
  task('飛鳥計數器', 'Bird Counter', 'prefix', 'split', 'ds', 'adhoc', 5, 116,
    [6, 10, 14, 13, 22, 35], [24, 39, 46, 53, 65, 81]),
  task('無人月臺', 'Empty Platform', 'slots', 'cross', 'ds', 'greedy', 6, 143,
    [3, 6, 8, 11, 11, 16, 20, 25], [28, 39, 49, 54, 62, 71, 81, 92]),

  // Greedy and observations
  task('彩色廣場', 'Color Square', 'grid', 'split', 'adhoc', 'greedy', 4, 68,
    [10, 6, 13, 16, 20, 35], [15, 26, 35, 43, 52, 68]),
  task('搬家日', 'Moving Day', 'budget', 'branch', 'greedy', 'adhoc', 4, 73,
    [7, 10, 14, 8, 22, 39], [18, 32, 42, 46, 53, 61]),
  task('最後一班船', 'Last Boat', 'slots', 'parallel', 'greedy', 'ds', 4, 105,
    [6, 9, 12, 12, 14, 17, 30], [22, 37, 44, 56, 61, 73, 82]),
  task('鐘擺', 'Pendulums', 'distance', 'range', 'adhoc', 'math', 5, 123,
    [4, 8, 10, 18, 13, 14, 33], [22, 36, 49, 59, 70, 79, 93]),
  task('港口的旗子', 'Harbor Flags', 'runs', 'ladder', 'greedy', 'dp', 5, 98,
    [8, 10, 9, 17, 15, 13, 28], [20, 35, 47, 50, 56, 65, 77]),
  task('迷路的羊群', 'Lost Flock', 'leaves', 'split', 'adhoc', 'graph', 5, 112,
    [5, 7, 12, 15, 22, 39], [24, 37, 45, 54, 65, 86]),
  task('空中的階梯', 'Sky Steps', 'crossings', 'cross', 'greedy', 'math', 7, 147,
    [3, 4, 8, 12, 13, 15, 29, 16], [33, 44, 52, 61, 66, 70, 77, 97]),
  task('熄燈時間', 'Lights Out', 'tally', 'parallel', 'adhoc', 'ds', 6, 120,
    [4, 7, 11, 15, 13, 16, 34], [26, 41, 51, 63, 69, 77, 90]),

  // Mathematics and games
  task('石子遊戲', 'Skipping Stones', 'squares', 'ladder', 'math', 'adhoc', 4, 92,
    [8, 8, 12, 11, 19, 14, 28], [18, 33, 44, 52, 57, 65, 75]),
  task('影子日晷', 'Sundials', 'distance', 'parallel', 'math', 'geometry', 6, 133,
    [6, 9, 12, 15, 14, 18, 26], [33, 45, 50, 56, 68, 77, 92]),
  task('十進位時鐘', 'Decimal Clocks', 'digits', 'fine', 'math', 'dp', 5, 155,
    [3, 3, 4, 5, 5, 7, 10, 11, 15, 37], [19, 37, 52, 63, 70, 76, 82, 89, 95, 100]),
  task('幸運號碼', 'Lucky Numbers', 'pairs', 'branch', 'math', 'greedy', 4, 107,
    [6, 9, 10, 15, 20, 40], [24, 40, 47, 56, 65, 83]),
  task('多面骰', 'Many-sided Dice', 'squares', 'range', 'math', 'ds', 6, 135,
    [3, 7, 9, 15, 13, 22, 31], [32, 52, 60, 70, 79, 87, 98]),
  task('紙牌屋', 'House of Cards', 'shifts', 'split', 'math', 'dp', 5, 131,
    [4, 6, 9, 21, 20, 40], [25, 39, 49, 62, 72, 91]),

  // Strings and sequences
  task('古代文字', 'Ancient Script', 'border', 'steps', 'string', 'dp', 5, 143,
    [5, 6, 9, 11, 14, 9, 11, 15, 20], [25, 32, 43, 48, 60, 67, 74, 84, 94]),
  task('銀色唱片', 'Silver Record', 'echoes', 'branch', 'string', 'adhoc', 4, 88,
    [9, 12, 14, 12, 21, 32], [20, 35, 42, 51, 60, 73]),
  task('結繩記事', 'Knotted Records', 'runs', 'range', 'string', 'greedy', 5, 123,
    [5, 6, 12, 16, 13, 17, 31], [22, 38, 48, 56, 64, 77, 87]),
  task('口述歷史', 'Oral History', 'border', 'cross', 'string', 'ds', 8, 177,
    [3, 4, 5, 7, 10, 14, 18, 39], [26, 48, 65, 72, 79, 85, 94, 100]),
  task('迴文詩', 'Mirror Verse', 'echoes', 'parallel', 'string', 'math', 6, 142,
    [4, 8, 10, 17, 11, 16, 34], [35, 47, 55, 63, 71, 85, 96]),

  // Geometry and grids
  task('方形池塘', 'Square Pond', 'bounds', 'split', 'geometry', 'adhoc', 4, 90,
    [8, 7, 13, 16, 21, 35], [17, 34, 41, 51, 58, 74]),
  task('碎裂的冰面', 'Cracked Ice', 'grid', 'steps', 'geometry', 'graph', 7, 161,
    [4, 5, 9, 8, 10, 14, 12, 15, 23], [26, 36, 46, 50, 56, 61, 69, 82, 98]),
  task('空中花園', 'Hanging Gardens', 'bounds', 'range', 'geometry', 'ds', 6, 130,
    [4, 9, 10, 16, 11, 18, 32], [23, 34, 44, 56, 65, 78, 88]),
  task('月光剪影', 'Moonlit Silhouettes', 'bounds', 'cross', 'geometry', 'math', 7, 151,
    [5, 6, 9, 14, 16, 14, 15, 21], [32, 43, 50, 56, 64, 69, 80, 95]),
  task('馬賽克工坊', 'Tile Workshop', 'grid', 'fine', 'geometry', 'dp', 6, 165,
    [3, 3, 5, 8, 7, 12, 10, 13, 14, 25], [24, 37, 45, 52, 60, 66, 74, 82, 90, 99]),

  // Interactive tasks. The score depends on the maximum number of queries.
  ask('測深器', 'Depth Gauge', 'probe', 'protocol', 'adhoc', 'math', 6, 97,
    [12, 20, 27, 41], [30, 46, 60, 76]),
  ask('失落的音符', 'Lost Notes', 'probe', 'budget', 'greedy', 'ds', 7, 124,
    [5, 10, 21, 29, 35], [23, 42, 55, 68, 86]),
  ask('深山隧道', 'Mountain Tunnel', 'probe', 'compression', 'graph', 'adhoc', 8, 144,
    [22, 36, 42], [46, 61, 91]),
  ask('岩層', 'Rock Strata', 'probe', 'budget', 'ds', 'greedy', 7, 155,
    [5, 10, 20, 23, 42], [27, 43, 53, 72, 97]),
  ask('候鳥的隊形', 'Flight Formation', 'probe', 'protocol', 'math', 'graph', 9, 167,
    [6, 24, 30, 40], [36, 52, 69, 100]),
  ask('尋找極光', 'Finding Aurora', 'probe', 'budget', 'geometry', 'adhoc', 7, 136,
    [7, 8, 25, 35, 25], [24, 39, 53, 74, 94]),

  // Constructions can score for a feasible answer before optimization.
  build('慶典遊行', 'Parade', 'tour', 'improve', 'greedy', 'graph', 5, 89,
    [20, 18, 24, 38], [25, 44, 57, 75]),
  build('彩帶', 'Streamers', 'palette', 'construct', 'adhoc', 'greedy', 5, 116,
    [12, 8, 20, 16, 19, 25], [22, 37, 48, 59, 71, 83]),
  build('拔河', 'Tug of War', 'teams', 'optimum', 'dp', 'math', 6, 139,
    [5, 10, 18, 25, 42], [30, 43, 58, 74, 92]),
  build('壁畫修復', 'Restoring Murals', 'palette', 'optimum', 'graph', 'adhoc', 8, 166,
    [4, 14, 21, 25, 36], [28, 42, 55, 73, 99]),
  build('花車巡禮', 'Flower Floats', 'tour', 'construct', 'graph', 'ds', 7, 150,
    [9, 11, 12, 19, 23, 26], [33, 48, 57, 65, 77, 96]),
  build('同桌的朋友', 'Tablemates', 'teams', 'improve', 'adhoc', 'math', 5, 122,
    [15, 24, 26, 35], [25, 48, 65, 88]),

  // Communication, circuits and output-only optimization
  send('遠方的朋友', 'Distant Friends', 'radio', 'protocol', 'adhoc', 'string', 9, 164,
    [9, 21, 40, 30], [32, 56, 75, 99]),
  send('山頂的來信', 'Summit Letters', 'radio', 'budget', 'string', 'math', 7, 133,
    [4, 9, 21, 26, 40], [26, 44, 56, 72, 89]),
  circuit('螢光幕', 'Fluorescent Display', 'gates', 'compression', 'math', 'dp', 8, 158,
    [16, 24, 60], [42, 68, 98]),
  circuit('夜間電車', 'Night Tram', 'gates', 'budget', 'dp', 'adhoc', 7, 138,
    [5, 12, 19, 23, 41], [28, 47, 59, 73, 93]),
  output('海岸勘查', 'Coastal Survey', 'tour', 'construct', 'greedy', 'geometry', 5, 141,
    [12, 8, 11, 19, 20, 30], [22, 39, 53, 64, 78, 95]),
  output('花園拼畫', 'Garden Patterns', 'palette', 'improve', 'adhoc', 'math', 6, 125,
    [17, 23, 29, 31], [24, 46, 65, 87]),
];
