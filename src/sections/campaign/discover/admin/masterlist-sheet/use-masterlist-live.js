import { useRef, useEffect } from 'react';

import useSocketContext from 'src/socket/hooks/useSocketContext';

// Sent by the backend (modules/masterlist-live) after any change to what the sheet shows, whoever
// made it: { campaignId, parts: ('pitches' | 'sheet')[] }. It carries no data, only what to refetch.
const MASTERLIST_CHANGED = 'masterlist:changed';

/**
 * Keeps an open Master List live: refetches the rows (`onPitches`) or the Angle / Recipe /
 * Submission / Receipt data (`onSheet`) when someone else changes them. After a dropped
 * connection it refetches both, since events sent meanwhile were missed.
 */
export default function useMasterlistLive({ campaignId, enabled, onPitches, onSheet }) {
  const { socket } = useSocketContext();
  // Latest callbacks, so new functions each render don't re-subscribe.
  const handlersRef = useRef({ onPitches, onSheet });
  handlersRef.current = { onPitches, onSheet };

  useEffect(() => {
    if (!socket || !campaignId || !enabled) return undefined;

    const join = () => socket.emit('join-campaign', campaignId);

    const handleChanged = (data) => {
      if (data?.campaignId !== campaignId) return;
      const parts = data.parts || [];
      if (parts.includes('pitches')) handlersRef.current.onPitches?.();
      if (parts.includes('sheet')) handlersRef.current.onSheet?.();
    };

    // The first connect just joins; a reconnect also catches up on what was missed.
    let connectedBefore = socket.connected;
    const handleConnect = () => {
      join();
      if (connectedBefore) {
        handlersRef.current.onPitches?.();
        handlersRef.current.onSheet?.();
      }
      connectedBefore = true;
    };

    join();
    socket.on('connect', handleConnect);
    socket.on(MASTERLIST_CHANGED, handleChanged);

    // No 'leave-campaign' on unmount: other parts of the campaign page share the campaign room,
    // and rooms aren't counted per listener, so leaving would cut them off too.
    return () => {
      socket.off('connect', handleConnect);
      socket.off(MASTERLIST_CHANGED, handleChanged);
    };
  }, [socket, campaignId, enabled]);
}
