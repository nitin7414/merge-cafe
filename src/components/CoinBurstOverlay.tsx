import { useEffect, useRef } from 'react';
import { formatCoins } from '../game/customers';
import { CoinGlyph } from './CustomerCounter';

export interface CoinBurstEvent {
  id: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  reward: number;
}

interface FlyingCoin {
  id: number;
  startX: number;
  startY: number;
  burstX: number;
  burstY: number;
  targetX: number;
  targetY: number;
  delay: number;
  duration: number;
}

interface CoinBurstOverlayProps {
  bursts: readonly CoinBurstEvent[];
  onCoinArrive: () => void;
}

function SingleCoinBurst({
  burst,
  onArrive,
}: {
  burst: CoinBurstEvent;
  onArrive: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const arrivedRef = useRef(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const coinEls = Array.from(
      container.querySelectorAll<HTMLDivElement>('[data-coin-particle]')
    );
    const count = coinEls.length;
    const coins: FlyingCoin[] = coinEls.map((_, i) => {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const dist = 24 + Math.random() * 28;
      return {
        id: i,
        startX: burst.startX,
        startY: burst.startY,
        burstX: burst.startX + Math.cos(angle) * dist,
        burstY: burst.startY + Math.sin(angle) * dist - 6,
        targetX: burst.targetX,
        targetY: burst.targetY,
        delay: i * 28,
        duration: 520 + (i % 3) * 45,
      };
    });

    const startTime = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      let anyAlive = false;

      for (let i = 0; i < coins.length; i++) {
        const c = coins[i];
        const el = coinEls[i];
        const local = elapsed - c.delay;

        if (local < 0) {
          el.style.opacity = '0';
          anyAlive = true;
          continue;
        }

        const t = Math.min(1, local / c.duration);
        if (t < 1) {
          anyAlive = true;
        } else if (!arrivedRef.current) {
          arrivedRef.current = true;
          onArrive();
        }

        // Phase 1 (0..0.34): crisp radial burst; Phase 2 (0.34..1): smooth arc to coin counter
        let x: number;
        let y: number;
        let scale: number;
        let opacity: number;

        if (t < 0.34) {
          const p = t / 0.34;
          const ease = 1 - Math.pow(1 - p, 3);
          x = c.startX + (c.burstX - c.startX) * ease;
          y = c.startY + (c.burstY - c.startY) * ease;
          scale = 0.55 + 0.55 * ease;
          opacity = Math.min(1, p * 2.5);
        } else {
          const p = (t - 0.34) / 0.66;
          const ease = p * p * (3 - 2 * p);
          const ctrlX = (c.burstX + c.targetX) * 0.5;
          const ctrlY = Math.min(c.burstY, c.targetY) - 24;
          const inv = 1 - ease;
          x = inv * inv * c.burstX + 2 * inv * ease * ctrlX + ease * ease * c.targetX;
          y = inv * inv * c.burstY + 2 * inv * ease * ctrlY + ease * ease * c.targetY;
          scale = 1.1 - 0.4 * ease;
          opacity = t > 0.88 ? (1 - t) / 0.12 : 1;
        }

        el.style.opacity = String(Math.max(0, opacity));
        el.style.transform = `translate3d(${x - 9}px, ${y - 9}px, 0) scale(${scale})`;
      }

      if (anyAlive) {
        rafId = requestAnimationFrame(animate);
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [burst, onArrive]);

  return (
    <div ref={containerRef} className="fixed inset-0 pointer-events-none z-50">
      {/* 7 sparkling flying gold coins */}
      {Array.from({ length: 7 }, (_, i) => (
        <div
          key={i}
          data-coin-particle
          className="fixed top-0 left-0 will-change-transform"
          style={{ opacity: 0 }}
        >
          <CoinGlyph className="w-[18px] h-[18px] drop-shadow-[0_2px_3px_rgba(43,33,27,0.28)]" />
        </div>
      ))}

      {/* Floating coin payout text */}
      <div
        className="fixed top-0 left-0 animate-float-reward font-mono-num font-bold text-[15px] text-[#8E5708] drop-shadow-[0_1px_0_rgba(255,253,249,0.95)]"
        style={{
          left: `${burst.startX}px`,
          top: `${burst.startY - 6}px`,
        }}
      >
        +{formatCoins(burst.reward)}
      </div>
    </div>
  );
}

export function CoinBurstOverlay({
  bursts,
  onCoinArrive,
}: CoinBurstOverlayProps) {
  if (bursts.length === 0) return null;

  return (
    <>
      {bursts.map((burst) => (
        <SingleCoinBurst key={burst.id} burst={burst} onArrive={onCoinArrive} />
      ))}
    </>
  );
}
