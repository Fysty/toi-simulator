// 區賽 regions: the 115學年度 資訊科 複賽 regions and their 全國決賽 places
// (47 in all; hackmd.io/@aacp/115nhspc_info, collected by students). Each game
// has a home region (state.region), where the player takes the 區賽.
//
// Schema: { id, zh, en, quota, field }
//   quota: 全國賽 places for 資訊科 (the region's top `quota` go to NHSPC)
//   field: [min, max] contestants in the region's 區賽 including the player,
//          rolled per year. User's notes: 「區賽人數 60~80」 for a typical
//          region; the small regions (2–4 places) are a game guess, scaled
//          down with their quota.
//   weight: how often a new game starts there (roughly the region's size).
import type { Region, RegionId } from '../core/types.ts';

export const REGIONS: Region[] = [
  { id: 'taipei', zh: '臺北區', en: 'Taipei', quota: 9, field: [70, 80], weight: 9 },
  { id: 'newTaipei', zh: '新北區', en: 'New Taipei', quota: 7, field: [60, 80], weight: 7 },
  { id: 'taoZhuMiao', zh: '桃竹苗區', en: 'Taoyuan–Hsinchu–Miaoli', quota: 7, field: [60, 80], weight: 7 },
  { id: 'zhongTou', zh: '中投區', en: 'Taichung–Nantou', quota: 7, field: [60, 80], weight: 7 },
  { id: 'kaohsiung', zh: '高雄區', en: 'Kaohsiung', quota: 5, field: [50, 65], weight: 5 },
  { id: 'zhangYunJia', zh: '彰雲嘉區', en: 'Changhua–Yunlin–Chiayi', quota: 4, field: [40, 55], weight: 4 },
  { id: 'tainan', zh: '臺南區', en: 'Tainan', quota: 4, field: [40, 55], weight: 4 },
  { id: 'east', zh: '東區', en: 'East (Yilan–Hualien–Taitung)', quota: 2, field: [20, 30], weight: 2 },
  { id: 'gaoPing', zh: '高屏區', en: 'Kaohsiung County–Pingtung–Penghu', quota: 2, field: [20, 30], weight: 2 },
];

export const REGION_BY_ID = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<RegionId, Region>;
