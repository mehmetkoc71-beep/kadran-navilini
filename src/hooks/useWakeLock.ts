import { useCallback, useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: string, listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

export function useWakeLock(shouldKeepAwake: boolean) {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [isSupported] = useState(() =>
    typeof navigator !== 'undefined' && 'wakeLock' in navigator,
  );

  const requestLock = useCallback(async () => {
    const nav = navigator as unknown as NavigatorWithWakeLock;
    if (!nav.wakeLock || !shouldKeepAwake) return;
    try {
      const sentinel = await nav.wakeLock.request('screen');
      sentinelRef.current = sentinel;
      setIsActive(true);
      sentinel.addEventListener('release', () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
          setIsActive(false);
        }
      });
    } catch {
      setIsActive(false);
    }
  }, [shouldKeepAwake]);

  const releaseLock = useCallback(async () => {
    if (sentinelRef.current && !sentinelRef.current.released) {
      try {
        await sentinelRef.current.release();
      } catch {
        // ignore
      }
    }
    sentinelRef.current = null;
    setIsActive(false);
  }, []);

  useEffect(() => {
    if (shouldKeepAwake && isSupported) {
      void requestLock();
    } else {
      void releaseLock();
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && shouldKeepAwake && isSupported) {
        void requestLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      void releaseLock();
    };
  }, [shouldKeepAwake, isSupported, requestLock, releaseLock]);

  return { isActive, isSupported };
}
