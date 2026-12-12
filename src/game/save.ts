import {
  calculateOrderReward,
  createCustomerForSlot,
  CUSTOMER_PROFILES,
  reconcileImpossibleOrders,
  type CustomerOrder,
} from './customers';
import { GRID_CELL_COUNT } from './grid';
import {
  CURRENT_SAVE_VERSION,
  createInitialState,
  syncDerivedUpgradeStats,
  type GameState,
  type GridCell,
} from './state';
import { getTierDef, MAX_TIER } from './tiers';
import {
  createInitialUpgradeLevels,
  UPGRADE_DEFS,
  type UpgradeLevels,
} from './upgrades';

const SAVE_STORAGE_KEY = 'merge_cafe_save_v1';

export const MIN_OFFLINE_SECONDS = 30;
export const MAX_OFFLINE_SECONDS = 2 * 60 * 60; // 2 hours cap

export interface OfflineEarningsReport {
  elapsedSeconds: number;
  cappedSeconds: number;
  wasCapped: boolean;
  coinsEarned: number;
  coinsPerMinute: number;
}

export function formatAwayDuration(seconds: number, wasCapped = false): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  let text: string;
  if (hours > 0) {
    text = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  } else if (mins > 0) {
    text = `${mins}m`;
  } else {
    text = `${secs}s`;
  }

  return wasCapped ? `${text} (2h max)` : text;
}

export function calculateOfflineEarnings(
  state: GameState,
  nowMs = Date.now(),
  sinceMs = state.lastSavedAt
): OfflineEarningsReport | null {
  const hasPlayed =
    state.totalMerges > 0 ||
    state.customersServed > 0 ||
    state.coins > 0 ||
    state.highestTier > 1;
  if (!hasPlayed) {
    return null;
  }

  const rawElapsedSec = Math.floor((nowMs - sinceMs) / 1000);
  if (!Number.isFinite(rawElapsedSec) || rawElapsedSec < MIN_OFFLINE_SECONDS) {
    return null;
  }

  const wasCapped = rawElapsedSec > MAX_OFFLINE_SECONDS;
  const cappedSeconds = Math.min(rawElapsedSec, MAX_OFFLINE_SECONDS);

  const spawnsPerSecond = 1000 / Math.max(400, state.spawnIntervalMs);
  const spawnValue = getTierDef(state.spawnTier).baseReward;
  const highestValue = getTierDef(state.highestTier).baseReward;

  // Every upgrade (Faster Spawn, Spawn Tier, Coin Multiplier, Slots, Auto-Merge) improves idle income
  const slotFactor = 1 + Math.max(0, state.customerSlots - 3) * 0.22;
  const helperFactor = 1 + state.upgrades.autoMerge * 0.18;
  const blendedBase =
    spawnValue * 0.65 + Math.min(highestValue, spawnValue * 8) * 0.12;

  const coinsPerSecond = Math.max(
    0.15,
    spawnsPerSecond *
      blendedBase *
      0.25 *
      state.coinMultiplier *
      slotFactor *
      helperFactor
  );

  const coinsEarned = Math.max(1, Math.round(coinsPerSecond * cappedSeconds));
  const coinsPerMinute = Math.max(1, Math.round(coinsPerSecond * 60));

  return {
    elapsedSeconds: rawElapsedSec,
    cappedSeconds,
    wasCapped,
    coinsEarned,
    coinsPerMinute,
  };
}

export function saveGameState(state: GameState): void {
  try {
    state.lastSavedAt = Date.now();
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}

export function loadGameStateWithOffline(): {
  state: GameState;
  offlineEarnings: OfflineEarningsReport | null;
} {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return { state: createInitialState(), offlineEarnings: null };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { state: createInitialState(), offlineEarnings: null };
    }

    const data = parsed as Partial<GameState>;
    if (!Array.isArray(data.grid) || data.grid.length !== GRID_CELL_COUNT) {
      return { state: createInitialState(), offlineEarnings: null };
    }

    let maxId = 1;
    let computedHighest = 1;
    const seenIds = new Set<number>();
    const sanitizedGrid: GridCell[] = data.grid.map((cell) => {
      if (
        cell &&
        typeof cell === 'object' &&
        typeof cell.id === 'number' &&
        typeof cell.tier === 'number' &&
        Number.isFinite(cell.id) &&
        Number.isFinite(cell.tier)
      ) {
        const tier = Math.max(1, Math.min(MAX_TIER, Math.floor(cell.tier)));
        let id = Math.max(1, Math.floor(cell.id));
        if (seenIds.has(id)) {
          id = maxId++;
        }
        seenIds.add(id);
        if (id >= maxId) maxId = id + 1;
        if (tier > computedHighest) computedHighest = tier;
        return { id, tier };
      }
      return null;
    });

    const upgrades: UpgradeLevels = createInitialUpgradeLevels();
    if (data.upgrades && typeof data.upgrades === 'object') {
      const savedUpgrades = data.upgrades as Partial<UpgradeLevels>;
      for (const def of UPGRADE_DEFS) {
        const val = savedUpgrades[def.id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          upgrades[def.id] = Math.max(0, Math.min(def.maxLevel, Math.floor(val)));
        }
      }
    }

    const tempState = createInitialState();
    tempState.upgrades = upgrades;
    syncDerivedUpgradeStats(tempState);

    const highestTier = Math.max(
      computedHighest,
      tempState.spawnTier,
      typeof data.highestTier === 'number'
        ? Math.max(1, Math.min(MAX_TIER, Math.floor(data.highestTier)))
        : 1
    );

    const customerSlots = tempState.customerSlots;
    const coinMultiplier = tempState.coinMultiplier;

    let nextCustomerId =
      typeof data.nextCustomerId === 'number' && data.nextCustomerId >= 1
        ? Math.floor(data.nextCustomerId)
        : 1;

    const sanitizedCustomers: CustomerOrder[] = [];
    const occupiedSlots = new Set<number>();

    if (Array.isArray(data.customers)) {
      for (const rawCustomer of data.customers) {
        if (!rawCustomer || typeof rawCustomer !== 'object') continue;
        const c = rawCustomer as Partial<CustomerOrder>;
        const slotIndex =
          typeof c.slotIndex === 'number' ? Math.floor(c.slotIndex) : -1;
        if (
          slotIndex < 0 ||
          slotIndex >= customerSlots ||
          occupiedSlots.has(slotIndex)
        ) {
          continue;
        }
        const tier =
          typeof c.requestedTier === 'number'
            ? Math.max(1, Math.min(MAX_TIER, Math.floor(c.requestedTier)))
            : 1;
        const id =
          typeof c.id === 'number' && c.id >= 1
            ? Math.floor(c.id)
            : nextCustomerId++;
        if (id >= nextCustomerId) nextCustomerId = id + 1;

        const avatarId =
          typeof c.avatarId === 'number' &&
          c.avatarId >= 0 &&
          c.avatarId < CUSTOMER_PROFILES.length
            ? Math.floor(c.avatarId)
            : slotIndex % CUSTOMER_PROFILES.length;
        const profile = CUSTOMER_PROFILES[avatarId];

        occupiedSlots.add(slotIndex);
        const kind =
          c.kind === 'rush' || c.kind === 'vip' || c.kind === 'combo'
            ? c.kind
            : 'regular';
        const bonusMultiplier =
          typeof c.bonusMultiplier === 'number' && Number.isFinite(c.bonusMultiplier)
            ? Math.max(1, c.bonusMultiplier)
            : 1;
        sanitizedCustomers.push({
          id,
          slotIndex,
          avatarId,
          name: typeof c.name === 'string' && c.name ? c.name : profile.name,
          requestedTier: tier,
          kind,
          bonusMultiplier,
          rushExpiresAt:
            kind === 'rush' && typeof c.rushExpiresAt === 'number'
              ? c.rushExpiresAt
              : undefined,
          requiredCount:
            kind === 'combo'
              ? typeof c.requiredCount === 'number'
                ? Math.max(2, Math.floor(c.requiredCount))
                : 2
              : undefined,
          deliveredCount:
            kind === 'combo' && typeof c.deliveredCount === 'number'
              ? Math.max(0, Math.floor(c.deliveredCount))
              : undefined,
          reward: calculateOrderReward(tier, coinMultiplier * bonusMultiplier),
        });
      }
    }

    for (let slot = 0; slot < customerSlots; slot++) {
      if (!occupiedSlots.has(slot)) {
        sanitizedCustomers.push(
          createCustomerForSlot(
            slot,
            nextCustomerId++,
            highestTier,
            tempState.spawnTier,
            coinMultiplier,
            sanitizedCustomers,
            sanitizedGrid
          )
        );
      }
    }
    sanitizedCustomers.sort((a, b) => a.slotIndex - b.slotIndex);

    const lastSavedAt =
      typeof data.lastSavedAt === 'number' && Number.isFinite(data.lastSavedAt)
        ? data.lastSavedAt
        : Date.now();

    const state: GameState = {
      version: CURRENT_SAVE_VERSION,
      grid: sanitizedGrid,
      nextItemId:
        typeof data.nextItemId === 'number' && data.nextItemId > maxId
          ? Math.floor(data.nextItemId)
          : maxId,
      highestTier,
      totalMerges:
        typeof data.totalMerges === 'number' && data.totalMerges >= 0
          ? Math.floor(data.totalMerges)
          : 0,
      tutorialDone: Boolean(data.tutorialDone),
      spawnIntervalMs: tempState.spawnIntervalMs,
      spawnElapsedMs:
        typeof data.spawnElapsedMs === 'number' && data.spawnElapsedMs >= 0
          ? Math.min(data.spawnElapsedMs, tempState.spawnIntervalMs)
          : 0,
      spawnTier: tempState.spawnTier,
      autoMergeIntervalMs: tempState.autoMergeIntervalMs,
      autoMergeElapsedMs: 0,
      coins:
        typeof data.coins === 'number' && Number.isFinite(data.coins) && data.coins >= 0
          ? Math.floor(data.coins)
          : 0,
      totalCoinsEarned:
        typeof data.totalCoinsEarned === 'number' &&
        Number.isFinite(data.totalCoinsEarned) &&
        data.totalCoinsEarned >= 0
          ? Math.floor(data.totalCoinsEarned)
          : 0,
      customersServed:
        typeof data.customersServed === 'number' && data.customersServed >= 0
          ? Math.floor(data.customersServed)
          : 0,
      customerSlots,
      coinMultiplier,
      customers: sanitizedCustomers,
      nextCustomerId,
      upgrades,
      muted: Boolean(data.muted),
      lastSavedAt,
    };

    reconcileImpossibleOrders(state);

    const offlineEarnings = calculateOfflineEarnings(state, Date.now(), lastSavedAt);
    return { state, offlineEarnings };
  } catch {
    return { state: createInitialState(), offlineEarnings: null };
  }
}

export function loadGameState(): GameState {
  return loadGameStateWithOffline().state;
}

export function clearSavedGame(): void {
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
