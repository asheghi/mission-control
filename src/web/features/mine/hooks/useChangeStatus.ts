import { useCallback } from "preact/hooks";
import type { WorkStatus } from "../../../../domain/types";
import { updateItem } from "../../../api/updateItem";
import { isTerminalAuthError } from "../../../public-errors/isTerminalAuthError";
import { safeErrorMessage } from "../../../shell/safe-error";
import { toast } from "../../../ui/toast/toast";
import { STATUS_LABELS } from "../../../ui/work/statusLabels";
import type { MineRow } from "../types";

/** Optimistic status change; a failure restores the row unless it moved on since. */
export function useChangeStatus(
  rowsRef: { current: readonly MineRow[] },
  publish: (next: readonly MineRow[]) => void,
  onAuthenticationFailure: () => void,
): (id: number, status: WorkStatus) => void {
  return useCallback((id: number, status: WorkStatus): void => {
    const previous = rowsRef.current.find((row) => row.item.id === id);
    if (previous === undefined) return;
    publish(rowsRef.current.map((row) => row.item.id === id ? { ...row, item: { ...row.item, status } } : row));
    updateItem(id, { status }).then(
      () => toast.success(`#${id} moved to ${STATUS_LABELS[status]}`),
      (caught: unknown) => {
        if (isTerminalAuthError(caught)) { onAuthenticationFailure(); return; }
        publish(rowsRef.current.map((row) => row.item.id === id && row.item.status === status ? previous : row));
        toast.error(`Could not update #${id}`, safeErrorMessage(caught));
      },
    );
  }, [rowsRef, publish, onAuthenticationFailure]);
}
