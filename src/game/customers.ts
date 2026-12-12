import {
  CUSTOMERS_CONFIG,
  type CustomerOrderKind,
  type CustomerProfileConfig,
} from './gameData';
import type { GridCell } from './state';
import { getTierDef, MAX_TIER } from './tiers';

export type { CustomerOrderKind };
export type CustomerProfile = CustomerProfileConfig;

export interface CustomerOrder {
  id: number;
  slotIndex: number;
  avatarId: number;
  name: string;
  requestedTier: number;
  reward: number;
  kind?: CustomerOrderKind;
  bonusMultiplier?: number;
  rushExpiresAt?: number;
  requiredCount?: number;
  deliveredCount?: number;
}

export const CUSTOMER_PROFILES: readonly CustomerProfile[] =
  CUSTOMERS_CONFIG.profiles;

export const DEFAULT_CUSTOMER_SLOTS = CUSTOMERS_CONFIG.mechanics.defaultSlots;

export function calculateOrderReward(tier: number, coinMultiplier = 1): number {
  const def = getTierDef(tier);
  return Math.max(1, Math.round(def.baseReward * coinMultiplier));
}

export function formatCoins(amount: number): string {
  const safe = Math.max(0, Math.floor(amount));
  if (safe < 1000) return String(safe);
  if (safe < 10_000) return `${(safe / 1000).toFixed(2).replace(/\.?0+$/, '')}K`;
  if (safe < 1_000_000) return `${(safe / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${(safe / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
}

export function pickOrderTier(
  highestTier: number,
  minSpawnTier: number,
  existingOrders: readonly CustomerOrder[],
  grid: readonly GridCell[]
): number {
  const safeMin = Math.max(1, Math.min(MAX_TIER, minSpawnTier));
  const safeHighest = Math.max(safeMin, Math.min(MAX_TIER, highestTier));
  const usedTiers = new Set(existingOrders.map((c) => c.requestedTier));

  if (safeHighest === 1 && safeMin === 1) {
    if (!usedTiers.has(2)) return 2;
    if (!usedTiers.has(1)) return 1;
    return 2;
  }

  if (safeHighest === 2 && safeMin === 1) {
    const candidates = [2, 1, 3];
    for (const t of candidates) {
      if (!usedTiers.has(t)) return t;
    }
    return 2;
  }

  const boardTiers = new Set<number>();
  for (const cell of grid) {
    if (cell) boardTiers.add(cell.tier);
  }

  const minTier = Math.max(safeMin, safeHighest - 3);
  const maxReachable = Math.min(MAX_TIER, safeHighest + 1);
  const hasStretchOrder = existingOrders.some((c) => c.requestedTier > safeHighest);
  const maxTier = hasStretchOrder ? safeHighest : maxReachable;

  const weightedPool: number[] = [];
  for (let t = minTier; t <= maxTier; t++) {
    let weight = 2;
    if (!usedTiers.has(t)) weight += 3;
    if (boardTiers.has(t)) weight += 2;
    if (t === safeHighest) weight += 2;
    if (t > safeHighest) weight = 1;

    for (let w = 0; w < weight; w++) {
      weightedPool.push(t);
    }
  }

  if (weightedPool.length === 0) {
    return safeHighest;
  }
  return weightedPool[Math.floor(Math.random() * weightedPool.length)];
}

function pickCustomerKind(
  highestTier: number,
  customersServed: number,
  existingOrders: readonly CustomerOrder[]
): CustomerOrderKind {
  const m = CUSTOMERS_CONFIG.mechanics;
  const activeKinds = new Set(existingOrders.map((c) => c.kind ?? 'regular'));

  const comboUnlocked =
    customersServed >= m.comboUnlockServed || highestTier >= m.comboUnlockTier;
  if (comboUnlocked && !activeKinds.has('combo') && Math.random() < m.comboChance) {
    return 'combo';
  }

  const vipUnlocked =
    customersServed >= m.vipUnlockServed || highestTier >= m.vipUnlockTier;
  if (vipUnlocked && !activeKinds.has('vip') && Math.random() < m.vipChance) {
    return 'vip';
  }

  const rushUnlocked =
    customersServed >= m.rushUnlockServed || highestTier >= m.rushUnlockTier;
  if (rushUnlocked && !activeKinds.has('rush') && Math.random() < m.rushChance) {
    return 'rush';
  }

  return 'regular';
}

export function createCustomerForSlot(
  slotIndex: number,
  nextId: number,
  highestTier: number,
  minSpawnTier: number,
  coinMultiplier: number,
  existingOrders: readonly CustomerOrder[],
  grid: readonly GridCell[],
  customersServed = 0
): CustomerOrder {
  const usedAvatars = new Set(existingOrders.map((c) => c.avatarId));
  const availableProfiles = CUSTOMER_PROFILES.filter(
    (p) => !usedAvatars.has(p.avatarId)
  );
  const pool =
    availableProfiles.length > 0 ? availableProfiles : CUSTOMER_PROFILES;
  const profile = pool[Math.floor(Math.random() * pool.length)];

  const requestedTier = pickOrderTier(
    highestTier,
    minSpawnTier,
    existingOrders,
    grid
  );
  const kind = pickCustomerKind(highestTier, customersServed, existingOrders);
  const m = CUSTOMERS_CONFIG.mechanics;

  if (kind === 'rush') {
    return {
      id: nextId,
      slotIndex,
      avatarId: profile.avatarId,
      name: profile.name,
      requestedTier,
      kind: 'rush',
      bonusMultiplier: m.rushBonusMultiplier,
      rushExpiresAt: Date.now() + m.rushDurationMs,
      reward: calculateOrderReward(
        requestedTier,
        coinMultiplier * m.rushBonusMultiplier
      ),
    };
  }

  if (kind === 'vip') {
    return {
      id: nextId,
      slotIndex,
      avatarId: profile.avatarId,
      name: profile.name,
      requestedTier,
      kind: 'vip',
      bonusMultiplier: m.vipBonusMultiplier,
      reward: calculateOrderReward(
        requestedTier,
        coinMultiplier * m.vipBonusMultiplier
      ),
    };
  }

  if (kind === 'combo') {
    return {
      id: nextId,
      slotIndex,
      avatarId: profile.avatarId,
      name: profile.name,
      requestedTier,
      kind: 'combo',
      bonusMultiplier: m.comboBonusMultiplier,
      requiredCount: 2,
      deliveredCount: 0,
      reward: calculateOrderReward(
        requestedTier,
        coinMultiplier * m.comboBonusMultiplier
      ),
    };
  }

  return {
    id: nextId,
    slotIndex,
    avatarId: profile.avatarId,
    name: profile.name,
    requestedTier,
    kind: 'regular',
    reward: calculateOrderReward(requestedTier, coinMultiplier),
  };
}

export function createInitialCustomers(
  slotCount: number,
  highestTier: number,
  minSpawnTier: number,
  coinMultiplier: number,
  grid: readonly GridCell[],
  customersServed = 0
): { customers: CustomerOrder[]; nextCustomerId: number } {
  const customers: CustomerOrder[] = [];
  let nextId = 1;

  for (let slot = 0; slot < slotCount; slot++) {
    const order = createCustomerForSlot(
      slot,
      nextId++,
      highestTier,
      minSpawnTier,
      coinMultiplier,
      customers,
      grid,
      customersServed
    );
    customers.push(order);
  }

  return { customers, nextCustomerId: nextId };
}

export function reconcileImpossibleOrders(state: {
  grid: readonly GridCell[];
  customers: CustomerOrder[];
  spawnTier: number;
  highestTier: number;
  coinMultiplier: number;
  nextCustomerId: number;
  customersServed?: number;
}): boolean {
  if (state.spawnTier <= 1) return false;

  const remainingByTier = new Map<number, number>();
  for (const cell of state.grid) {
    if (cell && cell.tier < state.spawnTier) {
      remainingByTier.set(cell.tier, (remainingByTier.get(cell.tier) ?? 0) + 1);
    }
  }

  const kept: CustomerOrder[] = [];
  const slotsToReplace: number[] = [];

  for (const customer of state.customers) {
    if (customer.requestedTier < state.spawnTier) {
      const available = remainingByTier.get(customer.requestedTier) ?? 0;
      if (available > 0) {
        remainingByTier.set(customer.requestedTier, available - 1);
        kept.push(customer);
      } else {
        slotsToReplace.push(customer.slotIndex);
      }
    } else {
      kept.push(customer);
    }
  }

  if (slotsToReplace.length === 0) return false;

  const updated = [...kept];
  for (const slotIndex of slotsToReplace) {
    updated.push(
      createCustomerForSlot(
        slotIndex,
        state.nextCustomerId++,
        state.highestTier,
        state.spawnTier,
        state.coinMultiplier,
        updated,
        state.grid,
        state.customersServed ?? 0
      )
    );
  }

  state.customers = updated.sort((a, b) => a.slotIndex - b.slotIndex);
  return true;
}
