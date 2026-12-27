import { useEffect, useState } from 'react';

interface ServerTimeState {
  offsetMs: number;
  nowMs: number;
}

/**
 * Synchronizes local clock with backend `serverTimeUtc` so Flash Sale and
 * order expiration countdowns stay accurate regardless of client clock skew.
 */
export function useServerTimeOffset(serverTimeUtc?: string): ServerTimeState {
  const [offsetMs, setOffsetMs] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!serverTimeUtc) {
      return;
    }
    const serverMs = Date.parse(serverTimeUtc);
    if (!Number.isNaN(serverMs)) {
      const nextOffset = serverMs - Date.now();
      setOffsetMs(nextOffset);
      setNowMs(Date.now() + nextOffset);
    }
  }, [serverTimeUtc]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now() + offsetMs);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [offsetMs]);

  return { offsetMs, nowMs };
}
