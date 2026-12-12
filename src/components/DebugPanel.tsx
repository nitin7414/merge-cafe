import { useState } from 'react';
import { formatCoins } from '../game/customers';
import { STRINGS } from '../game/strings';
import { getTierDef, ITEM_TIERS } from '../game/tiers';
import { CloseIcon } from './Icons';

interface DebugPanelProps {
  open: boolean;
  coins: number;
  highestTier: number;
  gridFull: boolean;
  onAddCoins: (amount: number) => void;
  onJumpToTier: (tier: number) => void;
  onSpawnTier: (tier: number) => void;
  onFillBoard: () => void;
  onClearBoard: () => void;
  onSimulateOffline: (seconds: number) => void;
  onClose: () => void;
}

const COIN_AMOUNTS = [100, 1_000, 25_000, 500_000] as const;

export function DebugPanel({
  open,
  coins,
  highestTier,
  gridFull,
  onAddCoins,
  onJumpToTier,
  onSpawnTier,
  onFillBoard,
  onClearBoard,
  onSimulateOffline,
  onClose,
}: DebugPanelProps) {
  const [selectedTier, setSelectedTier] = useState<number>(() =>
    Math.min(10, Math.max(4, highestTier))
  );

  if (!open) return null;

  const selectedDef = getTierDef(selectedTier);

  return (
    <div
      className="absolute inset-x-3 bottom-3 z-50 rounded-[20px] bg-[#231F1D]/96 text-[#F5EFE6] border border-[#4A3F38] shadow-[0_18px_48px_rgba(0,0,0,0.55)] p-3.5 animate-sheet-up"
      role="dialog"
      aria-label={STRINGS.debug.title}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#3C332D]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-bold tracking-wide uppercase text-[#F5BE3B]">
            {STRINGS.debug.title}
          </span>
          <span className="text-[11px] font-mono-num text-[#B6A79A] whitespace-nowrap">
            {STRINGS.debug.shortcutHint}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={STRINGS.debug.closeLabel}
          className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-[#C9BBB0] hover:bg-[#38302B] hover:text-white transition-colors"
        >
          <CloseIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Add Coins */}
      <div className="mb-3">
        <div className="flex items-center justify-between text-[11.5px] text-[#BFB2A5] mb-1.5">
          <span className="font-semibold text-[#EAE0D5]">Add Coins</span>
          <span className="font-mono-num">Balance: {formatCoins(coins)}</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {COIN_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => onAddCoins(amt)}
              className="h-8 rounded-lg bg-[#352E29] hover:bg-[#463C35] active:scale-[0.97] border border-[#52463E] text-[12px] font-mono-num font-semibold text-[#F6C85F] transition-[background-color,transform] duration-100"
            >
              +{formatCoins(amt)}
            </button>
          ))}
        </div>
      </div>

      {/* Jump / Spawn Tiers */}
      <div className="mb-3">
        <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#BFB2A5] mb-1.5">
          <span className="font-semibold text-[#EAE0D5]">
            Tier {selectedDef.tier}: {selectedDef.name}
          </span>
          <span className="font-mono-num whitespace-nowrap">
            Best: T{highestTier}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1 mb-2">
          {ITEM_TIERS.map((def) => {
            const isSelected = def.tier === selectedTier;
            const isUnlocked = def.tier <= highestTier;
            return (
              <button
                key={def.tier}
                type="button"
                onClick={() => setSelectedTier(def.tier)}
                title={`Tier ${def.tier}: ${def.name}`}
                className={`h-7 rounded-lg font-mono-num text-[11.5px] font-semibold border transition-colors ${
                  isSelected
                    ? 'bg-[#C87A2B] border-[#E69A4B] text-white'
                    : isUnlocked
                      ? 'bg-[#2E3831] border-[#445C4B] text-[#BCE0C9] hover:bg-[#37453B]'
                      : 'bg-[#302A26] border-[#463C35] text-[#B8AAA0] hover:bg-[#3C342F]'
                }`}
              >
                T{def.tier}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onJumpToTier(selectedTier)}
            className="h-8 rounded-lg bg-[#C87A2B] hover:bg-[#BA6F23] active:scale-[0.98] text-white text-[12px] font-semibold transition-[background-color,transform] duration-100 whitespace-nowrap"
          >
            Jump to T{selectedTier}
          </button>
          <button
            type="button"
            disabled={gridFull}
            onClick={() => onSpawnTier(selectedTier)}
            className={`h-8 rounded-lg border text-[12px] font-semibold transition-colors whitespace-nowrap ${
              gridFull
                ? 'bg-[#2B2623] border-[#3C3530] text-[#786D65] cursor-not-allowed'
                : 'bg-[#352E29] hover:bg-[#463C35] border-[#52463E] text-[#F5EFE6]'
            }`}
          >
            Spawn T{selectedTier}
          </button>
        </div>
      </div>

      {/* Board & Idle Helpers */}
      <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#3C332D]">
        <button
          type="button"
          onClick={onFillBoard}
          className="h-7 rounded-lg bg-[#302A26] hover:bg-[#3F3631] border border-[#493F38] text-[11px] font-medium text-[#DED4CA] transition-colors whitespace-nowrap"
        >
          Fill Board
        </button>
        <button
          type="button"
          onClick={onClearBoard}
          className="h-7 rounded-lg bg-[#3D2529] hover:bg-[#4E2E34] border border-[#683A43] text-[11px] font-medium text-[#F5B8C1] transition-colors whitespace-nowrap"
        >
          Clear Board
        </button>
        <button
          type="button"
          onClick={() => onSimulateOffline(1800)}
          className="h-7 rounded-lg bg-[#28362E] hover:bg-[#33463B] border border-[#3F5C4C] text-[11px] font-medium text-[#BFE5CD] transition-colors whitespace-nowrap"
        >
          +30m Idle
        </button>
      </div>
    </div>
  );
}
