import { TIERS_CONFIG, type ItemTierConfig } from './gameData';

export type ItemTierDef = ItemTierConfig;

export const MAX_TIER = TIERS_CONFIG.length;
export const ITEM_TIERS: readonly ItemTierDef[] = TIERS_CONFIG;

export function getTierDef(tier: number): ItemTierDef {
  const clamped = Math.max(1, Math.min(MAX_TIER, Math.floor(tier)));
  return ITEM_TIERS[clamped - 1];
}
