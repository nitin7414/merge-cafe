import { useCallback, useEffect, useRef, useState } from 'react';
import { showAdBreak, showRewardedAd } from '../game/ads';
import {
  notifyGameplayStart,
  notifyGameplayStop,
  notifyHappyTime,
} from '../game/crazygames';
import { ENABLE_DEBUG_PANEL } from '../game/gameData';
import { STRINGS } from '../game/strings';
import { renderItemIconToCanvas } from '../game/art';
import { soundEngine } from '../game/audio';
import {
  MergeCanvasEngine,
  type DragVisualState,
  type EngineSnapshot,
} from '../game/canvasEngine';
import {
  calculateOrderReward,
  createCustomerForSlot,
  createInitialCustomers,
  formatCoins,
  reconcileImpossibleOrders,
  type CustomerOrder,
} from '../game/customers';
import { isGridStuck, spawnItemInRandomEmptyCell } from '../game/grid';
import type { OfflineEarningsReport } from '../game/save';
import { syncDerivedUpgradeStats, type GameState } from '../game/state';
import { getTierDef, MAX_TIER } from '../game/tiers';
import {
  countAffordableUpgrades,
  getUpgradeCost,
  type UpgradeId,
  type UpgradeLevels,
} from '../game/upgrades';
import { CoinBurstOverlay, type CoinBurstEvent } from './CoinBurstOverlay';
import { CoinGlyph, CustomerCounter } from './CustomerCounter';
import {
  CoffeeIcon,
  ResetIcon,
  StoreIcon,
  TrashIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from './Icons';
import { UpgradeShop } from './UpgradeShop';
import { WelcomeBackModal } from './WelcomeBackModal';
import { DebugPanel } from './DebugPanel';

interface GameUIProps {
  gameStateRef: React.MutableRefObject<GameState>;
  paused: boolean;
  muted: boolean;
  offlineReport: OfflineEarningsReport | null;
  onClearOfflineReport: () => void;
  onToggleMute: () => void;
  onResetGame: () => GameState;
  onSaveNow: (force?: boolean) => void;
  onEnsureResumed: () => void;
  onSimulateOffline: (seconds: number) => void;
}

export function GameUI({
  gameStateRef,
  paused,
  muted,
  offlineReport,
  onClearOfflineReport,
  onToggleMute,
  onResetGame,
  onSaveNow,
  onEnsureResumed,
  onSimulateOffline,
}: GameUIProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MergeCanvasEngine | null>(null);
  const clearZoneRef = useRef<HTMLButtonElement | null>(null);
  const coinCounterRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const timerLabelRef = useRef<HTMLSpanElement | null>(null);

  // Unclipped floating drag preview canvas (updated via DOM ref at 60fps, zero React re-renders)
  const dragOverlayWrapRef = useRef<HTMLDivElement | null>(null);
  const dragOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderedDragTierRef = useRef<number>(0);
  const renderedDragSizeRef = useRef<number>(0);

  // Customer card DOM refs for crisp drag-to-serve hit-testing
  const customerSlotElsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const customerRespawnTimersRef = useRef<Map<number, number>>(new Map());
  const pendingRespawnSlotsRef = useRef<Set<number>>(new Set());
  const coinBurstTimersRef = useRef<Map<number, number>>(new Map());
  const burstIdRef = useRef<number>(1);

  const [customers, setCustomers] = useState<CustomerOrder[]>(() => [
    ...gameStateRef.current.customers,
  ]);
  const [upgradeLevels, setUpgradeLevels] = useState<UpgradeLevels>(() => ({
    ...gameStateRef.current.upgrades,
  }));
  const [shopOpen, setShopOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [adInProgress, setAdInProgress] = useState(false);
  const adInProgressRef = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const offlineReportRef = useRef(offlineReport);
  offlineReportRef.current = offlineReport;
  const pausedOrBlockedRef = useRef(paused || offlineReport !== null);
  pausedOrBlockedRef.current = paused || offlineReport !== null || adInProgress;

  const [mismatchCustomerId, setMismatchCustomerId] = useState<number | null>(null);
  const [coinBursts, setCoinBursts] = useState<CoinBurstEvent[]>([]);
  const [coinPopKey, setCoinPopKey] = useState<number>(0);

  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() => {
    const grid = gameStateRef.current.grid;
    let itemCount = 0;
    const tiers = new Set<number>();
    for (const cell of grid) {
      if (cell) {
        itemCount++;
        tiers.add(cell.tier);
      }
    }
    return {
      highestTier: gameStateRef.current.highestTier,
      totalMerges: gameStateRef.current.totalMerges,
      tutorialDone: gameStateRef.current.tutorialDone,
      gridFull: itemCount >= grid.length,
      gridStuck: isGridStuck(grid),
      itemCount,
      boardTiers: Array.from(tiers),
      coins: gameStateRef.current.coins,
      customersServed: gameStateRef.current.customersServed,
      spawnTier: gameStateRef.current.spawnTier,
      isDragging: false,
      draggingTier: null,
      overClearZone: false,
      hoveredCustomerId: null,
    };
  });

  const [clearMode, setClearMode] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [unlockedBannerTier, setUnlockedBannerTier] = useState<number | null>(null);
  const unlockTimeoutRef = useRef<number | null>(null);
  const mismatchTimeoutRef = useRef<number | null>(null);

  const spawnCoinBurst = useCallback(
    (startX: number, startY: number, targetX: number, targetY: number, reward: number) => {
      const burstId = burstIdRef.current++;
      setCoinBursts((prev) => [
        ...prev,
        { id: burstId, startX, startY, targetX, targetY, reward },
      ]);
      const timerId = window.setTimeout(() => {
        coinBurstTimersRef.current.delete(burstId);
        setCoinBursts((prev) => prev.filter((b) => b.id !== burstId));
      }, 920);
      coinBurstTimersRef.current.set(burstId, timerId);
    },
    []
  );

  const runAdBreak = useCallback((onDone: () => void) => {
    if (adInProgressRef.current) return;
    adInProgressRef.current = true;
    pausedOrBlockedRef.current = true;
    setAdInProgress(true);
    engineRef.current?.setPaused(true);
    soundEngine.suspend();

    let finished = false;
    const complete = () => {
      if (finished) return;
      finished = true;
      adInProgressRef.current = false;
      setAdInProgress(false);
      onDone();
      const stillBlocked = pausedRef.current || offlineReportRef.current !== null;
      pausedOrBlockedRef.current = stillBlocked;
      engineRef.current?.setPaused(stillBlocked);
      if (!pausedRef.current && !document.hidden) {
        soundEngine.resume();
      }
    };

    try {
      showAdBreak(complete);
    } catch {
      complete();
    }
  }, []);

  const scheduleCustomerRespawn = useCallback(
    (slotIndex: number, delayMs = 420) => {
      pendingRespawnSlotsRef.current.add(slotIndex);

      const existingTimer = customerRespawnTimersRef.current.get(slotIndex);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
        customerRespawnTimersRef.current.delete(slotIndex);
      }

      // Defer spawning while paused, during Welcome Back, or during an ad break
      if (pausedOrBlockedRef.current) {
        return;
      }

      const timerId = window.setTimeout(() => {
        customerRespawnTimersRef.current.delete(slotIndex);
        if (pausedOrBlockedRef.current) {
          return;
        }
        pendingRespawnSlotsRef.current.delete(slotIndex);
        const currentState = gameStateRef.current;
        if (
          slotIndex >= currentState.customerSlots ||
          currentState.customers.some((c) => c.slotIndex === slotIndex)
        ) {
          return;
        }
        const nextGuest = createCustomerForSlot(
          slotIndex,
          currentState.nextCustomerId++,
          currentState.highestTier,
          currentState.spawnTier,
          currentState.coinMultiplier,
          currentState.customers,
          currentState.grid,
          currentState.customersServed
        );
        currentState.customers = [...currentState.customers, nextGuest].sort(
          (a, b) => a.slotIndex - b.slotIndex
        );
        setCustomers([...currentState.customers]);
        onSaveNow();
      }, delayMs);

      customerRespawnTimersRef.current.set(slotIndex, timerId);
    },
    [gameStateRef, onSaveNow]
  );

  const registerSlotRef = useCallback(
    (customerId: number, el: HTMLDivElement | null) => {
      if (el) {
        customerSlotElsRef.current.set(customerId, el);
      } else {
        customerSlotElsRef.current.delete(customerId);
      }
    },
    []
  );

  const handleCoinArrive = useCallback(() => {
    setCoinPopKey((k) => k + 1);
  }, []);

  const updateDragVisual = useCallback((visual: DragVisualState) => {
    const wrap = dragOverlayWrapRef.current;
    const canvas = dragOverlayCanvasRef.current;
    if (!wrap || !canvas) return;

    if (!visual.active) {
      wrap.style.opacity = '0';
      return;
    }

    const size = Math.max(40, Math.round(visual.size));
    if (
      renderedDragTierRef.current !== visual.tier ||
      Math.abs(renderedDragSizeRef.current - size) > 2
    ) {
      renderItemIconToCanvas(canvas, visual.tier, size, true);
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
      renderedDragTierRef.current = visual.tier;
      renderedDragSizeRef.current = size;
    }

    const x = visual.clientX - size * 0.5;
    const y = visual.clientY - size * 0.5;
    wrap.style.opacity = '1';
    wrap.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${visual.scale}) rotate(${visual.tiltDeg.toFixed(1)}deg)`;
  }, []);

  // Initialize HTML5 Canvas engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new MergeCanvasEngine(canvas, gameStateRef.current, {
      onSnapshot: (next) => {
        setSnapshot(next);
      },
      onSpawnProgress: (ratio, remainingSeconds, gridFull) => {
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${gridFull ? 0 : ratio})`;
        }
        if (timerLabelRef.current) {
          timerLabelRef.current.textContent = gridFull
            ? '25/25'
            : `${remainingSeconds.toFixed(1)}s`;
        }
      },
      onDragVisual: updateDragVisual,
      onNewTierUnlocked: (tier) => {
        // Persist the newly discovered tier immediately before any async ad break starts
        onSaveNow();
        notifyHappyTime();
        runAdBreak(() => {
          setUnlockedBannerTier(tier);
          if (unlockTimeoutRef.current !== null) {
            window.clearTimeout(unlockTimeoutRef.current);
          }
          unlockTimeoutRef.current = window.setTimeout(() => {
            setUnlockedBannerTier(null);
          }, 2800);
          onSaveNow();
        });
      },
      onBoardMutated: () => {
        const state = gameStateRef.current;
        if (reconcileImpossibleOrders(state)) {
          setCustomers([...state.customers]);
        }
        // Persist every merge and discard immediately so closing the tab mid-animation never loses progress
        onSaveNow();
      },
      isOverClearZone: (clientX, clientY) => {
        const el = clearZoneRef.current;
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        const pad = 12;
        return (
          clientX >= rect.left - pad &&
          clientX <= rect.right + pad &&
          clientY >= rect.top - pad &&
          clientY <= rect.bottom + pad
        );
      },
      getHoveredCustomerId: (clientX, clientY) => {
        const pad = 8;
        for (const [customerId, el] of customerSlotElsRef.current.entries()) {
          const rect = el.getBoundingClientRect();
          if (
            clientX >= rect.left - pad &&
            clientX <= rect.right + pad &&
            clientY >= rect.top - pad &&
            clientY <= rect.bottom + pad
          ) {
            return customerId;
          }
        }
        return null;
      },
      onCustomerServed: (servedCustomer, dropX, dropY) => {
        const state = gameStateRef.current;

        const cardEl = customerSlotElsRef.current.get(servedCustomer.id);
        const cardRect = cardEl?.getBoundingClientRect();
        const startX = cardRect ? cardRect.left + cardRect.width * 0.5 : dropX;
        const startY = cardRect ? cardRect.top + cardRect.height * 0.5 : dropY;

        const coinRect = coinCounterRef.current?.getBoundingClientRect();
        const targetX = coinRect ? coinRect.left + 16 : startX;
        const targetY = coinRect ? coinRect.top + coinRect.height * 0.5 : 28;

        spawnCoinBurst(startX, startY, targetX, targetY, servedCustomer.reward);

        const isPartialCombo =
          servedCustomer.kind === 'combo' &&
          (servedCustomer.deliveredCount ?? 0) < (servedCustomer.requiredCount ?? 2);

        if (isPartialCombo) {
          setCustomers([...state.customers]);
          onSaveNow();
          return;
        }

        state.customers = state.customers.filter((c) => c.id !== servedCustomer.id);
        reconcileImpossibleOrders(state);
        setCustomers([...state.customers]);
        onSaveNow();

        scheduleCustomerRespawn(servedCustomer.slotIndex, 420);
      },
      onCustomerMismatch: (customerId) => {
        setMismatchCustomerId(customerId);
        if (mismatchTimeoutRef.current !== null) {
          window.clearTimeout(mismatchTimeoutRef.current);
        }
        mismatchTimeoutRef.current = window.setTimeout(() => {
          setMismatchCustomerId(null);
        }, 480);
      },
    });

    engineRef.current = engine;

    const respawnTimers = customerRespawnTimersRef.current;
    const pendingRespawns = pendingRespawnSlotsRef.current;
    const coinBurstTimers = coinBurstTimersRef.current;

    return () => {
      if (unlockTimeoutRef.current !== null) {
        window.clearTimeout(unlockTimeoutRef.current);
      }
      if (mismatchTimeoutRef.current !== null) {
        window.clearTimeout(mismatchTimeoutRef.current);
      }
      for (const timerId of respawnTimers.values()) {
        window.clearTimeout(timerId);
      }
      respawnTimers.clear();
      pendingRespawns.clear();
      for (const timerId of coinBurstTimers.values()) {
        window.clearTimeout(timerId);
      }
      coinBurstTimers.clear();
      engine.destroy();
      engineRef.current = null;
    };
  }, [
    gameStateRef,
    onSaveNow,
    runAdBreak,
    scheduleCustomerRespawn,
    spawnCoinBurst,
    updateDragVisual,
  ]);

  useEffect(() => {
    const blocked = paused || offlineReport !== null || adInProgress;
    engineRef.current?.setPaused(blocked);

    if (blocked) {
      // Pause any pending customer respawn timers without losing their slots
      for (const timerId of customerRespawnTimersRef.current.values()) {
        window.clearTimeout(timerId);
      }
      customerRespawnTimersRef.current.clear();
    } else {
      // Resume any deferred or missing customer slots cleanly
      const state = gameStateRef.current;
      for (let slot = 0; slot < state.customerSlots; slot++) {
        const hasGuest = state.customers.some((c) => c.slotIndex === slot);
        if (
          !hasGuest &&
          !customerRespawnTimersRef.current.has(slot) &&
          (pendingRespawnSlotsRef.current.has(slot) || state.customers.length < state.customerSlots)
        ) {
          scheduleCustomerRespawn(slot, 180);
        }
      }
    }
  }, [paused, offlineReport, adInProgress, gameStateRef, scheduleCustomerRespawn]);

  // Close transient drawers/modes whenever Welcome Back or an ad break takes focus
  useEffect(() => {
    if (offlineReport !== null || adInProgress) {
      setShopOpen(false);
      setClearMode(false);
      setConfirmReset(false);
    }
  }, [offlineReport, adInProgress]);

  // Notify CrazyGames SDK of active gameplay vs paused/modal/ad states
  const isGameplayActive = !paused && offlineReport === null && !adInProgress;
  useEffect(() => {
    if (isGameplayActive) {
      notifyGameplayStart();
    } else {
      notifyGameplayStop();
    }
  }, [isGameplayActive]);

  useEffect(() => {
    return () => {
      notifyGameplayStop();
    };
  }, []);

  // Toggle Debug Panel with backquote (`) key when enabled
  useEffect(() => {
    if (!ENABLE_DEBUG_PANEL) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === '`') {
        e.preventDefault();
        setDebugOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleDebugAddCoins = useCallback(
    (amount: number) => {
      const state = gameStateRef.current;
      state.coins += amount;
      state.totalCoinsEarned += amount;
      setCoinPopKey((k) => k + 1);
      engineRef.current?.syncExternalState();
      onSaveNow();
    },
    [gameStateRef, onSaveNow]
  );

  const handleDebugSpawnTier = useCallback(
    (tier: number) => {
      const state = gameStateRef.current;
      const res = spawnItemInRandomEmptyCell(state, tier);
      if (!res.spawned) return;
      if (tier > state.highestTier) {
        state.highestTier = tier;
      }
      state.tutorialDone = true;
      engineRef.current?.syncExternalState();
      onSaveNow();
    },
    [gameStateRef, onSaveNow]
  );

  const handleDebugJumpToTier = useCallback(
    (tier: number) => {
      const clamped = Math.max(1, Math.min(MAX_TIER, Math.floor(tier)));
      const state = gameStateRef.current;
      state.highestTier = Math.max(state.highestTier, clamped);
      state.tutorialDone = true;

      // Spawn up to two of the target tier so the player can immediately merge or serve
      let spawned = 0;
      for (let k = 0; k < 2; k++) {
        if (spawnItemInRandomEmptyCell(state, clamped).spawned) {
          spawned++;
        }
      }
      // If board was full, replace the lowest-tier cell(s) so Jump always gives items to test
      if (spawned === 0) {
        const sortedIndices = state.grid
          .map((cell, idx) => ({ idx, tier: cell?.tier ?? 99 }))
          .sort((a, b) => a.tier - b.tier);
        for (let k = 0; k < Math.min(2, sortedIndices.length); k++) {
          const idx = sortedIndices[k].idx;
          state.grid[idx] = { id: state.nextItemId++, tier: clamped };
        }
      }

      // Refresh customer orders to reflect the new progression tier
      for (const timerId of customerRespawnTimersRef.current.values()) {
        window.clearTimeout(timerId);
      }
      customerRespawnTimersRef.current.clear();
      pendingRespawnSlotsRef.current.clear();
      const { customers: nextCustomers, nextCustomerId } = createInitialCustomers(
        state.customerSlots,
        state.highestTier,
        state.spawnTier,
        state.coinMultiplier,
        state.grid
      );
      const idOffset = Math.max(state.nextCustomerId, nextCustomerId);
      state.customers = nextCustomers.map((c, idx) => ({
        ...c,
        id: idOffset + idx,
      }));
      state.nextCustomerId = idOffset + nextCustomers.length;

      setCustomers([...state.customers]);
      engineRef.current?.syncExternalState();
      onSaveNow();
    },
    [gameStateRef, onSaveNow]
  );

  const handleDebugFillBoard = useCallback(() => {
    const state = gameStateRef.current;
    while (spawnItemInRandomEmptyCell(state).spawned) {
      // Fill every empty cell
    }
    engineRef.current?.syncExternalState();
    onSaveNow();
  }, [gameStateRef, onSaveNow]);

  const handleDebugClearBoard = useCallback(() => {
    const state = gameStateRef.current;
    state.grid.fill(null);
    if (reconcileImpossibleOrders(state)) {
      setCustomers([...state.customers]);
    }
    engineRef.current?.syncExternalState();
    onSaveNow();
  }, [gameStateRef, onSaveNow]);

  const finishOfflineClaim = useCallback(
    (earned: number, buttonEl: HTMLButtonElement | null) => {
      const btnRect = buttonEl?.getBoundingClientRect();
      const startX = btnRect
        ? btnRect.left + btnRect.width * 0.5
        : window.innerWidth * 0.5;
      const startY = btnRect
        ? btnRect.top + btnRect.height * 0.5
        : window.innerHeight * 0.5;

      const state = gameStateRef.current;
      state.coins += earned;
      state.totalCoinsEarned += earned;
      soundEngine.playCollectOffline();

      const coinRect = coinCounterRef.current?.getBoundingClientRect();
      const targetX = coinRect ? coinRect.left + 16 : startX;
      const targetY = coinRect ? coinRect.top + coinRect.height * 0.5 : 28;

      spawnCoinBurst(startX, startY, targetX, targetY, earned);

      offlineReportRef.current = null;
      onClearOfflineReport();
      engineRef.current?.syncExternalState();
      onSaveNow(true);
    },
    [gameStateRef, onClearOfflineReport, onSaveNow, spawnCoinBurst]
  );

  const handleCollectOffline = useCallback(
    (buttonEl: HTMLButtonElement | null) => {
      if (!offlineReport || adInProgressRef.current) return;
      soundEngine.unlock();
      finishOfflineClaim(offlineReport.coinsEarned, buttonEl);
    },
    [offlineReport, finishOfflineClaim]
  );

  const handleDoubleOffline = useCallback(
    (buttonEl: HTMLButtonElement | null) => {
      if (!offlineReport || adInProgressRef.current) return;
      soundEngine.unlock();
      const baseEarned = offlineReport.coinsEarned;

      adInProgressRef.current = true;
      pausedOrBlockedRef.current = true;
      setAdInProgress(true);
      engineRef.current?.setPaused(true);
      soundEngine.suspend();

      const settle = (multiplier: number) => {
        adInProgressRef.current = false;
        setAdInProgress(false);
        finishOfflineClaim(baseEarned * multiplier, buttonEl);
        const stillBlocked = pausedRef.current;
        pausedOrBlockedRef.current = stillBlocked;
        engineRef.current?.setPaused(stillBlocked);
        if (!pausedRef.current && !document.hidden) {
          soundEngine.resume();
        }
      };

      try {
        showRewardedAd(
          () => settle(2),
          () => settle(1)
        );
      } catch {
        settle(1);
      }
    },
    [offlineReport, finishOfflineClaim]
  );

  useEffect(() => {
    engineRef.current?.setClearMode(clearMode);
  }, [clearMode]);

  useEffect(() => {
    if (clearMode && snapshot.itemCount === 0) {
      setClearMode(false);
    }
  }, [clearMode, snapshot.itemCount]);

  const handleSpawnClick = () => {
    if (clearMode) {
      setClearMode(false);
    }
    engineRef.current?.triggerManualSpawn();
  };

  const handleToggleClearMode = () => {
    setClearMode((prev) => !prev);
  };

  const handleBuyUpgrade = useCallback(
    (id: UpgradeId) => {
      if (pausedOrBlockedRef.current) return;
      soundEngine.unlock();
      const state = gameStateRef.current;
      const currentLevel = state.upgrades[id];
      const cost = getUpgradeCost(id, currentLevel);
      if (cost === null || state.coins < cost) return;

      state.coins -= cost;
      state.upgrades[id] = currentLevel + 1;
      syncDerivedUpgradeStats(state);

      if (id === 'fasterSpawn') {
        state.spawnElapsedMs = Math.min(state.spawnElapsedMs, state.spawnIntervalMs);
      } else if (id === 'autoMerge') {
        // Prime first auto-merge quickly so the player sees the helper kick in right away
        if (currentLevel === 0) {
          state.autoMergeElapsedMs = state.autoMergeIntervalMs * 0.72;
        }
      } else if (id === 'coinMultiplier') {
        state.customers = state.customers.map((c) => ({
          ...c,
          reward: calculateOrderReward(c.requestedTier, state.coinMultiplier),
        }));
      } else if (id === 'customerSlots') {
        for (let slot = 0; slot < state.customerSlots; slot++) {
          if (
            !state.customers.some((c) => c.slotIndex === slot) &&
            !customerRespawnTimersRef.current.has(slot) &&
            !pendingRespawnSlotsRef.current.has(slot)
          ) {
            state.customers.push(
              createCustomerForSlot(
                slot,
                state.nextCustomerId++,
                state.highestTier,
                state.spawnTier,
                state.coinMultiplier,
                state.customers,
                state.grid
              )
            );
          }
        }
        state.customers.sort((a, b) => a.slotIndex - b.slotIndex);
      } else if (id === 'spawnTier') {
        if (state.spawnTier > state.highestTier) {
          state.highestTier = state.spawnTier;
        }
        // Replace any low-tier orders that exceed remaining matching items on the board
        reconcileImpossibleOrders(state);
      }

      soundEngine.playUpgrade();
      setUpgradeLevels({ ...state.upgrades });
      setCustomers([...state.customers]);
      engineRef.current?.syncExternalState();
      onSaveNow();
    },
    [gameStateRef, onSaveNow]
  );

  const handleConfirmReset = () => {
    for (const timerId of customerRespawnTimersRef.current.values()) {
      window.clearTimeout(timerId);
    }
    customerRespawnTimersRef.current.clear();
    pendingRespawnSlotsRef.current.clear();
    for (const timerId of coinBurstTimersRef.current.values()) {
      window.clearTimeout(timerId);
    }
    coinBurstTimersRef.current.clear();

    const freshState = onResetGame();
    setClearMode(false);
    setConfirmReset(false);
    setShopOpen(false);
    setUnlockedBannerTier(null);
    setMismatchCustomerId(null);
    setCoinBursts([]);
    setUpgradeLevels({ ...freshState.upgrades });
    setCustomers([...freshState.customers]);
    engineRef.current?.setState(freshState);
  };

  const handleSkipTutorial = useCallback(() => {
    const state = gameStateRef.current;
    if (state.tutorialDone) return;
    state.tutorialDone = true;
    engineRef.current?.syncExternalState();
    onSaveNow();
  }, [gameStateRef, onSaveNow]);

  const bestDef = getTierDef(snapshot.highestTier);
  const unlockedDef = unlockedBannerTier ? getTierDef(unlockedBannerTier) : null;
  const affordableUpgrades = countAffordableUpgrades(snapshot.coins, upgradeLevels);

  // Minimal hint line from centralized strings
  let hintText = `${STRINGS.common.bestPrefix} ${bestDef.name}`;
  let hintTone = 'text-[#5C4C40]';
  if (unlockedDef) {
    hintText = STRINGS.hints.unlocked(unlockedDef.name);
    hintTone = 'text-[#9B5714] font-semibold';
  } else if (snapshot.gridStuck) {
    hintText = STRINGS.hints.gridStuck;
    hintTone = 'text-[#A63A4B] font-semibold';
  } else if (clearMode) {
    hintText = STRINGS.hints.clearMode;
    hintTone = 'text-[#A63A4B] font-medium';
  } else if (!snapshot.tutorialDone) {
    hintText = STRINGS.hints.tutorialMerge;
    hintTone = 'text-[#2F6A4C] font-semibold';
  } else if (snapshot.customersServed === 0) {
    hintText = STRINGS.hints.tutorialServe;
    hintTone = 'text-[#2F6A4C] font-semibold';
  } else if (snapshot.gridFull) {
    hintText = STRINGS.hints.gridFull;
    hintTone = 'text-[#9B5714] font-medium';
  }

  return (
    <div className="h-[100dvh] w-full bg-[#231F1D] flex items-center justify-center sm:p-4">
      {/* Centered portrait café play frame */}
      <main
        onPointerDownCapture={() => {
          if (paused && !document.hidden) {
            onEnsureResumed();
          }
        }}
        className="relative flex flex-col w-full h-full max-w-[440px] sm:max-h-[840px] bg-[#F7F5F0] sm:rounded-[28px] sm:border sm:border-[#D9CFC0]/80 sm:shadow-[0_24px_64px_rgba(0,0,0,0.45)] overflow-hidden touch-none"
      >
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 shrink-0 border-b border-[#E5DDD0]">
          <h1 className="font-display text-[21px] font-bold tracking-tight text-[#2B211B] whitespace-nowrap shrink-0 leading-none">
            {STRINGS.appTitle}
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Coin Balance */}
            <div
              ref={coinCounterRef}
              className="pr-1.5"
              aria-label={`${snapshot.coins} coins`}
            >
              <div
                key={coinPopKey}
                className={`flex items-center gap-1.5 ${
                  coinPopKey > 0 ? 'animate-coin-pop' : ''
                }`}
              >
                <CoinGlyph className="w-[18px] h-[18px] shrink-0" />
                <span className="font-mono-num text-[15px] font-bold text-[#7A4B08] whitespace-nowrap">
                  {formatCoins(snapshot.coins)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? STRINGS.aria.unmute : STRINGS.aria.mute}
              title={muted ? STRINGS.aria.unmute : STRINGS.aria.mute}
              className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-[#5A493D] hover:bg-[#EAE3D6] active:scale-95 transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C87A2B]"
            >
              {muted ? (
                <VolumeOffIcon className="w-[18px] h-[18px]" />
              ) : (
                <VolumeOnIcon className="w-[18px] h-[18px]" />
              )}
            </button>

            {confirmReset ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="h-9 px-2.5 text-xs font-semibold rounded-xl bg-[#A63A4B] text-white hover:bg-[#8E2F3E] active:scale-95 transition-[background-color,transform] duration-150 whitespace-nowrap"
                >
                  {STRINGS.common.reset}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="h-9 px-2 text-xs font-medium rounded-xl text-[#5A493D] hover:bg-[#EAE3D6] transition-colors whitespace-nowrap"
                >
                  {STRINGS.common.cancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                aria-label={STRINGS.aria.resetBoard}
                title={STRINGS.aria.resetBoard}
                className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-[#5A493D] hover:bg-[#EAE3D6] active:scale-95 transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C87A2B]"
              >
                <ResetIcon className="w-[17px] h-[17px]" />
              </button>
            )}
          </div>
        </header>

        {/* Customer Orders Counter */}
        <CustomerCounter
          slotCount={gameStateRef.current.customerSlots}
          customers={customers}
          boardTiers={snapshot.boardTiers}
          draggingTier={snapshot.draggingTier}
          hoveredCustomerId={snapshot.hoveredCustomerId}
          mismatchCustomerId={mismatchCustomerId}
          registerSlotRef={registerSlotRef}
        />

        {/* Quiet Hint + 10-Tier Progress Strip */}
        <section className="px-4 pt-1.5 pb-1 shrink-0 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 min-h-[19px]">
            <p className={`text-[12.5px] leading-snug truncate ${hintTone}`}>
              {hintText}
            </p>
            {!snapshot.tutorialDone ? (
              <button
                type="button"
                onClick={handleSkipTutorial}
                className="px-2 py-0.5 rounded-md text-[11px] font-semibold text-[#5A493D] bg-[#EAE3D6] hover:bg-[#DFD5C5] active:scale-95 transition-[background-color,transform] duration-150 whitespace-nowrap shrink-0"
              >
                {STRINGS.common.skip}
              </button>
            ) : (
              snapshot.customersServed > 0 &&
              !unlockedDef &&
              !snapshot.gridStuck &&
              !clearMode && (
                <span className="text-[11.5px] text-[#8A7868] font-mono-num whitespace-nowrap shrink-0">
                  {STRINGS.common.tierLabel} {snapshot.highestTier}/{MAX_TIER} ·{' '}
                  {snapshot.customersServed} {STRINGS.common.servedSuffix}
                </span>
              )
            )}
          </div>

          <div
            className="grid grid-cols-10 gap-1"
            aria-label={`Discovered ${snapshot.highestTier} of ${MAX_TIER} café tiers`}
          >
            {Array.from({ length: MAX_TIER }, (_, idx) => {
              const tierNum = idx + 1;
              const unlocked = tierNum <= snapshot.highestTier;
              const isLatest = tierNum === snapshot.highestTier;
              return (
                <div
                  key={tierNum}
                  className={`h-1 rounded-full transition-colors duration-200 ${
                    isLatest
                      ? 'bg-[#C87A2B]'
                      : unlocked
                        ? 'bg-[#3D7A5A]'
                        : 'bg-[#DFD7C8]'
                  }`}
                />
              );
            })}
          </div>
        </section>

        {/* Centerpiece: 5x5 HTML5 Canvas Grid */}
        <section className="flex-1 min-h-0 w-full px-3.5 py-1.5 flex items-center justify-center">
          <div className="w-full h-full flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className={`block touch-none rounded-[18px] ${
                clearMode ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
              }`}
              aria-label={STRINGS.aria.boardCanvas}
            />
          </div>
        </section>

        {/* Bottom Action Bar: Spawn + Shop + Clear Drop Zone */}
        <footer className="px-3.5 pt-1.5 pb-3.5 sm:pb-4 shrink-0 flex items-stretch gap-2">
          {/* Primary Spawn Button with Smooth Live Auto-Spawn Timer Bar */}
          <button
            type="button"
            onClick={handleSpawnClick}
            disabled={snapshot.gridFull}
            className={`relative flex-1 h-[54px] rounded-2xl overflow-hidden font-semibold text-[14.5px] transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C87A2B] ${
              snapshot.gridFull
                ? 'bg-[#E2DAD0] text-[#8B7D70] cursor-not-allowed'
                : 'bg-[#C87A2B] text-[#FFFDF9] hover:bg-[#BA6F23] shadow-[0_3px_0_#9B5B1A]'
            }`}
          >
            <div
              ref={progressBarRef}
              aria-hidden="true"
              className="absolute inset-0 bg-white/18 origin-left will-change-transform pointer-events-none"
              style={{ transform: 'scaleX(0)' }}
            />

            <span className="relative z-10 flex items-center justify-between px-3.5 h-full gap-1.5">
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <CoffeeIcon className="w-[17px] h-[17px] shrink-0" />
                <span>
                  {snapshot.gridFull
                    ? STRINGS.hints.gridFull
                    : snapshot.spawnTier > 1
                      ? `${STRINGS.common.spawn} ${STRINGS.shop.tierPrefix}${snapshot.spawnTier}`
                      : STRINGS.common.spawn}
                </span>
              </span>
              <span
                ref={timerLabelRef}
                className={`text-xs font-mono-num whitespace-nowrap ${
                  snapshot.gridFull ? 'text-[#8B7D70]' : 'text-[#FFF4E3]/90'
                }`}
              >
                {snapshot.gridFull ? '25/25' : '3.0s'}
              </span>
            </span>
          </button>

          {/* Upgrade Shop Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playShopToggle(true);
              if (clearMode) setClearMode(false);
              setShopOpen(true);
            }}
            aria-label={
              affordableUpgrades > 0
                ? `Open Upgrade Shop (${affordableUpgrades} available)`
                : 'Open Upgrade Shop'
            }
            className={`h-[54px] px-3.5 rounded-2xl border font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C87A2B] whitespace-nowrap shrink-0 ${
              affordableUpgrades > 0
                ? 'bg-[#FBF0DA] border-[#D69B40] text-[#7D4B09] hover:bg-[#F7E5C4]'
                : 'bg-[#ECE5DA] border-[#D6CBBA] text-[#5C4C40] hover:bg-[#E4DCCE]'
            }`}
          >
            <StoreIcon className="w-4 h-4 shrink-0" />
            <span>
              {affordableUpgrades > 0
                ? `${STRINGS.common.shop} (${affordableUpgrades})`
                : STRINGS.common.shop}
            </span>
          </button>

          {/* Clear Drop Zone & Tap-to-Clear Toggle */}
          <button
            ref={clearZoneRef}
            type="button"
            onClick={handleToggleClearMode}
            aria-pressed={clearMode}
            title="Drag an item here or tap to clear items"
            className={`h-[54px] min-w-[78px] px-3 rounded-2xl border font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A63A4B] whitespace-nowrap shrink-0 ${
              snapshot.overClearZone
                ? 'bg-[#A63A4B] border-[#8D2D3D] text-white scale-[1.03]'
                : clearMode
                  ? 'bg-[#F8E2E6] border-[#C44D5E] text-[#8E2837]'
                  : snapshot.isDragging
                    ? 'bg-[#F3EBE1] border-[#C44D5E]/60 text-[#7A3842]'
                    : snapshot.gridStuck
                      ? 'bg-[#F9E7EA] border-[#C44D5E] text-[#8E2837]'
                      : 'bg-[#ECE5DA] border-[#D6CBBA] text-[#5C4C40] hover:bg-[#E4DCCE]'
            }`}
          >
            <TrashIcon className="w-4 h-4 shrink-0" />
            <span>
              {snapshot.overClearZone
                ? STRINGS.common.drop
                : clearMode
                  ? STRINGS.common.done
                  : STRINGS.common.clear}
            </span>
          </button>
        </footer>

        {/* Upgrade Shop Bottom-Sheet Drawer */}
        <UpgradeShop
          open={shopOpen}
          coins={snapshot.coins}
          levels={upgradeLevels}
          onBuy={handleBuyUpgrade}
          onClose={() => {
            soundEngine.playShopToggle(false);
            setShopOpen(false);
          }}
        />

        {/* Welcome Back Offline Earnings Screen */}
        <WelcomeBackModal
          report={offlineReport}
          doubling={adInProgress}
          onCollect={handleCollectOffline}
          onDouble={handleDoubleOffline}
        />

        {/* Keyboard-toggled Debug Panel (` key, controlled by ENABLE_DEBUG_PANEL) */}
        {ENABLE_DEBUG_PANEL && (
          <DebugPanel
            open={debugOpen}
            coins={snapshot.coins}
            highestTier={snapshot.highestTier}
            gridFull={snapshot.gridFull}
            onAddCoins={handleDebugAddCoins}
            onJumpToTier={handleDebugJumpToTier}
            onSpawnTier={handleDebugSpawnTier}
            onFillBoard={handleDebugFillBoard}
            onClearBoard={handleDebugClearBoard}
            onSimulateOffline={(seconds) => {
              setDebugOpen(false);
              onSimulateOffline(seconds);
            }}
            onClose={() => setDebugOpen(false)}
          />
        )}
      </main>

      {/* Unclipped floating drag tile so dragged items glide seamlessly over Customer cards and Clear zone */}
      <div
        ref={dragOverlayWrapRef}
        aria-hidden="true"
        className="fixed top-0 left-0 pointer-events-none z-40 will-change-transform"
        style={{
          opacity: 0,
          filter: 'drop-shadow(0 10px 14px rgba(35, 26, 20, 0.28))',
        }}
      >
        <canvas ref={dragOverlayCanvasRef} className="block" />
      </div>

      {/* Coin burst animation overlay on serve */}
      <CoinBurstOverlay bursts={coinBursts} onCoinArrive={handleCoinArrive} />
    </div>
  );
}
