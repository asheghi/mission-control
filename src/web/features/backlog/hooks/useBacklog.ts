import { useMemo, useRef } from "preact/hooks";
import { groupBacklog } from "../data/groupBacklog";
import type { BacklogItem, BacklogState, BacklogViewProps } from "../types";
import type { BacklogApi } from "../hooks";
import { useBacklogExpansion } from "./useBacklogExpansion";
import { useBacklogLoader } from "./useBacklogLoader";
import { useBacklogMoves } from "./useBacklogMoves";
import { useBacklogQuickAdd } from "./useBacklogQuickAdd";
import { useBacklogSession } from "./useBacklogSession";

/**
 * Backlog state: one unpaginated read, one optimistic move at a time.
 *
 * The whole view is driven from a single `listBacklog()` request — backlog
 * order is positional, so paging it would silently drop the tail — and any
 * accepted move is confirmed by re-reading that same endpoint rather than by
 * trusting the response, which keeps the rendered order exactly the order the
 * server would produce on the next load.
 */
export function useBacklog(api: BacklogApi, { refreshGeneration, onAuthenticationFailure }: BacklogViewProps): BacklogState {
  const session = useBacklogSession(onAuthenticationFailure);
  const canonicalRef = useRef<readonly BacklogItem[]>([]);
  const { expanded, pruneExpanded, toggle, setAllExpanded } = useBacklogExpansion(canonicalRef);
  const { canonical, loading, error, setError, refreshBacklog, patchItem } = useBacklogLoader(api, session, canonicalRef, refreshGeneration, pruneExpanded);
  const moves = useBacklogMoves({ api, session, canonicalRef, setError, refreshBacklog });
  const quickAdd = useBacklogQuickAdd(api, session, refreshBacklog);

  // The optimistic position is only ever a re-parented copy of the canonical
  // list, so an item that vanished between the two reads cannot be resurrected.
  const items = moves.overlay === null ? canonical : moves.overlay.items;
  const groups = useMemo(() => groupBacklog(items), [items]);

  return {
    items,
    groups,
    expanded,
    loading,
    error,
    status: moves.status,
    busy: moves.busy,
    optimisticId: moves.overlay === null ? null : moves.overlay.id,
    moveAttempt: moves.moveAttempt,
    refusal: moves.refusal,
    refuse: moves.refuse,
    clearRefusal: moves.clearRefusal,
    adding: quickAdd.adding,
    addError: quickAdd.addError,
    addNotice: quickAdd.addNotice,
    quickAddType: quickAdd.quickAddType,
    setQuickAddType: quickAdd.setQuickAddType,
    refresh: () => { void refreshBacklog(); },
    toggle,
    setAllExpanded,
    patchItem,
    reload: () => refreshBacklog(true),
    move: moves.move,
    addItem: quickAdd.addItem,
  };
}
