import { useCallback, useEffect, useRef } from "preact/hooks";
import type { MutableRef } from "preact/hooks";
import { isTerminalAuthError } from "../../../public-errors/isTerminalAuthError";

export interface BacklogSession {
  readonly mountedRef: MutableRef<boolean>;
  readonly terminalRef: MutableRef<boolean>;
  readonly generationRef: MutableRef<number>;
  /** Cleanups run once, when authentication fails for good. */
  readonly resets: MutableRef<Set<() => void>>;
  readonly isActive: () => boolean;
  readonly terminalAuthentication: (caught: unknown) => boolean;
}

/**
 * Liveness shared by every backlog request: mounted, not signed out, and not
 * superseded by a newer read. Each feature hook registers its own reset so a
 * terminal authentication error can drop optimistic state without this module
 * knowing about it.
 */
export function useBacklogSession(onAuthenticationFailure: () => void): BacklogSession {
  const mountedRef = useRef(true);
  const terminalRef = useRef(false);
  const generationRef = useRef(0);
  const authFailureRef = useRef(onAuthenticationFailure);
  const resets = useRef<Set<() => void>>(new Set());
  authFailureRef.current = onAuthenticationFailure;

  const isActive = useCallback((): boolean => mountedRef.current && !terminalRef.current, []);

  const terminalAuthentication = useCallback((caught: unknown): boolean => {
    if (!isTerminalAuthError(caught)) return false;
    if (!terminalRef.current) {
      terminalRef.current = true;
      // Bumping the generation retires every request already in flight, and
      // the resets drop the optimistic position, so no further fetch is
      // started from this view.
      generationRef.current += 1;
      for (const reset of resets.current) reset();
      authFailureRef.current();
    }
    return true;
  }, []);

  useEffect(() => () => {
    mountedRef.current = false;
    generationRef.current += 1;
  }, []);

  return { mountedRef, terminalRef, generationRef, resets, isActive, terminalAuthentication };
}
