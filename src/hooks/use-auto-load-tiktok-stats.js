import { useRef, useState, useEffect, useCallback } from 'react';

import axiosInstance, { endpoints } from 'src/utils/axios';

// Basic tier allows 20 calls/minute, so space profile calls ~3s apart.
const CALL_GAP_MS = 3100;

/**
 * Loads TikTok card stats (median views, ER, price) one profile call at a
 * time, for cards that have scrolled into view. The backend pauses the queue
 * when only its reserve of daily profile calls is left, or when TikTok refuses.
 */
const useAutoLoadTikTokStats = ({ enabled, onLoaded, onCallDone }) => {
  const [queue, setQueue] = useState([]);
  const [loadingHandle, setLoadingHandle] = useState(null);
  const [pausedMessage, setPausedMessage] = useState(null);
  const attempted = useRef(new Set());
  const lastCallAt = useRef(0);
  const callbacks = useRef({ onLoaded, onCallDone });
  callbacks.current = { onLoaded, onCallDone };

  const request = useCallback((creator) => {
    const handle = creator?.id;
    if (!handle || creator.insightsFetchedAt || attempted.current.has(handle)) return;
    setQueue((prev) => (prev.includes(handle) ? prev : [...prev, handle]));
  }, []);

  useEffect(() => {
    if (!enabled || loadingHandle || pausedMessage) return undefined;
    const next = queue.find((handle) => !attempted.current.has(handle));
    if (!next) return undefined;

    const wait = Math.max(0, lastCallAt.current + CALL_GAP_MS - Date.now());
    const timer = setTimeout(() => {
      attempted.current.add(next);
      lastCallAt.current = Date.now();
      setLoadingHandle(next);
      axiosInstance
        .post(endpoints.sourcing.tiktokCreatorStats(next))
        .then(({ data }) => {
          if (data?.creator) callbacks.current.onLoaded?.(data.creator);
          if (data?.stop) {
            // Retry this creator after a resume.
            if (!data.creator) attempted.current.delete(next);
            setPausedMessage(data.message || 'Auto-load paused.');
          }
        })
        .catch((error) => {
          attempted.current.delete(next);
          setPausedMessage(error?.message || 'Auto-load paused: TikTok did not respond.');
        })
        .finally(() => {
          setLoadingHandle(null);
          callbacks.current.onCallDone?.();
        });
    }, wait);
    return () => clearTimeout(timer);
  }, [enabled, queue, loadingHandle, pausedMessage]);

  const resume = useCallback(() => setPausedMessage(null), []);

  return { request, loadingHandle, pausedMessage, resume };
};

export default useAutoLoadTikTokStats;
