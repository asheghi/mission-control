import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { ApiError } from "../../api/ApiError";
import { getToken } from "../../api/getToken";
import { setToken } from "../../api/setToken";
import { subscribeEvents } from "../../api/subscribeEvents";
import { refreshDirectory } from "../../lib/directory/refreshDirectory";
import { resetDirectory } from "../../lib/directory/resetDirectory";
import { createLiveRefreshController } from "../../ui-state/createLiveRefreshController";
import type { EventStreamHandle, LiveController } from "../types";

interface LiveFeed {
  liveRefresh: LiveController;
  connected: boolean;
  refreshGeneration: number;
  refreshView: () => void;
  authenticationFailed: () => void;
}

/**
 * Owns the one SSE subscription: starts it while signed in, turns events into
 * view refreshes and directory reloads, and signs out when the server refuses
 * the credential.
 */
export function useLiveFeed(signedIn: boolean, setSignedIn: (value: boolean) => void): LiveFeed {
  const [refreshGeneration, setRefreshGeneration] = useState(0);
  const [connected, setConnected] = useState(false);
  const feedRef = useRef<EventStreamHandle | null>(null);
  const startFeedRef = useRef<() => void>(() => undefined);
  const refreshViewRef = useRef<() => void>(() => undefined);
  refreshViewRef.current = () => { setRefreshGeneration((value) => value + 1); };

  const controllerRef = useRef<LiveController | null>(null);
  if (controllerRef.current === null) {
    controllerRef.current = createLiveRefreshController({
      refresh: () => { refreshViewRef.current(); },
      connect: () => { startFeedRef.current(); },
      onStateChange: () => { setConnected(Boolean(controllerRef.current?.isConnected())); },
    }) as LiveController;
  }
  const liveRefresh = controllerRef.current;

  const stopLiveFeed = useCallback(() => {
    const stream = feedRef.current;
    feedRef.current = null;
    liveRefresh.stop();
    stream?.close();
    setConnected(false);
  }, [liveRefresh]);

  const authenticationFailed = useCallback(() => {
    setToken(null);
    resetDirectory();
    stopLiveFeed();
    setSignedIn(false);
  }, [stopLiveFeed, setSignedIn]);

  startFeedRef.current = () => {
    if (feedRef.current !== null || !getToken()) return;
    const token = liveRefresh.sessionId();
    let handle: EventStreamHandle | null = null;
    handle = subscribeEvents(
      liveRefresh.guard(token, {
        onEvent: (event: { event: string }) => {
          // Attachment changes alter what the detail view shows, so they belong
          // in the same refresh set as item and comment changes.
          if (
            event.event.startsWith("item.") ||
            event.event.startsWith("comment.") ||
            event.event.startsWith("attachment.")
          ) {
            liveRefresh.viewEvent();
          }
          if (event.event.startsWith("label.") || event.event.startsWith("participant.")) {
            void refreshDirectory();
            liveRefresh.viewEvent();
          }
        },
        onComment: () => liveRefresh.connected(),
        onClose: () => {
          if (feedRef.current === handle) feedRef.current = null;
          liveRefresh.disconnected();
        },
        onError: (error: unknown) => {
          if (feedRef.current === handle) feedRef.current = null;
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
            authenticationFailed();
            return;
          }
          liveRefresh.disconnected();
        },
      }),
    );
    feedRef.current = handle;
  };

  useEffect(() => {
    if (!signedIn) {
      stopLiveFeed();
      return;
    }
    liveRefresh.start();
    startFeedRef.current();
    return () => { stopLiveFeed(); };
  }, [signedIn, liveRefresh, stopLiveFeed]);

  return { liveRefresh, connected, refreshGeneration, refreshView: () => { refreshViewRef.current(); }, authenticationFailed };
}
