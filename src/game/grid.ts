import type { GameState, GridCell, GridItem } from './state';
import { MAX_TIER } from './tiers';

export const GRID_SIZE = 5;
export const GRID_CELL_COUNT = GRID_SIZE * GRID_SIZE;

export interface SpawnResult {
  spawned: boolean;
  index: number;
  item: GridItem | null;
}

export type DropOutcome =
  | { kind: 'none' }
  | { kind: 'move'; fromIndex: number; toIndex: number; item: GridItem }
  | { kind: 'swap'; fromIndex: number; toIndex: number; movedItem: GridItem; swappedItem: GridItem }
  | {
      kind: 'merge';
      fromIndex: number;
      toIndex: number;
      newItem: GridItem;
      isNewHighestTier: boolean;
    };

export function indexToRowCol(index: number): { row: number; col: number } {
  return {
    row: Math.floor(index / GRID_SIZE),
    col: index % GRID_SIZE,
  };
}

export function rowColToIndex(row: number, col: number): number {
  if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) {
    return -1;
  }
  return row * GRID_SIZE + col;
}

export function getEmptyCellIndices(grid: readonly GridCell[]): number[] {
  const empty: number[] = [];
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === null) {
      empty.push(i);
    }
  }
  return empty;
}

export function isGridFull(grid: readonly GridCell[]): boolean {
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === null) return false;
  }
  return true;
}

export function canMergeItems(a: GridCell, b: GridCell): boolean {
  if (!a || !b) return false;
  return a.tier === b.tier && a.tier < MAX_TIER;
}

export function hasAnyMergePossible(grid: readonly GridCell[]): boolean {
  const seenTiers = new Set<number>();
  for (let i = 0; i < grid.length; i++) {
    const cell = grid[i];
    if (!cell || cell.tier >= MAX_TIER) continue;
    if (seenTiers.has(cell.tier)) {
      return true;
    }
    seenTiers.add(cell.tier);
  }
  return false;
}

export function isGridStuck(grid: readonly GridCell[]): boolean {
  return isGridFull(grid) && !hasAnyMergePossible(grid);
}

/**
 * Finds the first pair of identical mergeable items (preferring lowest tier)
 * to highlight during the initial tutorial.
 */
export function findFirstMergePair(grid: readonly GridCell[]): [number, number] | null {
  return findAutoMergePair(grid);
}

/**
 * Finds the lowest-tier pair of identical mergeable items while skipping excluded cells.
 */
export function findAutoMergePair(
  grid: readonly GridCell[],
  excludedIndices?: ReadonlySet<number>
): [number, number] | null {
  const byTier = new Map<number, number[]>();
  for (let i = 0; i < grid.length; i++) {
    if (excludedIndices?.has(i)) continue;
    const item = grid[i];
    if (!item || item.tier >= MAX_TIER) continue;
    const list = byTier.get(item.tier);
    if (list) {
      list.push(i);
    } else {
      byTier.set(item.tier, [i]);
    }
  }

  for (let tier = 1; tier < MAX_TIER; tier++) {
    const indices = byTier.get(tier);
    if (indices && indices.length >= 2) {
      return [indices[0], indices[1]];
    }
  }
  return null;
}

export function spawnItemInRandomEmptyCell(
  state: GameState,
  tierOverride?: number
): SpawnResult {
  const emptyIndices = getEmptyCellIndices(state.grid);
  if (emptyIndices.length === 0) {
    return { spawned: false, index: -1, item: null };
  }

  const chosenIndex = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  const tier = Math.max(1, Math.min(MAX_TIER, tierOverride ?? state.spawnTier));
  const item: GridItem = {
    id: state.nextItemId++,
    tier,
  };

  state.grid[chosenIndex] = item;
  if (tier > state.highestTier) {
    state.highestTier = tier;
  }

  return { spawned: true, index: chosenIndex, item };
}

export function applyGridDrop(
  state: GameState,
  fromIndex: number,
  toIndex: number
): DropOutcome {
  if (
    fromIndex < 0 ||
    fromIndex >= GRID_CELL_COUNT ||
    toIndex < 0 ||
    toIndex >= GRID_CELL_COUNT ||
    fromIndex === toIndex
  ) {
    return { kind: 'none' };
  }

  const source = state.grid[fromIndex];
  if (!source) {
    return { kind: 'none' };
  }

  const target = state.grid[toIndex];

  // Move to empty cell
  if (!target) {
    state.grid[toIndex] = source;
    state.grid[fromIndex] = null;
    return { kind: 'move', fromIndex, toIndex, item: source };
  }

  // Merge identical items below max tier
  if (canMergeItems(source, target)) {
    const nextTier = source.tier + 1;
    const newItem: GridItem = {
      id: state.nextItemId++,
      tier: nextTier,
    };
    state.grid[toIndex] = newItem;
    state.grid[fromIndex] = null;
    state.totalMerges += 1;
    state.tutorialDone = true;

    const isNewHighestTier = nextTier > state.highestTier;
    if (isNewHighestTier) {
      state.highestTier = nextTier;
    }

    return {
      kind: 'merge',
      fromIndex,
      toIndex,
      newItem,
      isNewHighestTier,
    };
  }

  // Swap different tiers (or two max-tier items)
  state.grid[toIndex] = source;
  state.grid[fromIndex] = target;
  return {
    kind: 'swap',
    fromIndex,
    toIndex,
    movedItem: source,
    swappedItem: target,
  };
}

export function removeGridItem(state: GameState, index: number): GridItem | null {
  if (index < 0 || index >= GRID_CELL_COUNT) return null;
  const item = state.grid[index];
  if (!item) return null;
  state.grid[index] = null;
  return item;
}
