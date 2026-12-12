import { ItemSpriteCache, roundedRectPath } from './art';
import { soundEngine } from './audio';
import type { CustomerOrder } from './customers';
import {
  GRID_CELL_COUNT,
  GRID_SIZE,
  applyGridDrop,
  canMergeItems,
  findAutoMergePair,
  findFirstMergePair,
  indexToRowCol,
  isGridFull,
  isGridStuck,
  removeGridItem,
  rowColToIndex,
  spawnItemInRandomEmptyCell,
} from './grid';
import type { GameState } from './state';
import { getTierDef } from './tiers';

interface CellPopAnim {
  kind: 'spawn' | 'merge';
  elapsed: number;
  duration: number;
}

interface GlideAnim {
  itemId: number;
  tier: number;
  fromX: number;
  fromY: number;
  toIndex: number;
  elapsed: number;
  duration: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'star';
  rot: number;
}

interface RingBurst {
  x: number;
  y: number;
  startR: number;
  endR: number;
  color: string;
  life: number;
  maxLife: number;
}

interface SwoopTrail {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingLabel {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface DragState {
  pointerId: number;
  fromIndex: number;
  itemId: number;
  tier: number;
  x: number;
  y: number;
  clientX: number;
  clientY: number;
  lastClientX: number;
  startX: number;
  startY: number;
  isTouch: boolean;
  hoverIndex: number;
  overClearZone: boolean;
  hoveredCustomerId: number | null;
  scale: number;
  tiltDeg: number;
}

export interface DragVisualState {
  active: boolean;
  tier: number;
  clientX: number;
  clientY: number;
  size: number;
  scale: number;
  tiltDeg: number;
}

export interface EngineSnapshot {
  highestTier: number;
  totalMerges: number;
  tutorialDone: boolean;
  gridFull: boolean;
  gridStuck: boolean;
  itemCount: number;
  boardTiers: number[];
  coins: number;
  customersServed: number;
  spawnTier: number;
  isDragging: boolean;
  draggingTier: number | null;
  overClearZone: boolean;
  hoveredCustomerId: number | null;
}

export interface CanvasEngineCallbacks {
  onSnapshot: (snapshot: EngineSnapshot) => void;
  onSpawnProgress: (ratio: number, remainingSeconds: number, gridFull: boolean) => void;
  onDragVisual: (visual: DragVisualState) => void;
  onNewTierUnlocked: (tier: number) => void;
  isOverClearZone: (clientX: number, clientY: number) => boolean;
  getHoveredCustomerId: (clientX: number, clientY: number) => number | null;
  onCustomerServed: (
    customer: CustomerOrder,
    clientX: number,
    clientY: number
  ) => void;
  onCustomerMismatch: (customerId: number) => void;
  onBoardMutated?: () => void;
}

export class MergeCanvasEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private state: GameState;
  private callbacks: CanvasEngineCallbacks;
  private sprites = new ItemSpriteCache();

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedClock = 0;
  private paused = false;
  private clearMode = false;

  // Layout geometry (CSS pixels)
  private width = 320;
  private height = 320;
  private dpr = 1;
  private boardX = 0;
  private boardY = 0;
  private boardSize = 320;
  private cellGap = 8;
  private cellSize = 56;
  private boardPadding = 12;

  // Animation state
  private drag: DragState | null = null;
  private cellPops = new Map<number, CellPopAnim>();
  private glides: GlideAnim[] = [];
  private particles: Particle[] = [];
  private rings: RingBurst[] = [];
  private swoops: SwoopTrail[] = [];
  private labels: FloatingLabel[] = [];
  private boardRecoil = 0;

  private resizeObserver: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    state: GameState,
    callbacks: CanvasEngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.state = state;
    this.callbacks = callbacks;

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);
    this.handleLostPointerCapture = this.handleLostPointerCapture.bind(this);
    this.handleCanvasTouchPrevent = this.handleCanvasTouchPrevent.bind(this);
    this.handleWindowTouchMove = this.handleWindowTouchMove.bind(this);
    this.handleContextMenu = this.handleContextMenu.bind(this);
    this.tick = this.tick.bind(this);

    this.attachEvents();
    this.resize();
    this.emitSnapshot();
    this.emitSpawnProgress();
    this.startLoop();
  }

  public setState(nextState: GameState): void {
    this.state = nextState;
    this.drag = null;
    this.hideDragVisual();
    this.cellPops.clear();
    this.glides = [];
    this.particles = [];
    this.rings = [];
    this.swoops = [];
    this.labels = [];
    this.boardRecoil = 0;
    this.emitSnapshot();
    this.emitSpawnProgress();
  }

  public setClearMode(enabled: boolean): void {
    this.clearMode = enabled;
    if (enabled) {
      this.cancelActiveDrag();
    }
  }

  public syncExternalState(): void {
    this.emitSnapshot();
    this.emitSpawnProgress();
    this.render();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.cancelActiveDrag();
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.emitSpawnProgress();
    } else {
      this.lastTimestamp = performance.now();
      this.startLoop();
    }
  }

  public triggerManualSpawn(): boolean {
    soundEngine.unlock();
    if (this.paused) return false;
    const result = spawnItemInRandomEmptyCell(this.state);
    if (!result.spawned || !result.item) {
      return false;
    }

    const pos = this.getCellCenter(result.index);
    this.cellPops.set(result.index, {
      kind: 'spawn',
      elapsed: 0,
      duration: 240,
    });
    this.rings.push({
      x: pos.x,
      y: pos.y,
      startR: this.cellSize * 0.22,
      endR: this.cellSize * 0.6,
      color: 'rgba(200, 122, 43, 0.45)',
      life: 0,
      maxLife: 240,
    });
    soundEngine.playSpawn();
    this.emitSnapshot();
    this.emitSpawnProgress();
    return true;
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.removeEventListener('lostpointercapture', this.handleLostPointerCapture);
    this.canvas.removeEventListener('touchstart', this.handleCanvasTouchPrevent);
    this.canvas.removeEventListener('touchmove', this.handleCanvasTouchPrevent);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('touchmove', this.handleWindowTouchMove);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private attachEvents(): void {
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.addEventListener('lostpointercapture', this.handleLostPointerCapture);
    // Non-passive touch listeners prevent iOS Safari rubber-band scrolling & pull-to-refresh during drag
    this.canvas.addEventListener('touchstart', this.handleCanvasTouchPrevent, { passive: false });
    this.canvas.addEventListener('touchmove', this.handleCanvasTouchPrevent, { passive: false });
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('touchmove', this.handleWindowTouchMove, { passive: false });

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;

    const rect = parent.getBoundingClientRect();
    const side = Math.max(220, Math.floor(Math.min(rect.width, rect.height)));
    // Cap DPR at 2 for crisp visuals without overworking low-end GPUs.
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = side;
    this.height = side;

    this.canvas.width = Math.round(side * this.dpr);
    this.canvas.height = Math.round(side * this.dpr);
    this.canvas.style.width = `${side}px`;
    this.canvas.style.height = `${side}px`;

    this.boardSize = side;
    this.boardX = 0;
    this.boardY = 0;
    this.boardPadding = Math.max(8, Math.round(side * 0.032));
    this.cellGap = Math.max(5, Math.round(side * 0.02));
    this.cellSize =
      (this.boardSize - this.boardPadding * 2 - this.cellGap * (GRID_SIZE - 1)) /
      GRID_SIZE;

    this.sprites.ensureSize(this.cellSize * this.dpr * 1.12);
    this.render();
  }

  private startLoop(): void {
    if (this.rafId !== null || this.paused) return;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick(timestamp: number): void {
    if (this.paused) {
      this.rafId = null;
      return;
    }

    const rawDt = timestamp - this.lastTimestamp;
    this.lastTimestamp = timestamp;
    const dt = Math.min(50, Math.max(0, rawDt));
    this.elapsedClock += dt;

    this.updateTimersAndAnimations(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.tick);
  }

  private updateTimersAndAnimations(dt: number): void {
    // Auto-spawn timer (pauses cleanly when grid is full)
    const full = isGridFull(this.state.grid);
    if (!full) {
      this.state.spawnElapsedMs += dt;
      if (this.state.spawnElapsedMs >= this.state.spawnIntervalMs) {
        this.state.spawnElapsedMs -= this.state.spawnIntervalMs;
        const result = spawnItemInRandomEmptyCell(this.state);
        if (result.spawned) {
          const pos = this.getCellCenter(result.index);
          this.cellPops.set(result.index, {
            kind: 'spawn',
            elapsed: 0,
            duration: 240,
          });
          this.rings.push({
            x: pos.x,
            y: pos.y,
            startR: this.cellSize * 0.2,
            endR: this.cellSize * 0.56,
            color: 'rgba(200, 122, 43, 0.36)',
            life: 0,
            maxLife: 220,
          });
          soundEngine.playSpawn();
          this.emitSnapshot();
        }
      }
    } else {
      this.state.spawnElapsedMs = 0;
    }

    this.emitSpawnProgress();

    // Auto-merge helper timer (runs smoothly when upgraded; defers while dragging so it never snatches a hovered tile)
    if (this.state.autoMergeIntervalMs > 0) {
      this.state.autoMergeElapsedMs += dt;
      if (this.drag) {
        // Stay primed to merge immediately once the player finishes their drop
        this.state.autoMergeElapsedMs = Math.min(
          this.state.autoMergeElapsedMs,
          this.state.autoMergeIntervalMs * 0.95
        );
      } else if (this.state.autoMergeElapsedMs >= this.state.autoMergeIntervalMs) {
        const excluded = new Set<number>();
        for (const g of this.glides) excluded.add(g.toIndex);
        for (const popIdx of this.cellPops.keys()) excluded.add(popIdx);

        const pair = findAutoMergePair(this.state.grid, excluded);
        if (pair) {
          this.state.autoMergeElapsedMs = 0;
          const [fromIndex, toIndex] = pair;
          const fromPos = this.getCellCenter(fromIndex);
          const toPos = this.getCellCenter(toIndex);
          const outcome = applyGridDrop(this.state, fromIndex, toIndex);
          if (outcome.kind === 'merge') {
            const def = getTierDef(outcome.newItem.tier);
            this.swoops.push({
              fromX: fromPos.x,
              fromY: fromPos.y,
              toX: toPos.x,
              toY: toPos.y,
              color: def.accent,
              life: 0,
              maxLife: 240,
            });
            this.triggerMergeVisuals(
              outcome.toIndex,
              outcome.newItem.tier,
              outcome.isNewHighestTier,
              true
            );
            this.callbacks.onBoardMutated?.();
            this.emitSnapshot();
          }
        } else {
          // Stay primed so a merge happens promptly once a pair appears
          this.state.autoMergeElapsedMs = this.state.autoMergeIntervalMs * 0.78;
        }
      }
    }

    // Drag scale & velocity tilt ease
    if (this.drag) {
      let targetScale = 1.15;
      if (this.drag.overClearZone) {
        targetScale = 0.86;
      } else if (this.drag.hoveredCustomerId !== null) {
        const hovered = this.state.customers.find(
          (c) => c.id === this.drag?.hoveredCustomerId
        );
        targetScale = hovered && hovered.requestedTier === this.drag.tier ? 1.22 : 1.04;
      }
      this.drag.scale += (targetScale - this.drag.scale) * Math.min(1, dt * 0.028);
      // Decay horizontal drag tilt smoothly back to upright
      this.drag.tiltDeg *= Math.pow(0.84, dt / 16.67);
      if (Math.abs(this.drag.tiltDeg) < 0.05) this.drag.tiltDeg = 0;
      this.syncDragVisual();
    }

    // Micro board recoil decay
    if (this.boardRecoil > 0.02) {
      this.boardRecoil *= Math.pow(0.8, dt / 16.67);
    } else {
      this.boardRecoil = 0;
    }

    // Pop animations
    for (const [idx, pop] of this.cellPops.entries()) {
      pop.elapsed += dt;
      if (pop.elapsed >= pop.duration) {
        this.cellPops.delete(idx);
      }
    }

    // Glide animations
    for (let i = this.glides.length - 1; i >= 0; i--) {
      this.glides[i].elapsed += dt;
      if (this.glides[i].elapsed >= this.glides[i].duration) {
        this.glides.splice(i, 1);
      }
    }

    // Swoop trails (auto-merge)
    for (let i = this.swoops.length - 1; i >= 0; i--) {
      this.swoops[i].life += dt;
      if (this.swoops[i].life >= this.swoops[i].maxLife) {
        this.swoops.splice(i, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const sec = dt / 1000;
      p.x += p.vx * sec;
      p.y += p.vy * sec;
      p.vy += 260 * sec; // gentle café gravity
      p.vx *= 0.96;
      p.alpha = 1 - p.life / p.maxLife;
    }

    // Ring bursts
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life += dt;
      if (this.rings[i].life >= this.rings[i].maxLife) {
        this.rings.splice(i, 1);
      }
    }

    // Floating labels
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const label = this.labels[i];
      label.life += dt;
      label.y -= (dt / 1000) * 34;
      if (label.life >= label.maxLife) {
        this.labels.splice(i, 1);
      }
    }
  }

  private getCellRect(index: number): { x: number; y: number; size: number } {
    const { row, col } = indexToRowCol(index);
    return {
      x: this.boardX + this.boardPadding + col * (this.cellSize + this.cellGap),
      y: this.boardY + this.boardPadding + row * (this.cellSize + this.cellGap),
      size: this.cellSize,
    };
  }

  private getCellCenter(index: number): { x: number; y: number } {
    const r = this.getCellRect(index);
    return { x: r.x + r.size * 0.5, y: r.y + r.size * 0.5 };
  }

  private getCanvasPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  private hitTestCell(x: number, y: number, generous = false): number {
    const relX = x - (this.boardX + this.boardPadding);
    const relY = y - (this.boardY + this.boardPadding);
    const step = this.cellSize + this.cellGap;

    const col = Math.floor(relX / step);
    const row = Math.floor(relY / step);
    if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) {
      return -1;
    }

    if (!generous) {
      const inCellX = relX - col * step;
      const inCellY = relY - row * step;
      if (inCellX > this.cellSize + this.cellGap * 0.5 || inCellY > this.cellSize + this.cellGap * 0.5) {
        return -1;
      }
    }

    return rowColToIndex(row, col);
  }

  private handlePointerDown(e: PointerEvent): void {
    if (this.paused) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // Ignore secondary touches while an item is already being dragged
    if (this.drag !== null) return;

    soundEngine.unlock();

    const pt = this.getCanvasPoint(e);
    const cellIdx = this.hitTestCell(pt.x, pt.y, true);
    if (cellIdx < 0) return;

    const item = this.state.grid[cellIdx];
    if (!item) return;

    // Clear mode: tap any item to discard it cleanly
    if (this.clearMode) {
      this.discardItemAt(cellIdx);
      return;
    }

    // Cancel any existing glide or pop animation on this cell
    this.glides = this.glides.filter((g) => g.toIndex !== cellIdx);
    this.cellPops.delete(cellIdx);

    const isTouch = e.pointerType === 'touch';
    const liftY = isTouch ? -this.cellSize * 0.3 : 0;

    this.drag = {
      pointerId: e.pointerId,
      fromIndex: cellIdx,
      itemId: item.id,
      tier: item.tier,
      x: pt.x,
      y: pt.y + liftY,
      clientX: e.clientX,
      clientY: e.clientY + liftY,
      lastClientX: e.clientX,
      startX: pt.x,
      startY: pt.y,
      isTouch,
      hoverIndex: cellIdx,
      overClearZone: false,
      hoveredCustomerId: null,
      scale: 1.0,
      tiltDeg: 0,
    };

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }

    this.syncDragVisual();
    soundEngine.playPickup();
    this.emitSnapshot();
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;

    const pt = this.getCanvasPoint(e);
    const liftY = this.drag.isTouch ? -this.cellSize * 0.3 : 0;
    const dx = e.clientX - this.drag.lastClientX;
    this.drag.lastClientX = e.clientX;
    const targetTilt = Math.max(-10, Math.min(10, dx * 0.55));
    this.drag.tiltDeg = this.drag.tiltDeg * 0.65 + targetTilt * 0.35;

    this.drag.x = pt.x;
    this.drag.y = pt.y + liftY;
    this.drag.clientX = e.clientX;
    this.drag.clientY = e.clientY + liftY;

    const hoveredCustomerId = this.callbacks.getHoveredCustomerId(
      this.drag.clientX,
      this.drag.clientY
    );
    const overClear =
      hoveredCustomerId === null &&
      this.callbacks.isOverClearZone(this.drag.clientX, this.drag.clientY);

    const stateChanged =
      overClear !== this.drag.overClearZone ||
      hoveredCustomerId !== this.drag.hoveredCustomerId;

    this.drag.hoveredCustomerId = hoveredCustomerId;
    this.drag.overClearZone = overClear;

    if (overClear || hoveredCustomerId !== null) {
      this.drag.hoverIndex = -1;
    } else {
      // Hit test using visual item center so snapping matches what the player sees.
      this.drag.hoverIndex = this.hitTestCell(this.drag.x, this.drag.y, true);
    }

    this.syncDragVisual();
    if (stateChanged) {
      this.emitSnapshot();
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;

    const drag = this.drag;
    this.drag = null;
    this.hideDragVisual();

    try {
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    // Guard against stale drag if the origin cell changed unexpectedly
    const originItem = this.state.grid[drag.fromIndex];
    if (!originItem || originItem.id !== drag.itemId || originItem.tier !== drag.tier) {
      this.emitSnapshot();
      return;
    }

    // 1. Check drop on a Customer card
    const droppedCustomerId =
      drag.hoveredCustomerId ??
      this.callbacks.getHoveredCustomerId(drag.clientX, drag.clientY);

    if (droppedCustomerId !== null) {
      const customer = this.state.customers.find((c) => c.id === droppedCustomerId);
      if (customer && customer.requestedTier === drag.tier) {
        const servedItem = removeGridItem(this.state, drag.fromIndex);
        if (servedItem) {
          if (customer.kind === 'combo') {
            const required = customer.requiredCount ?? 2;
            const nextDelivered = (customer.deliveredCount ?? 0) + 1;
            customer.deliveredCount = nextDelivered;
            if (nextDelivered < required) {
              const partialTip = Math.max(1, Math.round(customer.reward * 0.3));
              this.state.coins += partialTip;
              this.state.totalCoinsEarned += partialTip;
              soundEngine.playMerge(drag.tier);
              this.callbacks.onCustomerServed(
                { ...customer, reward: partialTip },
                drag.clientX,
                drag.clientY
              );
              this.emitSnapshot();
              this.emitSpawnProgress();
              return;
            }
          }
          // Check if rush timer expired; if so, revert bonus to 1x
          let finalReward = customer.reward;
          if (
            customer.kind === 'rush' &&
            customer.rushExpiresAt &&
            Date.now() > customer.rushExpiresAt &&
            (customer.bonusMultiplier ?? 1) > 1
          ) {
            finalReward = Math.max(
              1,
              Math.round(customer.reward / (customer.bonusMultiplier ?? 1))
            );
          }
          this.state.coins += finalReward;
          this.state.totalCoinsEarned += finalReward;
          this.state.customersServed += 1;
          soundEngine.playServe();
          this.callbacks.onCustomerServed(
            { ...customer, reward: finalReward },
            drag.clientX,
            drag.clientY
          );
          this.emitSnapshot();
          this.emitSpawnProgress();
          return;
        }
      } else if (customer) {
        // Wrong tier for this customer -> gentle snap-back
        soundEngine.playWrongDrop();
        this.callbacks.onCustomerMismatch(customer.id);
        this.glides.push({
          itemId: drag.itemId,
          tier: drag.tier,
          fromX: Math.max(0, Math.min(this.width, drag.x)),
          fromY: Math.max(0, Math.min(this.height, drag.y)),
          toIndex: drag.fromIndex,
          elapsed: 0,
          duration: 150,
        });
        this.emitSnapshot();
        return;
      }
    }

    // 2. Check drop on external Clear zone
    if (
      drag.overClearZone ||
      this.callbacks.isOverClearZone(drag.clientX, drag.clientY)
    ) {
      this.discardItemAt(drag.fromIndex, {
        x: Math.max(0, Math.min(this.width, drag.x)),
        y: Math.max(0, Math.min(this.height, drag.y)),
      });
      return;
    }

    const targetIndex = this.hitTestCell(drag.x, drag.y, true);

    // Released outside grid or on same cell -> smooth snap back
    if (targetIndex < 0 || targetIndex === drag.fromIndex) {
      this.glides.push({
        itemId: drag.itemId,
        tier: drag.tier,
        fromX: Math.max(0, Math.min(this.width, drag.x)),
        fromY: Math.max(0, Math.min(this.height, drag.y)),
        toIndex: drag.fromIndex,
        elapsed: 0,
        duration: 135,
      });
      soundEngine.playPlace();
      this.emitSnapshot();
      return;
    }

    const outcome = applyGridDrop(this.state, drag.fromIndex, targetIndex);

    if (outcome.kind === 'move') {
      this.glides.push({
        itemId: outcome.item.id,
        tier: outcome.item.tier,
        fromX: drag.x,
        fromY: drag.y,
        toIndex: outcome.toIndex,
        elapsed: 0,
        duration: 120,
      });
      soundEngine.playPlace();
    } else if (outcome.kind === 'swap') {
      const targetCenter = this.getCellCenter(outcome.toIndex);
      this.glides.push({
        itemId: outcome.movedItem.id,
        tier: outcome.movedItem.tier,
        fromX: drag.x,
        fromY: drag.y,
        toIndex: outcome.toIndex,
        elapsed: 0,
        duration: 125,
      });
      this.glides.push({
        itemId: outcome.swappedItem.id,
        tier: outcome.swappedItem.tier,
        fromX: targetCenter.x,
        fromY: targetCenter.y,
        toIndex: outcome.fromIndex,
        elapsed: 0,
        duration: 155,
      });
      soundEngine.playSwap();
    } else if (outcome.kind === 'merge') {
      this.triggerMergeVisuals(
        outcome.toIndex,
        outcome.newItem.tier,
        outcome.isNewHighestTier,
        false
      );
      this.callbacks.onBoardMutated?.();
    }

    this.emitSnapshot();
  }

  private triggerMergeVisuals(
    targetIndex: number,
    newTier: number,
    isNewHighestTier: boolean,
    isAutoMerge: boolean
  ): void {
    const center = this.getCellCenter(targetIndex);
    const def = getTierDef(newTier);

    this.cellPops.set(targetIndex, {
      kind: 'merge',
      elapsed: 0,
      duration: 340,
    });

    this.spawnMergeParticles(
      center.x,
      center.y,
      def.accent,
      isNewHighestTier ? 26 : 16,
      isNewHighestTier || newTier >= 4
    );

    this.rings.push({
      x: center.x,
      y: center.y,
      startR: this.cellSize * 0.22,
      endR: this.cellSize * (isNewHighestTier ? 0.96 : 0.74),
      color: def.accent,
      life: 0,
      maxLife: 340,
    });

    this.labels.push({
      x: center.x,
      y: center.y - this.cellSize * 0.3,
      text: isNewHighestTier ? `New! ${def.name}` : def.name,
      color: isNewHighestTier ? '#A45D16' : '#3E2D22',
      life: 0,
      maxLife: isNewHighestTier ? 1200 : 750,
    });

    if (isNewHighestTier) {
      this.boardRecoil = 3.2;
      soundEngine.playNewTier();
      this.callbacks.onNewTierUnlocked(newTier);
    } else if (isAutoMerge) {
      soundEngine.playAutoMerge(newTier);
    } else {
      soundEngine.playMerge(newTier);
    }
  }

  private handlePointerCancel(e: PointerEvent): void {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    this.cancelActiveDrag();
  }

  private handleLostPointerCapture(e: PointerEvent): void {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    this.cancelActiveDrag();
  }

  private handleCanvasTouchPrevent(e: TouchEvent): void {
    if (e.cancelable) {
      e.preventDefault();
    }
  }

  private handleWindowTouchMove(e: TouchEvent): void {
    if (this.drag && e.cancelable) {
      e.preventDefault();
    }
  }

  private handleContextMenu(e: Event): void {
    e.preventDefault();
  }

  private cancelActiveDrag(): void {
    if (!this.drag) return;
    const drag = this.drag;
    this.drag = null;
    this.hideDragVisual();
    this.glides.push({
      itemId: drag.itemId,
      tier: drag.tier,
      fromX: Math.max(0, Math.min(this.width, drag.x)),
      fromY: Math.max(0, Math.min(this.height, drag.y)),
      toIndex: drag.fromIndex,
      elapsed: 0,
      duration: 120,
    });
    this.emitSnapshot();
  }

  private syncDragVisual(): void {
    if (!this.drag) return;
    this.callbacks.onDragVisual({
      active: true,
      tier: this.drag.tier,
      clientX: this.drag.clientX,
      clientY: this.drag.clientY,
      size: this.cellSize,
      scale: this.drag.scale,
      tiltDeg: this.drag.tiltDeg,
    });
  }

  private hideDragVisual(): void {
    this.callbacks.onDragVisual({
      active: false,
      tier: 1,
      clientX: 0,
      clientY: 0,
      size: this.cellSize,
      scale: 1,
      tiltDeg: 0,
    });
  }

  private discardItemAt(index: number, puffOrigin?: { x: number; y: number }): void {
    const removed = removeGridItem(this.state, index);
    if (!removed) return;

    const origin = puffOrigin ?? this.getCellCenter(index);
    const def = getTierDef(removed.tier);
    this.spawnMergeParticles(origin.x, origin.y, def.tileBorder, 10, false);
    soundEngine.playDiscard();
    this.callbacks.onBoardMutated?.();
    this.emitSnapshot();
    this.emitSpawnProgress();
  }

  private spawnMergeParticles(
    x: number,
    y: number,
    accentColor: string,
    count: number,
    includeStars = false
  ): void {
    const palette = [accentColor, '#F5C45E', '#FFF8EC', '#D98E46'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = 65 + Math.random() * 120;
      const isStar = includeStars && i % 3 === 0;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 38,
        size: isStar ? 4.5 + Math.random() * 2.5 : 2.8 + Math.random() * 3.2,
        color: isStar ? '#F5BE3B' : palette[i % palette.length],
        alpha: 1,
        life: 0,
        maxLife: 340 + Math.random() * 190,
        shape: isStar ? 'star' : 'circle',
        rot: Math.random() * Math.PI,
      });
    }
  }

  private emitSnapshot(): void {
    let itemCount = 0;
    const tiersSet = new Set<number>();
    for (let i = 0; i < this.state.grid.length; i++) {
      const cell = this.state.grid[i];
      if (cell !== null) {
        itemCount++;
        tiersSet.add(cell.tier);
      }
    }
    this.callbacks.onSnapshot({
      highestTier: this.state.highestTier,
      totalMerges: this.state.totalMerges,
      tutorialDone: this.state.tutorialDone,
      gridFull: isGridFull(this.state.grid),
      gridStuck: isGridStuck(this.state.grid),
      itemCount,
      boardTiers: Array.from(tiersSet),
      coins: this.state.coins,
      customersServed: this.state.customersServed,
      spawnTier: this.state.spawnTier,
      isDragging: this.drag !== null,
      draggingTier: this.drag?.tier ?? null,
      overClearZone: this.drag?.overClearZone ?? false,
      hoveredCustomerId: this.drag?.hoveredCustomerId ?? null,
    });
  }

  private emitSpawnProgress(): void {
    const full = isGridFull(this.state.grid);
    const ratio = full
      ? 0
      : Math.max(0, Math.min(1, this.state.spawnElapsedMs / this.state.spawnIntervalMs));
    const remainingSeconds = full
      ? 0
      : Math.max(0, (this.state.spawnIntervalMs - this.state.spawnElapsedMs) / 1000);
    this.callbacks.onSpawnProgress(ratio, remainingSeconds, full);
  }

  private computePopTransform(pop: CellPopAnim): {
    scaleX: number;
    scaleY: number;
    offsetY: number;
  } {
    const t = Math.min(1, pop.elapsed / pop.duration);
    if (pop.kind === 'spawn') {
      // Soft drop-in bounce with subtle landing squash
      if (t < 0.52) {
        const p = t / 0.52;
        const ease = 1 - Math.pow(1 - p, 3);
        return {
          scaleX: 0.35 + 0.78 * ease,
          scaleY: 0.45 + 0.44 * ease,
          offsetY: -10 * (1 - ease),
        };
      }
      const p = (t - 0.52) / 0.48;
      const ease = 1 - Math.pow(1 - p, 2);
      return {
        scaleX: 1.13 - 0.13 * ease,
        scaleY: 0.89 + 0.11 * ease,
        offsetY: 0,
      };
    }

    // Tactile Disney-style merge squash & stretch: squish wide -> pop tall -> settle
    if (t < 0.28) {
      const p = t / 0.28;
      const ease = 1 - Math.pow(1 - p, 3);
      return {
        scaleX: 0.72 + 0.58 * ease,
        scaleY: 0.72 + 0.08 * ease,
        offsetY: 2 * ease,
      };
    }
    if (t < 0.64) {
      const p = (t - 0.28) / 0.36;
      const ease = 1 - Math.pow(1 - p, 2);
      return {
        scaleX: 1.3 - 0.38 * ease,
        scaleY: 0.8 + 0.35 * ease,
        offsetY: 2 - 4 * ease,
      };
    }
    const p = (t - 0.64) / 0.36;
    const ease = 1 - Math.pow(1 - p, 2);
    return {
      scaleX: 0.92 + 0.08 * ease,
      scaleY: 1.15 - 0.15 * ease,
      offsetY: -2 * (1 - ease),
    };
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Outer tray background
    ctx.fillStyle = '#EFE9DE';
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle celebratory board recoil on new-tier discovery
    if (this.boardRecoil > 0) {
      ctx.translate(0, this.boardRecoil);
    }

    // Board tray frame
    const frameRadius = Math.max(14, Math.round(this.boardSize * 0.045));
    roundedRectPath(ctx, 1, 1, this.boardSize - 2, this.boardSize - 2, frameRadius);
    ctx.fillStyle = '#E5DDD0';
    ctx.fill();
    ctx.strokeStyle = '#D0C5B3';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const draggedItem = this.drag
      ? { id: this.drag.itemId, tier: this.drag.tier }
      : null;

    // Track active customer-requested tiers for gentle ready-to-serve micro-bob
    const requestedTiers = new Set<number>();
    for (const c of this.state.customers) {
      requestedTiers.add(c.requestedTier);
    }

    // 1. Draw all 25 recessed cell wells + drag hover highlights
    const cellRadius = Math.max(8, this.cellSize * 0.2);
    for (let i = 0; i < GRID_CELL_COUNT; i++) {
      const rect = this.getCellRect(i);
      const cellItem = this.state.grid[i];
      const isSource = this.drag?.fromIndex === i;
      const isHover = this.drag?.hoverIndex === i && !isSource;
      const isMatch =
        draggedItem !== null &&
        !isSource &&
        canMergeItems(draggedItem, cellItem);

      roundedRectPath(ctx, rect.x, rect.y, rect.size, rect.size, cellRadius);
      if (isHover && isMatch) {
        ctx.fillStyle = '#D7E8DC';
      } else if (isMatch) {
        ctx.fillStyle = '#DFEBE2';
      } else if (isHover) {
        ctx.fillStyle = '#D6CCBC';
      } else {
        ctx.fillStyle = '#DBD2C3';
      }
      ctx.fill();

      ctx.strokeStyle = isMatch ? 'rgba(61, 122, 90, 0.35)' : 'rgba(92, 74, 56, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (isHover && isMatch) {
        const pulse = 1 + Math.sin(this.elapsedClock * 0.015) * 0.03;
        ctx.save();
        ctx.translate(rect.x + rect.size / 2, rect.y + rect.size / 2);
        ctx.scale(pulse, pulse);
        roundedRectPath(
          ctx,
          -rect.size / 2 - 1,
          -rect.size / 2 - 1,
          rect.size + 2,
          rect.size + 2,
          cellRadius + 1
        );
        ctx.strokeStyle = '#3D7A5A';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      } else if (isHover && !cellItem) {
        ctx.save();
        ctx.setLineDash([5, 4]);
        roundedRectPath(
          ctx,
          rect.x + 2,
          rect.y + 2,
          rect.size - 4,
          rect.size - 4,
          cellRadius - 1
        );
        ctx.strokeStyle = 'rgba(122, 94, 68, 0.55)';
        ctx.lineWidth = 1.75;
        ctx.stroke();
        ctx.restore();
      } else if (isHover && cellItem && !isMatch) {
        roundedRectPath(
          ctx,
          rect.x + 1,
          rect.y + 1,
          rect.size - 2,
          rect.size - 2,
          cellRadius
        );
        ctx.strokeStyle = 'rgba(184, 118, 43, 0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (this.clearMode && cellItem) {
        roundedRectPath(
          ctx,
          rect.x + 1,
          rect.y + 1,
          rect.size - 2,
          rect.size - 2,
          cellRadius
        );
        ctx.strokeStyle = 'rgba(196, 77, 94, 0.65)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    const glidingTargets = new Set<number>();
    for (const g of this.glides) {
      glidingTargets.add(g.toIndex);
    }

    // 2. Draw stationary items with squash/stretch & gentle customer-order bob
    for (let i = 0; i < GRID_CELL_COUNT; i++) {
      const item = this.state.grid[i];
      if (!item) continue;
      if (this.drag && this.drag.fromIndex === i) continue;
      if (glidingTargets.has(i)) continue;

      const center = this.getCellCenter(i);
      let scaleX = 1;
      let scaleY = 1;
      let offsetY = 0;

      const pop = this.cellPops.get(i);
      if (pop) {
        const tf = this.computePopTransform(pop);
        scaleX = tf.scaleX;
        scaleY = tf.scaleY;
        offsetY = tf.offsetY;
      } else if (
        this.drag &&
        this.drag.hoverIndex === i &&
        canMergeItems(draggedItem, item)
      ) {
        scaleX = 1.08;
        scaleY = 1.08;
      } else if (requestedTiers.has(item.tier) && !this.clearMode) {
        // Gentle micro-bob on treats currently wanted by a customer
        offsetY = Math.sin(this.elapsedClock * 0.0045 + i * 0.7) * 1.4;
      }

      this.drawItemAt(item.tier, center.x, center.y + offsetY, scaleX, scaleY);

      // Subtle golden glint on Tier 10 Grand Patisserie
      if (item.tier === 10 && !pop) {
        const glint = 0.35 + 0.65 * Math.abs(Math.sin(this.elapsedClock * 0.003 + i));
        this.drawFourPointStar(
          center.x + this.cellSize * 0.28,
          center.y - this.cellSize * 0.28 + offsetY,
          4.5 * glint,
          '#F5BC38',
          glint * 0.9
        );
      }
    }

    // 3. Draw gliding items (moves, swaps, snap-backs)
    for (const g of this.glides) {
      const t = Math.min(1, g.elapsed / g.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const dest = this.getCellCenter(g.toIndex);
      const cx = g.fromX + (dest.x - g.fromX) * ease;
      const cy = g.fromY + (dest.y - g.fromY) * ease;
      const liftScale = 1 + Math.sin(t * Math.PI) * 0.07;
      this.drawItemAt(g.tier, cx, cy, liftScale, liftScale);
    }

    // 3b. Auto-merge swoop trails
    for (const s of this.swoops) {
      const t = Math.min(1, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.75;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1.5, 5 * (1 - t));
      ctx.lineCap = 'round';
      ctx.beginPath();
      const headX = s.fromX + (s.toX - s.fromX) * Math.min(1, t * 1.6);
      const headY = s.fromY + (s.toY - s.fromY) * Math.min(1, t * 1.6);
      const tailT = Math.max(0, t * 1.3 - 0.3);
      const tailX = s.fromX + (s.toX - s.fromX) * tailT;
      const tailY = s.fromY + (s.toY - s.fromY) * tailT;
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(headX, headY);
      ctx.stroke();
      ctx.restore();
    }

    // 4. First-merge visual tutorial pointer
    if (!this.state.tutorialDone && !this.drag && !this.clearMode) {
      const pair = findFirstMergePair(this.state.grid);
      if (pair) {
        this.drawTutorialCue(pair[0], pair[1]);
      }
    }

    // 5. Ring bursts
    for (const ring of this.rings) {
      const t = Math.min(1, ring.life / ring.maxLife);
      const ease = 1 - Math.pow(1 - t, 2);
      const radius = ring.startR + (ring.endR - ring.startR) * ease;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = Math.max(1.5, 4 * (1 - t));
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Particles (crumbs + 4-point patisserie stars)
    for (const p of this.particles) {
      const sz = p.size * (0.45 + 0.55 * p.alpha);
      if (p.shape === 'star') {
        this.drawFourPointStar(p.x, p.y, sz * 1.3, p.color, p.alpha, p.rot + p.life * 0.008);
      } else {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, sz, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 7. Floating merge labels
    for (const label of this.labels) {
      const t = Math.min(1, label.life / label.maxLife);
      const alpha = t < 0.2 ? t / 0.2 : 1 - Math.pow((t - 0.2) / 0.8, 1.5);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(247, 245, 240, 0.94)';
      ctx.strokeText(label.text, label.x, label.y);
      ctx.fillStyle = label.color;
      ctx.fillText(label.text, label.x, label.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawItemAt(
    tier: number,
    cx: number,
    cy: number,
    scaleX: number,
    scaleY: number
  ): void {
    const sprite = this.sprites.getSprite(tier);
    if (!sprite) return;

    const w = this.cellSize * scaleX;
    const h = this.cellSize * scaleY;
    this.ctx.drawImage(sprite, cx - w / 2, cy - h / 2, w, h);
  }

  private drawFourPointStar(
    cx: number,
    cy: number,
    radius: number,
    color: string,
    alpha: number,
    rotation = 0
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    ctx.fillStyle = color;
    ctx.beginPath();
    const inner = radius * 0.36;
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? radius : inner;
      const a = (i * Math.PI) / 4;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawTutorialCue(fromIdx: number, toIdx: number): void {
    const a = this.getCellCenter(fromIdx);
    const b = this.getCellCenter(toIdx);
    const ctx = this.ctx;

    // Arch control point above midpoint
    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5 - this.cellSize * 0.55;

    const cycle = (this.elapsedClock % 1700) / 1700;
    const moveT = cycle < 0.72 ? easeInOutCubic(cycle / 0.72) : 1;

    // Gentle highlight ring around both tutorial cells
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedClock * 0.006);
    ctx.save();
    ctx.strokeStyle = `rgba(61, 122, 90, ${0.42 + pulse * 0.35})`;
    ctx.lineWidth = 2.25;
    for (const pt of [a, b]) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, this.cellSize * (0.46 + pulse * 0.04), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Dashed curved guide arc
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(61, 122, 90, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(midX, midY, b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Animated hand pointer traveling from A -> B along quadratic Bezier
    const inv = 1 - moveT;
    const dotX = inv * inv * a.x + 2 * inv * moveT * midX + moveT * moveT * b.x;
    const dotY = inv * inv * a.y + 2 * inv * moveT * midY + moveT * moveT * b.y;
    const fadeOut = cycle > 0.72 ? 1 - (cycle - 0.72) / 0.28 : 1;
    const pressScale = cycle < 0.14 ? 0.92 + (cycle / 0.14) * 0.08 : 1;

    ctx.save();
    ctx.globalAlpha = fadeOut;
    ctx.translate(dotX, dotY);
    ctx.scale(pressScale, pressScale);

    // Hand-drawn-style pointing hand silhouette (matches SVG/canvas art style)
    ctx.fillStyle = '#FAF8F4';
    ctx.strokeStyle = '#2B211B';
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    // Index finger pointing up-left toward the tile
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -13);
    ctx.arc(2.5, -13, 2.5, Math.PI, 0, false);
    ctx.lineTo(5, -5);
    // Middle, ring, pinky knuckles
    ctx.arc(7.5, -5, 2.3, Math.PI, 0, false);
    ctx.arc(11.8, -3.5, 2.1, Math.PI, 0, false);
    ctx.arc(15.5, -1.5, 1.9, Math.PI, 0, false);
    // Palm & wrist
    ctx.lineTo(17.4, 5.5);
    ctx.quadraticCurveTo(16.5, 12.5, 9.5, 13.5);
    ctx.lineTo(3.5, 13.5);
    // Thumb
    ctx.quadraticCurveTo(-1.5, 11.5, -4.5, 6.5);
    ctx.quadraticCurveTo(-6, 3.8, -3.5, 2.4);
    ctx.quadraticCurveTo(-1.5, 1.5, 0, 4);
    ctx.closePath();

    ctx.shadowColor = 'rgba(35, 26, 20, 0.26)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
