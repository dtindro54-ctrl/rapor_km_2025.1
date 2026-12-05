import { useCallback, useEffect, useState } from 'react';

const SIM_OFFLINE_KEY = 'erapor_km_2025_1_sim_offline_v1';

export function useOnlineStatus() {
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOfflineState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIM_OFFLINE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const handleOnline = () => setIsBrowserOnline(true);
    const handleOffline = () => setIsBrowserOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const setSimulateOffline = useCallback((next: boolean) => {
    setSimulateOfflineState(next);
    try {
      if (next) {
        localStorage.setItem(SIM_OFFLINE_KEY, 'true');
      } else {
        localStorage.removeItem(SIM_OFFLINE_KEY);
      }
    } catch {
      // ignore storage error
    }
  }, []);

  const toggleSimulateOffline = useCallback(() => {
    setSimulateOffline(!simulateOffline);
  }, [simulateOffline, setSimulateOffline]);

  return {
    isOnline: isBrowserOnline && !simulateOffline,
    isBrowserOnline,
    simulateOffline,
    setSimulateOffline,
    toggleSimulateOffline,
  };
}
