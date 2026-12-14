import { useCallback } from "preact/hooks";
import { isTerminalAuthError } from "../../../public-errors/isTerminalAuthError";
import type { MutationMark } from "../reconciliation";
import type { DetailRefs, DetailSession } from "./context";

/** Liveness and write-generation bookkeeping shared by every detail request. */
export function useDetailSession(refs: DetailRefs, onAuthenticationFailure: () => void): DetailSession {
  const { mountedRef, terminalRef, authFailureRef, fetchSequenceRef, stopWritesRef, appliedGenerationRef } = refs;
  authFailureRef.current = onAuthenticationFailure;
  const active = useCallback(() => mountedRef.current && !terminalRef.current, [mountedRef, terminalRef]);

  const failAuthentication = useCallback((caught: unknown): boolean => {
    if (!isTerminalAuthError(caught)) return false;
    if (!terminalRef.current) {
      terminalRef.current = true;
      // Stop every in-flight and pending write: the session is over, and later
      // edits must not be replayed against a rejected credential.
      fetchSequenceRef.current += 1;
      for (const stop of stopWritesRef.current) stop();
      authFailureRef.current();
    }
    return true;
  }, [authFailureRef, fetchSequenceRef, stopWritesRef, terminalRef]);

  const markApplied = useCallback((kind: MutationMark["kind"]): MutationMark => {
    appliedGenerationRef.current += 1;
    return { kind, generation: appliedGenerationRef.current };
  }, [appliedGenerationRef]);

  return { active, failAuthentication, markApplied };
}
