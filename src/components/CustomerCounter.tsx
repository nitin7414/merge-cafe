import { useEffect, useRef, useState } from 'react';
import { renderItemIconToCanvas } from '../game/art';
import { BoltIcon, CheckIcon, CrownIcon, LayersIcon } from './Icons';
import {
  CUSTOMER_PROFILES,
  formatCoins,
  type CustomerOrder,
} from '../game/customers';
import { CUSTOMERS_CONFIG } from '../game/gameData';
import { STRINGS } from '../game/strings';
import { getTierDef } from '../game/tiers';

export function CoinGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="10" cy="10" r="8.5" fill="#F2BE42" stroke="#9B6810" strokeWidth="1.5" />
      <circle cx="10" cy="10" r="6" fill="#FAD46B" stroke="#C58B1E" strokeWidth="1" />
      <path
        d="M10 6.5V13.5M8.2 8.2C8.6 7.6 9.3 7.3 10 7.3C11.1 7.3 11.8 7.9 11.8 8.7C11.8 9.6 10.9 9.9 10 10.1C9.1 10.3 8.2 10.7 8.2 11.6C8.2 12.4 9 13 10 13C10.8 13 11.5 12.7 11.9 12.1"
        stroke="#8F5D0B"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CustomerAvatar({
  avatarId,
  excited,
  compact,
}: {
  avatarId: number;
  excited: boolean;
  compact?: boolean;
}) {
  const profile =
    CUSTOMER_PROFILES[avatarId % CUSTOMER_PROFILES.length] ?? CUSTOMER_PROFILES[0];

  return (
    <svg
      viewBox="0 0 48 48"
      className={compact ? 'w-7 h-7 shrink-0' : 'w-10 h-10 shrink-0'}
      aria-hidden="true"
    >
      {/* Warm circular portrait backdrop */}
      <circle cx="24" cy="24" r="22" fill="#EDE6DA" stroke="#D8CEBE" strokeWidth="1.5" />

      {/* Hair back layer for bun / bob */}
      {profile.style === 'bun' && (
        <circle cx="24" cy="9.5" r="5.5" fill={profile.hair} />
      )}
      {profile.style === 'bob' && (
        <path
          d="M11 26C11 14 16 10 24 10C32 10 37 14 37 26L35 33H13L11 26Z"
          fill={profile.hair}
        />
      )}

      {/* Shoulders / café sweater */}
      <path
        d="M8.5 41.5C11.2 34.5 17 31.8 24 31.8C31 31.8 36.8 34.5 39.5 41.5C35.5 44.5 30 46 24 46C18 46 12.5 44.5 8.5 41.5Z"
        fill={profile.shirt}
      />
      {/* Collar detail */}
      <path
        d="M19.5 32.3L24 36L28.5 32.3"
        stroke={profile.accent}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Neck & face */}
      <rect x="21" y="28" width="6" height="5" rx="2" fill={profile.skin} />
      <circle cx="24" cy="22.5" r="9.5" fill={profile.skin} />

      {/* Hair front & headwear */}
      {profile.style === 'bun' && (
        <path
          d="M14.5 21C15 14.5 19 12 24 12C29 12 33 14.5 33.5 21C30.5 17.8 27 16.5 24 16.5C21 16.5 17.5 17.8 14.5 21Z"
          fill={profile.hair}
        />
      )}
      {profile.style === 'curly' && (
        <g fill={profile.hair}>
          <circle cx="16.5" cy="16" r="4" />
          <circle cx="21" cy="13.5" r="4.2" />
          <circle cx="26.5" cy="13.5" r="4.2" />
          <circle cx="31.5" cy="16" r="4" />
        </g>
      )}
      {profile.style === 'bob' && (
        <path
          d="M14.5 20C15.5 13.5 19.5 12 24 12C28.5 12 32.5 13.5 33.5 20C30.5 17.2 26.8 16.5 22 17.5C18.5 18.2 16.2 18.8 14.5 20Z"
          fill={profile.hair}
        />
      )}
      {profile.style === 'beanie' && (
        <g>
          <path
            d="M14.5 19.5C15 12.5 19 9.5 24 9.5C29 9.5 33 12.5 33.5 19.5H14.5Z"
            fill={profile.accent}
          />
          <rect x="13.5" y="17.5" width="21" height="3.6" rx="1.8" fill="#B57128" />
        </g>
      )}
      {profile.style === 'glasses' && (
        <g>
          <path
            d="M14.5 20.5C15 13.8 19 11.5 24 11.5C29 11.5 33 13.8 33.5 20.5C30 17.4 27 16.2 24 16.2C21 16.2 18 17.4 14.5 20.5Z"
            fill={profile.hair}
          />
          <circle cx="20.4" cy="22.8" r="3" stroke="#2B211B" strokeWidth="1.2" fill="none" />
          <circle cx="27.6" cy="22.8" r="3" stroke="#2B211B" strokeWidth="1.2" fill="none" />
          <line x1="23.4" y1="22.8" x2="24.6" y2="22.8" stroke="#2B211B" strokeWidth="1.2" />
        </g>
      )}
      {profile.style === 'beret' && (
        <g>
          <path
            d="M14.5 20.5C15.5 14.5 19.5 12.5 24 12.5C28.5 12.5 32.5 14.5 33.5 20.5C30 18 26.5 17 24 17C21.5 17 18 18 14.5 20.5Z"
            fill={profile.hair}
          />
          <ellipse cx="25.5" cy="12.5" rx="10.5" ry="4.5" transform="rotate(-8 25.5 12.5)" fill={profile.accent} />
        </g>
      )}

      {/* Eyes */}
      {excited ? (
        <>
          <path d="M18.8 22.8Q20.4 21 22 22.8" stroke="#2B211B" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <path d="M26 22.8Q27.6 21 29.2 22.8" stroke="#2B211B" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <circle cx="20.4" cy="22.8" r="1.25" fill="#2B211B" />
          <circle cx="27.6" cy="22.8" r="1.25" fill="#2B211B" />
        </>
      )}

      {/* Rosy cheeks */}
      <circle cx="17.8" cy="25.2" r="1.4" fill="#D97A7A" fillOpacity="0.32" />
      <circle cx="30.2" cy="25.2" r="1.4" fill="#D97A7A" fillOpacity="0.32" />

      {/* Warm smile */}
      {excited ? (
        <path d="M20.5 26.2Q24 29.8 27.5 26.2Z" fill="#A6484E" />
      ) : (
        <path
          d="M21 26.5Q24 28.8 27 26.5"
          stroke="#6A3E2A"
          strokeWidth="1.4"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
}

function OrderItemCanvas({ tier, size = 34 }: { tier: number; size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderItemIconToCanvas(canvas, tier, size, false);
  }, [tier, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size * 2}
      height={size * 2}
      style={{ width: `${size}px`, height: `${size}px` }}
      className="block pointer-events-none"
      aria-hidden="true"
    />
  );
}

interface CustomerCounterProps {
  slotCount: number;
  customers: readonly CustomerOrder[];
  boardTiers: readonly number[];
  draggingTier: number | null;
  hoveredCustomerId: number | null;
  mismatchCustomerId: number | null;
  registerSlotRef: (customerId: number, el: HTMLDivElement | null) => void;
}

export function CustomerCounter({
  slotCount,
  customers,
  boardTiers,
  draggingTier,
  hoveredCustomerId,
  mismatchCustomerId,
  registerSlotRef,
}: CustomerCounterProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasRushCustomer = customers.some(
    (c) => c.kind === 'rush' && typeof c.rushExpiresAt === 'number' && c.rushExpiresAt > nowMs
  );

  useEffect(() => {
    if (!hasRushCustomer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [hasRushCustomer]);

  const boardTierSet = new Set(boardTiers);
  const bySlot = new Map<number, CustomerOrder>();
  for (const c of customers) {
    bySlot.set(c.slotIndex, c);
  }

  const compact = slotCount >= 4;

  return (
    <section
      aria-label={STRINGS.customers.counterLabel}
      className="px-3.5 pt-2.5 pb-1 shrink-0"
    >
      <div
        className={`grid ${compact ? 'gap-1.5' : 'gap-2'}`}
        style={{
          gridTemplateColumns: `repeat(${slotCount}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: slotCount }, (_, slotIdx) => {
          const customer = bySlot.get(slotIdx);

          if (!customer) {
            return (
              <div
                key={`empty-${slotIdx}`}
                className="h-[88px] rounded-2xl border border-dashed border-[#D8CEBE] bg-[#EFEAE0]/60 flex items-center justify-center px-1"
              >
                <span className="text-[10.5px] font-medium text-[#9A8A7A] text-center">
                  Next
                </span>
              </div>
            );
          }

          const tierDef = getTierDef(customer.requestedTier);
          const hasMatchingItem = boardTierSet.has(customer.requestedTier);
          const isDragMatch = draggingTier === customer.requestedTier;
          const isHovered = hoveredCustomerId === customer.id;
          const isHoveredMatch = isHovered && isDragMatch;
          const isHoveredWrong = isHovered && draggingTier !== null && !isDragMatch;
          const isShaking = mismatchCustomerId === customer.id;
          const kind = customer.kind ?? 'regular';
          const rushRemainingMs =
            kind === 'rush' && customer.rushExpiresAt
              ? Math.max(0, customer.rushExpiresAt - nowMs)
              : 0;
          const rushActive = kind === 'rush' && rushRemainingMs > 0;
          const rushRatio = rushActive
            ? Math.min(1, rushRemainingMs / CUSTOMERS_CONFIG.mechanics.rushDurationMs)
            : 0;
          const displayReward =
            kind === 'rush' && !rushActive && (customer.bonusMultiplier ?? 1) > 1
              ? Math.max(1, Math.round(customer.reward / (customer.bonusMultiplier ?? 1)))
              : customer.reward;

          let cardClass =
            'bg-[#FFFDF9] border-[#DDD3C4] shadow-[0_2px_0_rgba(122,102,82,0.12)]';
          if (isHoveredMatch) {
            cardClass =
              'bg-[#E6F4EC] border-[#3D7A5A] shadow-[0_0_0_2px_rgba(61,122,90,0.25)] scale-[1.03]';
          } else if (isDragMatch) {
            cardClass =
              'bg-[#F2FAF5] border-[#5C9A77] shadow-[0_2px_0_rgba(61,122,90,0.18)]';
          } else if (isHoveredWrong || isShaking) {
            cardClass = 'bg-[#FCECEF] border-[#C44D5E]';
          } else if (hasMatchingItem) {
            cardClass =
              'bg-[#FFFDF9] border-[#B6CEBE] shadow-[0_2px_0_rgba(61,122,90,0.12)]';
          }

          return (
            <div key={customer.id} className="animate-customer-enter min-w-0">
              <div
                ref={(el) => registerSlotRef(customer.id, el)}
                className={`relative h-[88px] rounded-2xl border ${
                  compact ? 'px-1.5 py-1.5' : 'px-2 py-1.5'
                } flex flex-col justify-between transition-[background-color,border-color,transform,box-shadow] duration-150 select-none ${cardClass} ${
                  isShaking ? 'animate-customer-shake' : ''
                }`}
                aria-label={`${customer.name} wants ${tierDef.name} (${STRINGS.common.tierLabel} ${customer.requestedTier}) for ${displayReward} ${STRINGS.common.coinsUnit}`}
              >
                {/* Customer Mechanic Badge (Rush / VIP / Combo) */}
                {rushActive && (
                  <span
                    className="absolute -top-1.5 left-1.5 px-1 h-4 rounded-full bg-[#D9821E] text-white text-[9px] font-bold font-mono-num inline-flex items-center gap-0.5 shadow-sm"
                    title={STRINGS.customers.rushBadge}
                  >
                    <BoltIcon className="w-2.5 h-2.5" />
                    {!compact && <span>{STRINGS.customers.rushBadge}</span>}
                  </span>
                )}
                {kind === 'vip' && (
                  <span
                    className="absolute -top-1.5 left-1.5 px-1 h-4 rounded-full bg-[#B57B14] text-white text-[9px] font-bold font-mono-num inline-flex items-center gap-0.5 shadow-sm"
                    title={STRINGS.customers.vipBadge}
                  >
                    <CrownIcon className="w-2.5 h-2.5" />
                    {!compact && <span>{STRINGS.customers.vipBadge}</span>}
                  </span>
                )}
                {kind === 'combo' && (
                  <span
                    className="absolute -top-1.5 left-1.5 px-1 h-4 rounded-full bg-[#4C6287] text-white text-[9px] font-bold font-mono-num inline-flex items-center gap-0.5 shadow-sm"
                  >
                    <LayersIcon className="w-2.5 h-2.5" />
                    <span>
                      {STRINGS.customers.comboBadge(
                        customer.deliveredCount ?? 0,
                        customer.requiredCount ?? 2
                      )}
                    </span>
                  </span>
                )}

                {/* Top row: Avatar + Requested Treat Bubble */}
                <div
                  className={`flex items-center ${
                    slotCount >= 5 ? 'justify-center gap-0.5' : 'justify-between gap-1'
                  }`}
                >
                  {slotCount < 5 && (
                    <CustomerAvatar
                      avatarId={customer.avatarId}
                      excited={isHoveredMatch}
                      compact={compact}
                    />
                  )}

                  {/* Requested Item Box */}
                  <div
                    className={`relative ${
                      compact ? 'w-[36px] h-[36px]' : 'w-[42px] h-[42px]'
                    } rounded-xl flex items-center justify-center shrink-0 border`}
                    style={{
                      backgroundColor: tierDef.tileBg,
                      borderColor: isHoveredMatch ? '#3D7A5A' : tierDef.tileBorder,
                    }}
                  >
                    <OrderItemCanvas
                      tier={customer.requestedTier}
                      size={compact ? 28 : 34}
                    />
                    <span
                      className="absolute bottom-0.5 right-1 text-[9px] font-bold font-mono-num leading-none"
                      style={{ color: tierDef.badgeText }}
                    >
                      {customer.requestedTier}
                    </span>

                    {hasMatchingItem && !isHoveredWrong && (
                      <span
                        className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#3D7A5A] text-white flex items-center justify-center shadow-sm"
                        aria-label="Item ready on board"
                      >
                        <CheckIcon className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom row: Payout or live Serve/Mismatch cue */}
                <div className="flex items-center justify-between gap-1 pt-0.5">
                  {isHoveredMatch ? (
                    <span className="w-full text-center text-[10.5px] font-bold text-[#255C3E] whitespace-nowrap">
                      {compact ? 'Serve' : 'Release to serve'}
                    </span>
                  ) : isHoveredWrong || isShaking ? (
                    <span className="w-full text-center text-[10.5px] font-semibold text-[#9E2F40] whitespace-nowrap">
                      Needs T{customer.requestedTier}
                    </span>
                  ) : compact ? (
                    <span className="w-full inline-flex items-center justify-center gap-0.5 text-[11px] font-bold font-mono-num text-[#8A560C] whitespace-nowrap">
                      <CoinGlyph className="w-3 h-3 shrink-0" />
                      <span>+{formatCoins(displayReward)}</span>
                    </span>
                  ) : (
                    <>
                      <span className="text-[11px] font-medium text-[#7A6A5C] truncate">
                        {customer.name}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[12px] font-bold font-mono-num text-[#8A560C] whitespace-nowrap shrink-0">
                        <CoinGlyph className="w-3.5 h-3.5 shrink-0" />
                        <span>+{formatCoins(displayReward)}</span>
                      </span>
                    </>
                  )}
                </div>

                {/* Rush order countdown bar */}
                {rushActive && (
                  <div className="absolute inset-x-2 bottom-0.5 h-[2.5px] rounded-full bg-[#EFE5D5] overflow-hidden">
                    <div
                      className="h-full bg-[#D9821E] origin-left transition-transform duration-500 linear"
                      style={{ transform: `scaleX(${rushRatio})` }}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
