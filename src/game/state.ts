import {
  createInitialCustomers,
  DEFAULT_CUSTOMER_SLOTS,
  type CustomerOrder,
} from './customers';
import { GRID_CELL_COUNT } from './grid';
import {
  createInitialUpgradeLevels,
  getAutoMergeIntervalMsForLevel,
  getCoinMultiplierForLevel,
  getCustomerSlotsForLevel,
  getSpawnIntervalMsForLevel,
  getSpawnTierForLevel,
  type UpgradeLevels,
} from './upgrades';

export interface GridItem {
  id: number;
  tier: number;
}

export type GridCell = GridItem | null;

export interface GameState {
  version: number;
  grid: GridCell[];
  nextItemId: number;
  highestTier: number;
  totalMerges: number;
  tutorialDone: boolean;
  spawnIntervalMs: number;
  spawnElapsedMs: number;
  spawnTier: number;
  autoMergeIntervalMs: number;
  autoMergeElapsedMs: number;
  coins: number;
  totalCoinsEarned: number;
  customersServed: number;
  customerSlots: number;
  coinMultiplier: number;
  customers: CustomerOrder[];
  nextCustomerId: number;
  upgrades: UpgradeLevels;
  muted: boolean;
  lastSavedAt: number;
}

export const CURRENT_SAVE_VERSION = 3;
export const DEFAULT_SPAWN_INTERVAL_MS = 3000;

export function syncDerivedUpgradeStats(state: GameState): void {
  state.spawnIntervalMs = getSpawnIntervalMsForLevel(state.upgrades.fasterSpawn);
  state.autoMergeIntervalMs = getAutoMergeIntervalMsForLevel(state.upgrades.autoMerge);
  state.spawnTier = getSpawnTierForLevel(state.upgrades.spawnTier);
  state.customerSlots = getCustomerSlotsForLevel(state.upgrades.customerSlots);
  state.coinMultiplier = getCoinMultiplierForLevel(state.upgrades.coinMultiplier);
}

export function createInitialState(): GameState {
  const grid: GridCell[] = Array.from({ length: GRID_CELL_COUNT }, () => null);

  // Place two tier-1 Coffee Beans near center so the first merge is immediate and inviting.
  grid[11] = { id: 1, tier: 1 }; // Row 2, Col 1
  grid[13] = { id: 2, tier: 1 }; // Row 2, Col 3

  const upgrades = createInitialUpgradeLevels();
  const { customers, nextCustomerId } = createInitialCustomers(
    DEFAULT_CUSTOMER_SLOTS,
    1,
    1,
    1,
    grid
  );

  return {
    version: CURRENT_SAVE_VERSION,
    grid,
    nextItemId: 3,
    highestTier: 1,
    totalMerges: 0,
    tutorialDone: false,
    spawnIntervalMs: DEFAULT_SPAWN_INTERVAL_MS,
    spawnElapsedMs: 0,
    spawnTier: 1,
    autoMergeIntervalMs: 0,
    autoMergeElapsedMs: 0,
    coins: 0,
    totalCoinsEarned: 0,
    customersServed: 0,
    customerSlots: DEFAULT_CUSTOMER_SLOTS,
    coinMultiplier: 1,
    customers,
    nextCustomerId,
    upgrades,
    muted: false,
    lastSavedAt: Date.now(),
  };
}
