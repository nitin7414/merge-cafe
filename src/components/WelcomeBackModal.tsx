import { formatCoins } from '../game/customers';
import {
  formatAwayDuration,
  type OfflineEarningsReport,
} from '../game/save';
import { STRINGS } from '../game/strings';
import { CoinGlyph } from './CustomerCounter';
import { CoffeeIcon, PlayVideoIcon } from './Icons';

interface WelcomeBackModalProps {
  report: OfflineEarningsReport | null;
  doubling?: boolean;
  onCollect: (buttonEl: HTMLButtonElement | null) => void;
  onDouble: (buttonEl: HTMLButtonElement | null) => void;
}

export function WelcomeBackModal({
  report,
  doubling = false,
  onCollect,
  onDouble,
}: WelcomeBackModalProps) {
  if (!report) return null;

  const awayLabel = formatAwayDuration(report.cappedSeconds, report.wasCapped);

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center p-5 bg-[#231F1D]/55 animate-scrim-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-back-title"
    >
      <div className="w-full max-w-[332px] bg-[#FAF8F4] rounded-[24px] border border-[#D9CFC0] shadow-[0_20px_50px_rgba(25,18,13,0.38)] px-6 pt-6 pb-5 text-center animate-customer-enter">
        {/* Cozy Café Emblem */}
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EFE8DC] border border-[#DDD2C1] flex items-center justify-center text-[#9A5B1A] mb-3.5">
          <CoffeeIcon className="w-6 h-6" />
        </div>

        <h2
          id="welcome-back-title"
          className="font-display text-[24px] font-bold text-[#2B211B] leading-tight"
        >
          {STRINGS.welcomeBack.title}
        </h2>

        <p className="mt-1.5 text-[13px] text-[#6B5A4D]">
          {STRINGS.welcomeBack.awayPrefix}{' '}
          <span className="font-mono-num font-semibold text-[#4A3B30]">
            {awayLabel}
          </span>
        </p>

        {/* Earned Coins Display */}
        <div className="mt-5 mb-5 py-4 px-4 rounded-2xl bg-[#F2ECE1] border border-[#E2D8C8]">
          <div className="inline-flex items-center justify-center gap-2">
            <CoinGlyph className="w-7 h-7 shrink-0" />
            <span className="font-mono-num text-[30px] font-bold text-[#7A4B08] leading-none">
              +{formatCoins(report.coinsEarned)}
            </span>
          </div>
          <p className="mt-2 text-[12px] text-[#7D6C5E] font-mono-num">
            {formatCoins(report.coinsPerMinute)} {STRINGS.welcomeBack.idleRateSuffix}
          </p>
        </div>

        {/* Primary Collect button */}
        <button
          type="button"
          disabled={doubling}
          onClick={(e) => onCollect(e.currentTarget)}
          className={`w-full h-[50px] rounded-2xl font-semibold text-[15px] transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C87A2B] whitespace-nowrap ${
            doubling
              ? 'bg-[#D8C9B6] text-[#7D6C5E] cursor-wait'
              : 'bg-[#C87A2B] hover:bg-[#BA6F23] active:scale-[0.98] text-[#FFFDF9] shadow-[0_3px_0_#9B5B1A]'
          }`}
        >
          {STRINGS.welcomeBack.collect}
        </button>

        {/* Smaller secondary Double (2x) rewarded ad option */}
        <button
          type="button"
          disabled={doubling}
          onClick={(e) => onDouble(e.currentTarget)}
          className={`mt-2.5 w-full h-9 rounded-xl border font-semibold text-[12.5px] inline-flex items-center justify-center gap-1.5 transition-[background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C87A2B] whitespace-nowrap ${
            doubling
              ? 'bg-[#EFE8DC] border-[#DDD2C1] text-[#8E7D6E] cursor-wait'
              : 'bg-[#F3EDE2] border-[#D9CBB6] text-[#6B4A23] hover:bg-[#EAE1D2] active:scale-[0.98]'
          }`}
        >
          <PlayVideoIcon className="w-3.5 h-3.5 shrink-0" />
          <span>
            {doubling ? STRINGS.welcomeBack.doubling : STRINGS.welcomeBack.double}
          </span>
        </button>
      </div>
    </div>
  );
}
