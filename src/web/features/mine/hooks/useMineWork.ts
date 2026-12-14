import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { myWork } from "../../../api/myWork";
import { isTerminalAuthError } from "../../../public-errors/isTerminalAuthError";
import { safeErrorMessage } from "../../../shell/safe-error";
import { mineRowsFromResponse } from "../data/mineRowsFromResponse";
import type { MineRow } from "../types";

const PAGE_SIZE = 100;
/** Enough for any personal inbox; beyond this the list says it is partial. */
const MAX_PAGES = 10;

interface MineWork {
  rows: readonly MineRow[];
  loading: boolean;
  loaded: boolean;
  partial: boolean;
  error: string;
  load: () => Promise<void>;
  /** Replace the rows (optimistic edits and rollbacks go through here). */
  publish: (next: readonly MineRow[]) => void;
  rowsRef: { current: readonly MineRow[] };
}

/** Load the whole inbox: one fetch covers every tab, so tabs are local filters. */
export function useMineWork(refreshGeneration: number, onAuthenticationFailure: () => void): MineWork {
  const [rows, setRows] = useState<readonly MineRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [partial, setPartial] = useState(false);
  const [error, setError] = useState("");
  const requestGeneration = useRef(0);
  const rowsRef = useRef<readonly MineRow[]>([]);

  const publish = useCallback((next: readonly MineRow[]) => {
    rowsRef.current = next;
    setRows(next);
  }, []);

  // One fetch covers every tab: a personal inbox is small, so the tabs and
  // their counts are computed locally instead of paging per status.
  const load = useCallback(async () => {
    const generation = ++requestGeneration.current;
    setLoading(true);
    setError("");
    try {
      const collected: MineRow[] = [];
      const seen = new Set<number>();
      let cursor: string | null = null;
      let pages = 0;
      do {
        const params: Record<string, string | number> = { limit: PAGE_SIZE };
        if (cursor !== null) params.cursor = cursor;
        const page = mineRowsFromResponse(await myWork(params));
        if (generation !== requestGeneration.current) return;
        if (page === null) throw new Error("Unexpected response from the server.");
        for (const row of page.rows) {
          if (seen.has(row.item.id)) continue;
          seen.add(row.item.id);
          collected.push(row);
        }
        cursor = page.nextCursor;
        pages += 1;
      } while (cursor !== null && pages < MAX_PAGES);
      publish(collected);
      setPartial(cursor !== null);
      setLoaded(true);
    } catch (caught) {
      if (generation !== requestGeneration.current) return;
      if (isTerminalAuthError(caught)) onAuthenticationFailure();
      else setError(safeErrorMessage(caught));
    } finally {
      if (generation === requestGeneration.current) setLoading(false);
    }
  }, [onAuthenticationFailure, publish]);

  useEffect(() => {
    void load();
    return () => { requestGeneration.current += 1; };
  }, [load, refreshGeneration]);

  return { rows, loading, loaded, partial, error, load, publish, rowsRef };
}
