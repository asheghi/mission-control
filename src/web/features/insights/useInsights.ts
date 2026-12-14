// Data loading for the Insights dashboard: one GET /api/insights per mount,
// per live refresh, and per manual refresh. Stale responses are dropped; a
// refresh keeps the last good snapshot on screen instead of flashing skeletons.
import { getInsights } from "../../api/getInsights";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { localToday } from "../../lib/dates/localToday";
import { isTerminalAuthError } from "../../public-errors/isTerminalAuthError";
import { safeErrorMessage } from "../../shell/safe-error";
import { insightsFromResponse } from "./data/insightsFromResponse";
import type { Insights } from "./data/types";

export interface InsightsState {
  readonly data: Insights | null;
  readonly error: string | null;
  /** True while a request is in flight (first load or refresh). */
  readonly loading: boolean;
  readonly reload: () => void;
}

export function useInsights(refreshGeneration: number, onAuthenticationFailure: () => void): InsightsState {
  const [data, setData] = useState<Insights | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [manual, setManual] = useState(0);
  const generation = useRef(0);
  const authFailure = useRef(onAuthenticationFailure);
  authFailure.current = onAuthenticationFailure;

  useEffect(() => {
    const current = ++generation.current;
    setLoading(true);
    getInsights({ today: localToday() }).then(
      (response: unknown) => {
        if (current !== generation.current) return;
        const parsed = insightsFromResponse(response);
        if (parsed === null) {
          setError("The server returned insights in an unexpected format.");
        } else {
          setData(parsed);
          setError(null);
        }
        setLoading(false);
      },
      (caught: unknown) => {
        if (current !== generation.current) return;
        setLoading(false);
        if (isTerminalAuthError(caught)) {
          authFailure.current();
          return;
        }
        setError(safeErrorMessage(caught, "Could not load insights. Try again."));
      },
    );
    return () => { generation.current += 1; };
  }, [refreshGeneration, manual]);

  const reload = useCallback(() => setManual((value) => value + 1), []);
  return { data, error, loading, reload };
}
