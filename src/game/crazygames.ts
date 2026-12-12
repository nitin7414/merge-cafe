export type CrazyGamesAdType = 'midgame' | 'rewarded';

export interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

interface CrazyGamesSDKv3 {
  environment?: 'crazygames' | 'local' | 'disabled' | string;
  init: () => Promise<void>;
  ad?: {
    requestAd?: (type: CrazyGamesAdType, callbacks?: CrazyGamesAdCallbacks) => void;
  };
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKv3;
    };
  }
}

const INIT_TIMEOUT_MS = 2500;

let sdkInitialized = false;
let initPromise: Promise<boolean> | null = null;
let gameplayActive = false;

/**
 * Initializes the CrazyGames HTML5 SDK v3 if present and active.
 * Never throws and times out safely if running locally or blocked.
 */
export function initCrazyGamesSDK(): Promise<boolean> {
  if (sdkInitialized) {
    return Promise.resolve(true);
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    if (typeof window === 'undefined') {
      return false;
    }
    const sdk = window.CrazyGames?.SDK;
    if (!sdk || typeof sdk.init !== 'function') {
      return false;
    }
    if (sdk.environment === 'disabled') {
      return false;
    }

    try {
      const initialized = await Promise.race<boolean>([
        sdk.init().then(() => true),
        new Promise<boolean>((resolve) => {
          window.setTimeout(() => resolve(false), INIT_TIMEOUT_MS);
        }),
      ]);

      if (!initialized || sdk.environment === 'disabled') {
        return false;
      }

      sdkInitialized = true;
      if (gameplayActive) {
        try {
          sdk.game?.gameplayStart?.();
        } catch {
          // Ignore SDK lifecycle errors
        }
      }
      return true;
    } catch {
      return false;
    }
  })();

  return initPromise;
}

export function isCrazyGamesSDKReady(): boolean {
  return sdkInitialized;
}

export function notifyGameplayStart(): void {
  if (gameplayActive) return;
  gameplayActive = true;
  if (!sdkInitialized) return;
  try {
    window.CrazyGames?.SDK?.game?.gameplayStart?.();
  } catch {
    // Ignore SDK lifecycle errors
  }
}

export function notifyGameplayStop(): void {
  if (!gameplayActive) return;
  gameplayActive = false;
  if (!sdkInitialized) return;
  try {
    window.CrazyGames?.SDK?.game?.gameplayStop?.();
  } catch {
    // Ignore SDK lifecycle errors
  }
}

export function notifyHappyTime(): void {
  if (!sdkInitialized) return;
  try {
    window.CrazyGames?.SDK?.game?.happytime?.();
  } catch {
    // Ignore SDK lifecycle errors
  }
}
