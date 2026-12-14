import { useCallback, useRef, useState } from "preact/hooks";
import type { BacklogItem } from "../types";

/** Which parent rows are open. The ref mirrors the state for use in callbacks. */
export function useBacklogExpansion(canonicalRef: { readonly current: readonly BacklogItem[] }) {
  const expandedRef = useRef<ReadonlySet<number>>(new Set());
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(() => new Set());

  const setExpandedIds = useCallback((next: ReadonlySet<number>): void => {
    expandedRef.current = next;
    setExpanded(next);
  }, []);

  /** Rows that disappeared must not keep an expanded id alive, or a reused id would come back already open. */
  const pruneExpanded = useCallback((ids: ReadonlySet<number>): void => {
    setExpandedIds(new Set([...expandedRef.current].filter((id) => ids.has(id))));
  }, [setExpandedIds]);

  const toggle = useCallback((id: number): void => {
    const next = new Set(expandedRef.current);
    if (next.has(id)) next.delete(id); else next.add(id);
    setExpandedIds(next);
  }, [setExpandedIds]);

  const setAllExpanded = useCallback((open: boolean): void => {
    if (!open) {
      setExpandedIds(new Set());
      return;
    }
    const parents = new Set<number>();
    for (const item of canonicalRef.current) if (item.parentId !== null) parents.add(item.parentId);
    setExpandedIds(new Set(canonicalRef.current.filter((item) => parents.has(item.id)).map((item) => item.id)));
  }, [canonicalRef, setExpandedIds]);

  return { expanded, pruneExpanded, toggle, setAllExpanded };
}
