import { useCallback, useEffect, useRef, useState } from 'react';
import { GameUI } from './components/GameUI';
import { soundEngine } from './game/audio';
import {
  calculateOfflineEarnings,
  clearSavedGame,
  loadGameStateWithOffline,
  saveGameState,
  type OfflineEarningsReport,
} from './game/save';
import { createInitialState, type GameState } from './game/state';

const AUTOSAVE_INTERVAL_MS = 10_000;

export default function App() {
  const initialLoadRef = useRef<{
    state: GameState;
    offlineEarnings: OfflineEarningsReport | null;
  } | null>(null);

  if (!initialLoadRef.current) {
    initialLoadRef.current = loadGameStateWithOffline();
  }

  const gameStateRef = useRef<GameState>(initialLoadRef.current.state);
  const [offlineReport, setOfflineReport] = useState<OfflineEarningsReport | null>(
    () => initialLoadRef.current?.offlineEarnings ?? null
  );
  const offlineReportRef = useRef<OfflineEarningsReport | null>(offlineReport);
  offlineReportRef.current = offlineReport;

  const [muted, setMuted] = useState<boolean>(() => gameStateRef.current.muted);
  const [paused, setPaused] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const pausedAtRef = useRef<number | null>(
    typeof document !== 'undefined' && document.hidden ? Date.now() : null
  );

  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  const handleSaveNow = useCallback((force = false) => {
    // Preserve prior lastSavedAt if an uncollected Welcome back reward is still open
    if (!force && offlineReportRef.current) {
      return;
    }
    saveGameState(gameStateRef.current);
  }, []);

  const handleClearOfflineReport = useCallback(() => {
    setOfflineReport(null);
    offlineReportRef.current = null;
  }, []);

  const resumeGame = useCallback(() => {
    if (document.hidden) return;
    const awaySince = pausedAtRef.current;
    pausedAtRef.current = null;

    if (awaySince !== null && !offlineReportRef.current) {
      const earned = calculateOfflineEarnings(
        gameStateRef.current,
        Date.now(),
        awaySince
      );
      if (earned) {
        setOfflineReport(earned);
        offlineReportRef.current = earned;
      }
    }

    setPaused(false);
    soundEngine.resume();
  }, []);

  // Pause handler: stop timers and audio when the tab loses focus; autosave every 10s & on close
  useEffect(() => {
    if (document.hidden) {
      if (pausedAtRef.current === null) {
        pausedAtRef.current = Date.now();
      }
      soundEngine.suspend();
    }

    const pauseGame = () => {
      if (pausedAtRef.current === null) {
        pausedAtRef.current = Date.now();
      }
      setPaused(true);
      soundEngine.suspend();
      handleSaveNow();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        pauseGame();
      } else {
        resumeGame();
      }
    };

    const handlePageHide = () => {
      handleSaveNow();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', pauseGame);
    window.addEventListener('focus', resumeGame);
    window.addEventListener('beforeunload', handlePageHide);
    window.addEventListener('pagehide', handlePageHide);

    const autosaveTimer = window.setInterval(() => {
      if (!document.hidden && !offlineReportRef.current) {
        handleSaveNow();
      }
    }, AUTOSAVE_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', pauseGame);
      window.removeEventListener('focus', resumeGame);
      window.removeEventListener('beforeunload', handlePageHide);
      window.removeEventListener('pagehide', handlePageHide);
      window.clearInterval(autosaveTimer);
      handleSaveNow();
    };
  }, [handleSaveNow, resumeGame]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      gameStateRef.current.muted = next;
      handleSaveNow();
      soundEngine.setMuted(next);
      return next;
    });
  }, [handleSaveNow]);

  const handleResetGame = useCallback((): GameState => {
    clearSavedGame();
    const fresh = createInitialState();
    fresh.muted = muted;
    gameStateRef.current = fresh;
    pausedAtRef.current = null;
    setOfflineReport(null);
    offlineReportRef.current = null;
    saveGameState(fresh);
    return fresh;
  }, [muted]);

  const handleSimulateOffline = useCallback((seconds: number) => {
    const state = gameStateRef.current;
    // Ensure fresh games still produce a preview report when testing via debug panel
    if (
      state.totalMerges === 0 &&
      state.customersServed === 0 &&
      state.coins === 0 &&
      state.highestTier === 1
    ) {
      state.coins = 10;
    }
    const now = Date.now();
    const report = calculateOfflineEarnings(state, now, now - seconds * 1000);
    if (report) {
      setOfflineReport(report);
      offlineReportRef.current = report;
    }
  }, []);

  return (
    <GameUI
      gameStateRef={gameStateRef}
      paused={paused}
      muted={muted}
      offlineReport={offlineReport}
      onClearOfflineReport={handleClearOfflineReport}
      onToggleMute={handleToggleMute}
      onResetGame={handleResetGame}
      onSaveNow={handleSaveNow}
      onEnsureResumed={resumeGame}
      onSimulateOffline={handleSimulateOffline}
    />
  );
}
