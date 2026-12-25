import { card, type CampCard } from './cards.ts';

// Difficulty bands, not lettered slots. The two mocks draw from the same
// pool. The first band also supplies the first mock's opening problem.
export const FIRST: CampCard[][] = [
  [
    card('末班纜車', 'Last Cable Car', 'slots', 'split', 43, 61, [13, 21, 26, 40], 'ds'),
    card('沿岸倉庫', 'Coastal Depots', 'distance', 'cross', 46, 69, [8, 12, 21, 27, 32], 'math'),
    card('逆風接力', 'Headwind Relay', 'climb', 'range', 48, 72, [7, 17, 12, 31, 33], 'greedy'),
    card('天台水塔', 'Rooftop Tanks', 'relay', 'split', 47, 66, [11, 16, 32, 41], 'dp'),
    card('夜班編輯', 'Night Editors', 'shifts', 'layered', 49, 73, [6, 10, 13, 20, 24, 27]),
    card('飄移的月台', 'Drifting Platforms', 'crossings', 'range', 51, 76, [8, 18, 17, 22, 35], 'greedy'),
    card('迎新分隊', 'Welcome Teams', 'teams', 'optimum', 45, 65, [12, 38, 15, 35], 'greedy'),
    card('燈節長廊', 'Lantern Walk', 'palette', 'improve', 50, 71, [35, 12, 23, 30], 'adhoc', 'greedy'),
  ], [
    card('鐵路重建', 'Rebuilding the Railway', 'roads', 'network', 58, 84, [7, 11, 22, 25, 35], 'ds'),
    card('交錯的倒影', 'Interleaved Reflections', 'border', 'cross', 56, 76, [6, 9, 23, 22, 40], 'dp'),
    card('舞台升降機', 'Stage Lifts', 'prefix', 'branch', 61, 91, [9, 17, 23, 20, 31], 'dp'),
    card('風箏的領空', 'Kite Airspace', 'bounds', 'range', 59, 88, [9, 15, 17, 20, 39], 'math'),
    card('兩端的序號', 'Serial Numbers', 'pairs', 'layered', 54, 81, [5, 7, 18, 15, 24, 31], 'ds', 'math'),
    card('寄錯的車票', 'Misdelivered Tickets', 'rearrange', 'split', 63, 87, [8, 26, 24, 42], 'math'),
    card('郵差的清單', 'Postal Rounds', 'tour', 'optimum', 57, 80, [9, 40, 16, 35], 'greedy', 'graph'),
    card('密封的樣本', 'Sealed Samples', 'probe', 'budget', 62, 89, [6, 24, 27, 43], 'adhoc', 'math'),
  ], [
    card('天井的回聲', 'Atrium Echo', 'echoes', 'branch', 67, 92, [12, 13, 20, 22, 33], 'ds'),
    card('潮間帶調查', 'Intertidal Survey', 'grid', 'layered', 71, 102, [5, 7, 17, 19, 21, 31], 'dp'),
    card('逆流航班', 'Upstream Flights', 'leaves', 'cross', 68, 98, [7, 9, 21, 22, 41], 'graph', 'dp'),
    card('展演檔期', 'Festival Calendar', 'slots', 'range', 73, 100, [6, 21, 16, 29, 28], 'greedy', 'ds'),
    card('無人值守的車站', 'Unstaffed Stations', 'roads', 'nested', 75, 110, [4, 7, 8, 16, 14, 18, 33], 'math'),
    card('最後一顆電晶體', 'The Last Transistor', 'gates', 'protocol', 66, 87, [11, 23, 28, 38], 'math'),
    card('島嶼間的電報', 'Island Telegrams', 'radio', 'budget', 70, 97, [8, 21, 24, 47], 'adhoc', 'string'),
    card('並行工地', 'Parallel Worksites', 'teams', 'improve', 74, 99, [29, 19, 21, 31], 'greedy', 'dp'),
  ], [
    card('星圖修訂', 'Revising the Star Map', 'bounds', 'layered', 79, 112, [4, 8, 19, 15, 23, 31], 'ds'),
    card('行星的尾跡', 'Planetary Trails', 'squares', 'branch', 82, 107, [10, 16, 16, 18, 40], 'dp'),
    card('跨年的列車', 'Midnight Express', 'climb', 'cross', 84, 116, [5, 8, 18, 24, 45], 'ds'),
    card('錯置的索引', 'Disordered Index', 'crossings', 'range', 88, 122, [6, 15, 18, 25, 36], 'math'),
    card('冷杉保護區', 'Fir Reserve', 'relay', 'layered', 86, 115, [4, 9, 11, 21, 24, 31], 'ds'),
    card('地底光纜', 'Buried Fiber', 'radio', 'protocol', 81, 108, [13, 22, 25, 40], 'ds'),
    card('迷霧中的航標', 'Beacons in the Fog', 'probe', 'budget', 90, 119, [4, 17, 30, 49], 'math', 'adhoc'),
    card('嵌花地磚', 'Inlaid Tiles', 'palette', 'optimum', 80, 113, [8, 25, 19, 48], 'adhoc', 'dp'),
  ],
];
