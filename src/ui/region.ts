// The game's home region, where the player takes the 區賽 (data/regions.ts).
import type { GameState, Region, Text } from '../core/types.ts';
import { REGION_BY_ID } from '../data/regions.ts';

type HasRegion = Pick<GameState, 'region'>;

/** The home region; null only for a state from before regions (the save migration gives old saves one). */
export const homeRegion = (game: HasRegion): Region | null => REGION_BY_ID[game.region] ?? null;

/**
 * A contest's name with the home region, for the 區賽 only. A short name gets it
 * in brackets (「區賽（新北區）」), the full one after a dot, since it already ends
 * in brackets (「區域資訊學科能力競賽（區賽）・新北區」).
 */
export function withRegion(name: Text, id: string, game: HasRegion, full = false): Text {
  const r = id === 'regional' ? homeRegion(game) : null;
  if (!r) return name;
  return full
    ? { zh: `${name.zh}・${r.zh}`, en: `${name.en} · ${r.en}` }
    : { zh: `${name.zh}（${r.zh}）`, en: `${name.en} (${r.en})` };
}
