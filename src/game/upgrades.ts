import {
  UPGRADES_CONFIG,
  type UpgradeConfigItem,
  type UpgradeId,
} from './gameData';
import { STRINGS } from './strings';
import { getTierDef, MAX_TIER } from './tiers';

export type { UpgradeId };
export type UpgradeLevels = Record<UpgradeId, number>;
export type UpgradeDef = UpgradeConfigItem;

export const UPGRADE_DEFS: readonly UpgradeDef[] = UPGRADES_CONFIG.items;

const SPAWN_INTERVAL_TABLE_MS = UPGRADES_CONFIG.spawnIntervalMs;
const AUTO_MERGE_INTERVAL_TABLE_MS = UPGRADES_CONFIG.autoMergeIntervalMs;
const COIN_MULTIPLIER_TABLE = UPGRADES_CONFIG.coinMultiplierTable;

export function createInitialUpgradeLevels(): UpgradeLevels {
  return {
    fasterSpawn: 0,
    autoMerge: 0,
    spawnTier: 0,
    customerSlots: 0,
    coinMultiplier: 0,
  };
}

export function getUpgradeDef(id: UpgradeId): UpgradeDef {
  return UPGRADE_DEFS.find((d) => d.id === id) ?? UPGRADE_DEFS[0];
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number | null {
  const def = getUpgradeDef(id);
  if (currentLevel >= def.maxLevel) return null;
  const raw = def.baseCost * Math.pow(def.costMultiplier, currentLevel);
  if (raw < 100) return Math.round(raw);
  if (raw < 1000) return Math.round(raw / 5) * 5;
  return Math.round(raw / 25) * 25;
}

export function getSpawnIntervalMsForLevel(level: number): number {
  const idx = Math.max(0, Math.min(SPAWN_INTERVAL_TABLE_MS.length - 1, level));
  return SPAWN_INTERVAL_TABLE_MS[idx];
}

export function getAutoMergeIntervalMsForLevel(level: number): number {
  const idx = Math.max(0, Math.min(AUTO_MERGE_INTERVAL_TABLE_MS.length - 1, level));
  return AUTO_MERGE_INTERVAL_TABLE_MS[idx];
}

export function getSpawnTierForLevel(level: number): number {
  return Math.max(1, Math.min(MAX_TIER, 1 + Math.max(0, Math.floor(level))));
}

export function getCustomerSlotsForLevel(level: number): number {
  return Math.max(3, Math.min(5, 3 + Math.max(0, Math.floor(level))));
}

export function getCoinMultiplierForLevel(level: number): number {
  const idx = Math.max(0, Math.min(COIN_MULTIPLIER_TABLE.length - 1, level));
  return COIN_MULTIPLIER_TABLE[idx];
}

export function formatUpgradeEffect(id: UpgradeId, level: number): string {
  const def = getUpgradeDef(id);
  const isMax = level >= def.maxLevel;

  switch (id) {
    case 'fasterSpawn': {
      const cur = (getSpawnIntervalMsForLevel(level) / 1000)
        .toFixed(2)
        .replace(/\.?0+$/, '');
      if (isMax) return `${cur}s`;
      const next = (getSpawnIntervalMsForLevel(level + 1) / 1000)
        .toFixed(2)
        .replace(/\.?0+$/, '');
      return `${cur}s → ${next}s`;
    }
    case 'autoMerge': {
      const curMs = getAutoMergeIntervalMsForLevel(level);
      const curLabel =
        curMs === 0
          ? STRINGS.shop.off
          : `${(curMs / 1000).toFixed(1).replace(/\.0$/, '')}s`;
      if (isMax) return curLabel;
      const nextLabel = `${(getAutoMergeIntervalMsForLevel(level + 1) / 1000)
        .toFixed(1)
        .replace(/\.0$/, '')}s`;
      return `${curLabel} → ${nextLabel}`;
    }
    case 'spawnTier': {
      const curTier = getSpawnTierForLevel(level);
      if (isMax) return `${STRINGS.shop.tierPrefix}${curTier} (${getTierDef(curTier).name})`;
      const nextTier = getSpawnTierForLevel(level + 1);
      return `${STRINGS.shop.tierPrefix}${curTier} → ${STRINGS.shop.tierPrefix}${nextTier}`;
    }
    case 'customerSlots': {
      const cur = getCustomerSlotsForLevel(level);
      if (isMax) return `${cur} ${STRINGS.shop.slotsUnit}`;
      return `${cur} → ${getCustomerSlotsForLevel(level + 1)} ${STRINGS.shop.slotsUnit}`;
    }
    case 'coinMultiplier': {
      const cur = getCoinMultiplierForLevel(level);
      if (isMax) return `${cur.toFixed(2).replace(/\.?0+$/, '')}×`;
      const next = getCoinMultiplierForLevel(level + 1);
      return `${cur.toFixed(2).replace(/\.?0+$/, '')}× → ${next
        .toFixed(2)
        .replace(/\.?0+$/, '')}×`;
    }
  }
}

export function countAffordableUpgrades(
  coins: number,
  levels: UpgradeLevels
): number {
  let count = 0;
  for (const def of UPGRADE_DEFS) {
    const cost = getUpgradeCost(def.id, levels[def.id]);
    if (cost !== null && coins >= cost) {
      count++;
    }
  }
  return count;
}
