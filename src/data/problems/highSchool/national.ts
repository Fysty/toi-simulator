import { card, type Card } from './cards.ts';

// Draw one card per retained row. Omit up to two middle rows. Every year
// keeps the opening problem and the hardest two. Slots are shuffled after A.
export const NATIONAL: Card[][] = [
  [
    card('早餐投票', 'Breakfast Poll', 'tally', 'short', 17, 7),
    card('講義頁碼', 'Handout Pages', 'digits', 'short', 18, 9),
    card('傳球暗號', 'Pass Signals', 'echoes', 'narrow', 19, 9),
    card('晨間集合', 'Morning Assembly', 'runs', 'short', 16, 8),
    card('最後的零用錢', 'Pocket Money', 'budget', 'short', 21, 10),
  ], [
    card('補發獎狀', 'Replacement Awards', 'tally', 'short', 23, 12),
    card('月曆接縫', 'Calendar Seams', 'runs', 'narrow', 22, 11),
    card('斜坡上的家', 'A Home on a Hill', 'distance', 'short', 30, 20, 'math'),
    card('萬花尺', 'Spirograph', 'squares', 'split', 32, 21),
    card('演講換場', 'Stage Change', 'slots', 'narrow', 31, 18),
  ], [
    card('歡迎會座次', 'Reception Seating', 'rearrange', 'narrow', 34, 22, 'math'),
    card('剩下的拼圖', 'Leftover Pieces', 'pairs', 'split', 35, 24),
    card('堆疊色票', 'Stacked Swatches', 'prefix', 'ladder', 37, 26, 'adhoc'),
    card('浮標範圍', 'Buoy Range', 'bounds', 'short', 36, 24),
    card('語音導覽', 'Audio Guide', 'echoes', 'rich', 38, 24, 'adhoc'),
  ], [
    card('看板輪播', 'Rotating Billboards', 'shifts', 'ladder', 44, 32),
    card('提早下課', 'Early Dismissal', 'slots', 'split', 42, 30, 'ds'),
    card('折返的列車', 'Return Train', 'crossings', 'rich', 45, 34, 'greedy'),
    card('檔案校驗', 'File Checks', 'digits', 'split', 43, 32, 'string'),
    card('馬賽克拼貼', 'Mosaic', 'grid', 'rich', 41, 31, 'adhoc'),
  ], [
    card('校友會系譜', 'Alumni Tree', 'relay', 'split', 50, 37, 'ds'),
    card('地毯折角', 'Carpet Corners', 'bounds', 'fork', 49, 36, 'greedy'),
    card('不相鄰的廣告', 'Ad Breaks', 'shifts', 'ladder', 51, 39, 'greedy'),
    card('變調的旋律', 'Shifted Tune', 'border', 'split', 48, 37, 'dp'),
    card('延遲計息', 'Deferred Interest', 'prefix', 'fork', 53, 40, 'math'),
  ], [
    card('輪轉拼圖', 'Sliding Tiles', 'rearrange', 'split', 56, 39, 'greedy'),
    card('冷藏櫃租約', 'Cold Storage', 'slots', 'fork', 57, 42, 'ds'),
    card('消失的字幕', 'Missing Captions', 'border', 'ladder', 55, 43, 'ds'),
    card('並行水道', 'Parallel Canals', 'crossings', 'fork', 58, 42, 'geometry'),
    card('望遠鏡陣列', 'Telescope Array', 'squares', 'ladder', 56, 41, 'geometry'),
  ], [
    card('車站的兩端', 'Station Ends', 'leaves', 'fork', 62, 45, 'dp'),
    card('鋼索橋', 'Cable Bridge', 'climb', 'split', 60, 46, 'ds'),
    card('颱風警戒線', 'Storm Watch', 'bounds', 'narrow', 64, 44, 'math'),
    card('圓桌上的卡片', 'Cards in a Circle', 'digits', 'fork', 63, 48, 'dp'),
    card('候補序列', 'Waiting List', 'pairs', 'ladder', 61, 47, 'greedy'),
  ], [
    card('海底中繼器', 'Undersea Repeaters', 'relay', 'steep', 68, 51, 'greedy'),
    card('交錯的證詞', 'Interleaved Statements', 'echoes', 'fork', 67, 50, 'dp'),
    card('展廳的盲點', 'Gallery Blind Spots', 'bounds', 'split', 70, 48, 'ds'),
    card('分段採收', 'Staggered Harvest', 'shifts', 'fork', 69, 51, 'ds'),
    card('最晚的散場', 'Last Curtain Call', 'slots', 'ladder', 68, 49, 'dp'),
  ], [
    card('破碎的冰原', 'Broken Ice', 'grid', 'fork', 72, 54, 'ds'),
    card('分岔流星', 'Forked Meteor', 'climb', 'steep', 75, 56, 'graph'),
    card('重編族譜', 'Branch Reordering', 'rearrange', 'narrow', 71, 49, 'graph'),
    card('界碑遷移', 'Moving Boundaries', 'distance', 'fork', 74, 52, 'geometry'),
    card('雙向列印', 'Two-Way Printing', 'prefix', 'steep', 73, 54, 'string'),
  ], [
    card('迷路的聲波', 'Lost Sound Waves', 'border', 'steep', 78, 60, 'dp'),
    card('星盤的對稱軸', 'Stellar Symmetry', 'bounds', 'fork', 80, 58, 'math'),
    card('城市的脈搏', 'City Pulse', 'crossings', 'steep', 77, 59, 'graph'),
    card('週期的盡頭', 'End of a Cycle', 'digits', 'split', 79, 56, 'dp'),
    card('樹上的避難所', 'Canopy Shelters', 'leaves', 'fork', 80, 62, 'ds'),
  ], [
    card('漂移的等高線', 'Drifting Contours', 'climb', 'steep', 85, 64, 'geometry'),
    card('時光折返點', 'Turning Back Time', 'relay', 'fork', 84, 65, 'dp'),
    card('兩座訊號塔', 'Twin Towers', 'pairs', 'steep', 83, 62, 'math'),
    card('海市蜃樓', 'Fata Morgana', 'bounds', 'steep', 85, 65, 'graph'),
    card('反覆出現的信', 'Recurring Letters', 'border', 'fork', 84, 64, 'ds'),
  ],
];
