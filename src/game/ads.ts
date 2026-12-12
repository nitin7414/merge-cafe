import { initCrazyGamesSDK, isCrazyGamesSDKReady } from './crazygames';

const PRE_AD_TIMEOUT_MS = 2000;

function runCrazyGamesAd(
  type: 'midgame' | 'rewarded',
  onSuccess: () => void,
  onFallback: () => void
): void {
  let completed = false;
  let preAdTimer: number | null = null;

  const clearPreAdTimer = () => {
    if (preAdTimer !== null) {
      window.clearTimeout(preAdTimer);
      preAdTimer = null;
    }
  };

  const finishSuccess = () => {
    if (completed) return;
    completed = true;
    clearPreAdTimer();
    onSuccess();
  };

  const finishFallback = () => {
    if (completed) return;
    completed = true;
    clearPreAdTimer();
    onFallback();
  };

  const request = () => {
    const sdk = window.CrazyGames?.SDK;
    const requestAd = sdk?.ad?.requestAd;
    if (
      !isCrazyGamesSDKReady() ||
      sdk?.environment === 'disabled' ||
      typeof requestAd !== 'function'
    ) {
      finishFallback();
      return;
    }

    preAdTimer = window.setTimeout(finishFallback, PRE_AD_TIMEOUT_MS);

    try {
      requestAd(type, {
        adStarted: () => {
          clearPreAdTimer();
        },
        adFinished: finishSuccess,
        adError: finishFallback,
      });
    } catch {
      finishFallback();
    }
  };

  if (isCrazyGamesSDKReady()) {
    request();
    return;
  }

  void initCrazyGamesSDK().then((ready) => {
    if (ready) {
      request();
    } else {
      finishFallback();
    }
  });
}

/**
 * Midgame ad break wrapper for CrazyGames SDK v3.
 * Guarantees `onDone` is invoked exactly once even if the SDK is absent or blocked.
 */
export function showAdBreak(onDone: () => void): void {
  runCrazyGamesAd('midgame', onDone, onDone);
}

/**
 * Rewarded ad wrapper for optional 2x bonuses (e.g. Welcome Back Double).
 * Calls `onReward` when the ad finishes, or `onFallback` if unavailable/errored.
 */
export function showRewardedAd(onReward: () => void, onFallback: () => void): void {
  runCrazyGamesAd('rewarded', onReward, onFallback);
}
