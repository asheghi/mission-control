import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { updateItem } from "../../../api/updateItem";
import { deleteItem } from "../../../api/deleteItem";
import { isTerminalAuthError } from "../../../public-errors/isTerminalAuthError";
import { toast } from "../../../ui/toast/toast";
import { useConfirm } from "../../../ui/overlays/useConfirm";
import { useBacklog } from "../hooks/useBacklog";
import { backlogLevels } from "../moves/backlogLevels";
import { backlogMoveTargets } from "../moves/backlogMoveTargets";
import type { BacklogGroup, BacklogItem, BacklogItemPatch, BacklogMoveAction, BacklogViewProps } from "../types";
import { backlogApi } from "./backlogApi";
import { errorMessage } from "./errorMessage";
import type { DragState, FocusKey } from "./rowTypes";
import { useDoneChildCounts } from "./useDoneChildCounts";

/** Everything the backlog page needs besides markup: data, move/update/delete handlers, drag state. */
export function useBacklogView(props: BacklogViewProps) {
  const backlog = useBacklog(backlogApi, props);
  const doneCounts = useDoneChildCounts(props.refreshGeneration);
  const [confirm, confirmDialog] = useConfirm();
  const [dragging, setDragging] = useState<DragState | null>(null);
  const pendingFocusRef = useRef<{ readonly rowId: number; readonly key: FocusKey } | null>(null);
  const authFailureRef = useRef(props.onAuthenticationFailure);
  authFailureRef.current = props.onAuthenticationFailure;

  // Rows the user can currently see: a collapsed parent's children are still
  // loaded, but they are not rows on screen, so they are not drop or step
  // targets either.
  const visible = useMemo(() => {
    const ids = new Set<number>();
    const walk = (nodes: readonly BacklogGroup[]): void => {
      for (const node of nodes) {
        ids.add(node.item.id);
        if (node.children.length > 0 && backlog.expanded.has(node.item.id)) walk(node.children);
      }
    };
    walk(backlog.groups);
    return ids;
  }, [backlog.groups, backlog.expanded]);

  const targets = useMemo(() => backlogMoveTargets(backlog.groups, visible), [backlog.groups, visible]);
  const levels = useMemo(() => backlogLevels(backlog.groups), [backlog.groups]);

  const move = useCallback((action: BacklogMoveAction, focus: FocusKey): void => {
    setDragging(null);
    pendingFocusRef.current = { rowId: action.focusRowId ?? action.move.itemId, key: focus };
    backlog.move(action.move);
  }, [backlog]);

  // A keyed row survives a move, but the browser drops focus when the node is
  // re-inserted. Put it back on the same control of the same row, so a
  // keyboard user can keep pressing Alt+↓ without hunting for the row again.
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (pending === null) return;
    const control = document.querySelector<HTMLElement>(`tr[data-row-id="${pending.rowId}"] [data-focus-key="${pending.key}"]`);
    const active = document.activeElement;
    if (control !== null && (active === null || active === document.body)) control.focus();
    if (!backlog.busy) pendingFocusRef.current = null;
  }, [backlog.items, backlog.busy]);

  const update = useCallback((item: BacklogItem, patch: BacklogItemPatch, wire: Record<string, unknown>): void => {
    backlog.patchItem(item.id, patch);
    void (async () => {
      try {
        await updateItem(item.id, wire);
        if (patch.status === "done") toast.success(`#${item.id} marked done`, "Finished work leaves the backlog.");
        await backlog.reload();
      } catch (caught: unknown) {
        if (isTerminalAuthError(caught)) {
          authFailureRef.current();
          return;
        }
        toast.error(`Could not update #${item.id}`, errorMessage(caught));
        await backlog.reload();
      }
    })();
  }, [backlog]);

  const remove = useCallback((item: BacklogItem): void => {
    void (async () => {
      const confirmed = await confirm({
        title: `Delete #${item.id}?`,
        description: `“${item.title}” and its comments and history will be permanently deleted. This cannot be undone.`,
        confirmLabel: "Delete",
        destructive: true,
      });
      if (!confirmed) return;
      try {
        await deleteItem(item.id);
        toast.success(`Deleted #${item.id}`);
        await backlog.reload();
      } catch (caught: unknown) {
        if (isTerminalAuthError(caught)) {
          authFailureRef.current();
          return;
        }
        toast.error(`Could not delete #${item.id}`, errorMessage(caught));
      }
    })();
  }, [backlog, confirm]);

  return { backlog, doneCounts, confirmDialog, dragging, setDragging, targets, levels, move, update, remove };
}
