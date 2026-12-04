import { useEffect, useRef } from 'react';
import { getBaseUrl } from '../services/api';

const CHANNEL_NAME = 'civic-complaint-live-sync';

/**
 * Broadcasts a complaint change to sibling browser tabs in the same origin.
 */
export const broadcastLocalComplaintUpdate = (payload) => {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ ...payload, timestamp: Date.now() });
    channel.close();
  } catch {
    // Ignore environments without BroadcastChannel support
  }
};

/**
 * Merges an incoming live complaint event (created / updated / assigned / deleted)
 * into an existing React state array cleanly without duplicates.
 */
export const mergeComplaintInList = (prevList, payload) => {
  if (!Array.isArray(prevList) || !payload) return prevList;
  const targetId = String(
    payload.complaintId || payload.complaint?._id || payload.complaint?.id || ''
  );
  if (!targetId) return prevList;

  if (payload.type === 'deleted') {
    return prevList.filter((item) => String(item._id || item.id) !== targetId);
  }

  const incoming = payload.complaint;
  if (!incoming) return prevList;

  const exists = prevList.some((item) => String(item._id || item.id) === targetId);
  if (exists) {
    return prevList.map((item) =>
      String(item._id || item.id) === targetId ? { ...item, ...incoming } : item
    );
  }

  return [incoming, ...prevList];
};

/**
 * Subscribes to live complaint updates via Server-Sent Events (SSE) +
 * BroadcastChannel + window focus/visibility refresh.
 */
export const useComplaintLiveSync = ({
  onEvent,
  onFocusRefresh,
  enabled = true,
} = {}) => {
  const onEventRef = useRef(onEvent);
  const onFocusRefreshRef = useRef(onFocusRefresh);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    onFocusRefreshRef.current = onFocusRefresh;
  }, [onFocusRefresh]);

  useEffect(() => {
    if (!enabled) return undefined;

    let eventSource = null;
    try {
      eventSource = new EventSource(`${getBaseUrl()}/events/complaints`);
      eventSource.onmessage = (e) => {
        if (!e?.data) return;
        try {
          const parsed = JSON.parse(e.data);
          onEventRef.current?.(parsed);
        } catch {
          // Ignore non-JSON keepalives
        }
      };
    } catch {
      // Fallback handled by BroadcastChannel & focus refresh
    }

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = (e) => {
          if (e?.data) {
            onEventRef.current?.(e.data);
          }
        };
      } catch {
        channel = null;
      }
    }

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        onFocusRefreshRef.current?.();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      if (eventSource) eventSource.close();
      if (channel) channel.close();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [enabled]);
};
