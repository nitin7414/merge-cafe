import { useState } from 'react';
import { formatCoins } from '../game/customers';
import { STRINGS } from '../game/strings';
import {
  formatUpgradeEffect,
  getUpgradeCost,
  UPGRADE_DEFS,
  type UpgradeId,
  type UpgradeLevels,
} from '../game/upgrades';
import { CoinGlyph } from './CustomerCounter';
import {
  ArrowUpCircleIcon,
  CloseIcon,
  CoinsIcon,
  SparklesIcon,
  TimerIcon,
  UsersIcon,
} from './Icons';

interface UpgradeShopProps {
  open: boolean;
  coins: number;
  levels: UpgradeLevels;
  onBuy: (id: UpgradeId) => void;
  onClose: () => void;
}

function UpgradeIcon({ id }: { id: UpgradeId }) {
  switch (id) {
    case 'fasterSpawn':
      return <TimerIcon className="w-[18px] h-[18px] text-[#B5651D]" />;
    case 'autoMerge':
      return <SparklesIcon className="w-[18px] h-[18px] text-[#357353]" />;
    case 'spawnTier':
      return <ArrowUpCircleIcon className="w-[18px] h-[18px] text-[#9A4E68]" />;
    case 'customerSlots':
      return <UsersIcon className="w-[18px] h-[18px] text-[#4C6287]" />;
    case 'coinMultiplier':
      return <CoinsIcon className="w-[18px] h-[18px] text-[#9E6A12]" />;
  }
}

export function UpgradeShop({
  open,
  coins,
  levels,
  onBuy,
  onClose,
}: UpgradeShopProps) {
  const [recentBuy, setRecentBuy] = useState<{ id: UpgradeId; seq: number } | null>(
    null
  );

  if (!open) return null;

  const handleBuyClick = (id: UpgradeId) => {
    onBuy(id);
    setRecentBuy((prev) => ({ id, seq: (prev?.seq ?? 0) + 1 }));
  };

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={STRINGS.shop.dialogLabel}
    >
      {/* Dimmed backdrop scrim */}
      <button
        type="button"
        aria-label={STRINGS.aria.closeShop}
        onClick={onClose}
        className="absolute inset-0 bg-[#231F1D]/45 cursor-default animate-scrim-in"
      />

      {/* Bottom sheet drawer */}
      <div className="relative z-10 bg-[#FAF8F4] rounded-t-[24px] border-t border-[#D9CFC0] shadow-[0_-16px_40px_rgba(35,26,20,0.22)] flex flex-col max-h-[82%] animate-customer-enter">
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#E5DDD0] shrink-0">
          <h2 className="font-display text-[19px] font-bold text-[#2B211B] leading-none whitespace-nowrap">
            {STRINGS.shop.title}
          </h2>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 font-mono-num text-[14px] font-bold text-[#7A4B08]">
              <CoinGlyph className="w-4 h-4 shrink-0" />
              <span>{formatCoins(coins)}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={STRINGS.aria.closeShop}
              className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-[#5A493D] hover:bg-[#EAE3D6] active:scale-95 transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C87A2B]"
            >
              <CloseIcon className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Upgrade Rows */}
        <ul className="overflow-y-auto touch-pan-y overscroll-contain divide-y divide-[#EAE2D6] px-4 pb-4">
          {UPGRADE_DEFS.map((def) => {
            const level = levels[def.id];
            const cost = getUpgradeCost(def.id, level);
            const isMaxed = cost === null;
            const canAfford = !isMaxed && coins >= cost;
            const effectText = formatUpgradeEffect(def.id, level);
            const justBought = recentBuy?.id === def.id;

            return (
              <li
                key={justBought ? `${def.id}-${recentBuy.seq}` : def.id}
                className={`py-3 flex items-center justify-between gap-3 ${
                  justBought ? 'animate-upgrade-pop' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#EFE9DE] border border-[#DFD6C7] flex items-center justify-center shrink-0">
                    <UpgradeIcon id={def.id} />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[14px] font-semibold text-[#2B211B] truncate">
                        {def.title}
                      </span>
                      <span className="text-[11.5px] font-mono-num text-[#877667] whitespace-nowrap shrink-0">
                        {STRINGS.shop.levelPrefix} {level}/{def.maxLevel}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#665649] truncate">
                      {effectText}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => handleBuyClick(def.id)}
                  aria-label={
                    isMaxed
                      ? `${def.title} maxed out`
                      : `Buy ${def.title} for ${cost} coins`
                  }
                  className={`h-10 min-w-[82px] px-3 rounded-xl font-mono-num text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-[background-color,transform,color] duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C87A2B] ${
                    isMaxed
                      ? 'bg-[#EAE3D6] text-[#7A6B5E] cursor-default'
                      : canAfford
                        ? 'bg-[#C87A2B] text-[#FFFDF9] hover:bg-[#B86E22] active:scale-95 shadow-[0_2px_0_#985818]'
                        : 'bg-[#ECE6DC] text-[#9A8B7D] cursor-not-allowed'
                  }`}
                >
                  {isMaxed ? (
                    <span>{STRINGS.common.max}</span>
                  ) : (
                    <>
                      <CoinGlyph className="w-3.5 h-3.5 shrink-0" />
                      <span>{formatCoins(cost)}</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
