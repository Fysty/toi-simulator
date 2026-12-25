import { card, type CampCard } from './cards.ts';

// The second stage shuffles all four bands. Each pair of mocks includes
// three or four constructions or protocols with graded objectives.
export const SECOND: CampCard[][] = [
  [
    card('巡迴書箱', 'Traveling Book Crates', 'prefix', 'cross', 54, 76, [9, 12, 18, 26, 35], 'greedy'),
    card('紙窗剪影', 'Paper Silhouettes', 'bounds', 'split', 58, 85, [10, 18, 27, 45], 'greedy'),
    card('山間中繼站', 'Mountain Repeaters', 'relay', 'branch', 59, 88, [11, 17, 20, 21, 31], 'graph', 'dp'),
    card('借來的音節', 'Borrowed Syllables', 'border', 'layered', 61, 87, [5, 9, 16, 18, 22, 30], 'ds'),
    card('平行的梯田', 'Parallel Terraces', 'shifts', 'range', 63, 91, [6, 20, 18, 23, 33], 'math'),
    card('兩側看臺', 'Opposite Stands', 'teams', 'optimum', 56, 82, [9, 38, 20, 33], 'adhoc', 'greedy'),
    card('錯頻廣播', 'Off Frequency', 'radio', 'budget', 60, 86, [7, 26, 27, 40], 'math'),
    card('展館參觀順序', 'Exhibition Route', 'tour', 'improve', 62, 90, [36, 14, 17, 33], 'greedy', 'graph'),
  ], [
    card('雪線以下', 'Below the Snow Line', 'leaves', 'layered', 66, 97, [6, 10, 11, 16, 26, 31], 'greedy'),
    card('環狀印刷機', 'Circular Press', 'digits', 'cross', 68, 94, [9, 12, 17, 21, 41], 'string'),
    card('燈號變換', 'Changing Signals', 'runs', 'branch', 72, 102, [8, 19, 18, 25, 30], 'math', 'dp'),
    card('散場的人潮', 'Dispersing Crowds', 'crossings', 'range', 74, 101, [7, 19, 9, 29, 36], 'dp'),
    card('湧泉公園', 'Spring Park', 'roads', 'nested', 70, 105, [3, 7, 9, 14, 15, 20, 32], 'ds'),
    card('量測誤差', 'Measurement Error', 'probe', 'protocol', 67, 91, [14, 18, 29, 39], 'math', 'ds'),
    card('墨水供應', 'Ink Supply', 'palette', 'optimum', 71, 101, [9, 27, 18, 46], 'adhoc', 'graph'),
    card('開關工廠', 'Switch Factory', 'gates', 'budget', 73, 96, [6, 19, 30, 45], 'adhoc', 'math'),
  ], [
    card('穿梭隧道', 'Shuttle Tunnels', 'roads', 'network', 78, 111, [6, 10, 25, 21, 38], 'dp'),
    card('刪節號的距離', 'Ellipsis Distance', 'echoes', 'layered', 81, 118, [4, 9, 15, 17, 25, 30], 'dp'),
    card('峰頂的望遠鏡', 'Summit Telescopes', 'climb', 'branch', 83, 114, [9, 18, 23, 17, 33], 'ds'),
    card('航道的交點', 'Crossing Lanes', 'bounds', 'cross', 85, 119, [6, 12, 14, 23, 45], 'ds'),
    card('深海通訊', 'Deep Sea Protocol', 'radio', 'budget', 80, 106, [5, 25, 30, 40], 'string'),
    card('混音控制臺', 'Mixing Console', 'gates', 'protocol', 77, 100, [11, 21, 32, 36], 'math', 'adhoc'),
    card('地質鑽探', 'Core Samples', 'probe', 'budget', 82, 108, [4, 20, 23, 53], 'ds', 'math'),
    card('交換學生宿舍', 'Exchange Dormitories', 'teams', 'improve', 84, 112, [23, 18, 23, 36], 'adhoc', 'dp'),
  ], [
    card('跨海輸電網', 'Offshore Power Grid', 'roads', 'nested', 91, 126, [3, 5, 8, 13, 14, 21, 36], 'ds'),
    card('轉乘的代價', 'Cost of a Transfer', 'slots', 'layered', 87, 117, [4, 7, 12, 16, 22, 39], 'ds', 'dp'),
    card('雙月潮汐', 'Twin Moon Tides', 'pairs', 'range', 94, 127, [5, 16, 13, 25, 41], 'math'),
    card('消逝的文稿', 'Fading Manuscript', 'border', 'branch', 96, 123, [7, 13, 21, 24, 35], 'math'),
    card('盲區探測', 'Blind Spot', 'probe', 'protocol', 89, 114, [12, 23, 26, 39], 'graph'),
    card('軌道間的耳語', 'Whispers in Orbit', 'radio', 'protocol', 98, 129, [9, 17, 26, 48], 'adhoc', 'math'),
    card('巡守隊換班', 'Changing the Guard', 'tour', 'optimum', 93, 123, [5, 26, 17, 52], 'graph', 'greedy'),
    card('光譜修復', 'Restoring the Spectrum', 'palette', 'improve', 95, 121, [21, 16, 24, 39], 'math'),
  ],
];
