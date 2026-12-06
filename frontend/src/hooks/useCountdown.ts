import { useEffect, useRef, useState } from 'react';
import { computeRemainingSeconds } from '../utils/time';

export interface UseCountdownOptions {
  /** Authoritative ISO-8601 expiry timestamp from the backend/mock service. */
  expiresAt: string | null;
  /** Optional server timestamp used to estimate client-server clock offset. */
  serverTime?: string | null;
  /** Disables ticking and expiry callback (e.g., once already submitted). */
  stopped?: boolean;
  /** Invoked at most once per expiresAt when remaining seconds hits 0. */
  onExpire?: () => void;
}

export interface UseCountdownResult {
  remainingSeconds: number;
  isExpired: boolean;
}

/**
 * Computes remaining time continuously from an authoritative `expiresAt` timestamp.
 * Refreshing or tab-throttling will not reset or drift the countdown.
 */
export function useCountdown({
  expiresAt,
  serverTime,
  stopped = false,
  onExpire,
}: UseCountdownOptions): UseCountdownResult {
  const clockOffsetMsRef = useRef<number>(0);
  const firedExpireForRef = useRef<string | null>(null);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    if (!serverTime) {
      clockOffsetMsRef.current = 0;
      return;
    }
    const serverMs = Date.parse(serverTime);
    if (!Number.isNaN(serverMs)) {
      clockOffsetMsRef.current = serverMs - Date.now();
    }
  }, [serverTime]);

  const readRemaining = (): number => {
    if (!expiresAt) return 0;
    const adjustedNow = Date.now() + clockOffsetMsRef.current;
    return computeRemainingSeconds(expiresAt, adjustedNow);
  };

  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => readRemaining());

  useEffect(() => {
    if (!expiresAt || stopped) {
      setRemainingSeconds(expiresAt && !stopped ? readRemaining() : 0);
      return;
    }

    const tick = () => {
      const next = readRemaining();
      setRemainingSeconds(next);

      if (next <= 0 && firedExpireForRef.current !== expiresAt) {
        firedExpireForRef.current = expiresAt;
        onExpireRef.current?.();
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 500);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', tick);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', tick);
    };
  }, [expiresAt, stopped]);

  return {
    remainingSeconds,
    isExpired: Boolean(expiresAt) && remainingSeconds <= 0,
  };
}
