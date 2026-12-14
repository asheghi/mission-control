import { useEffect, useRef } from "preact/hooks";
import type { RefObject } from "preact";
import type { WorkStatus } from "../../../domain/types";
import type { BoardFocusRequest, BoardItem } from "./types";

/**
 * Move DOM focus to the control a move/add asked for once the card has
 * rendered in its (possibly mobile-selected) column.
 */
export function useBoardFocus(
  boardRef: RefObject<HTMLDivElement>,
  request: BoardFocusRequest | null,
  items: readonly BoardItem[],
  mobileStatus: WorkStatus,
  setMobileStatus: (status: WorkStatus) => void,
): void {
  const acknowledgedFocusSequenceRef = useRef(0);
  useEffect(() => {
    if (request === null || request.sequence === acknowledgedFocusSequenceRef.current) return;

    const item = items.find((candidate) => candidate.id === request.id);
    if (item === undefined) return;
    if (window.innerWidth <= 640) {
      if (mobileStatus !== request.status) {
        setMobileStatus(request.status);
        return;
      }
      if (item.status !== request.status) return;
    }

    const control = boardRef.current?.querySelector<HTMLElement>(
      `[data-id="${request.id}"] [data-focus-target="${request.target}"]`,
    );
    if (control === null || control === undefined) return;

    if (request.force || document.activeElement !== control) control.focus();
    // Acknowledge each optimistic/final request locally. Later item refreshes retain
    // the request in state but cannot take focus again after it has been consumed.
    acknowledgedFocusSequenceRef.current = request.sequence;
  }, [request, items, mobileStatus, boardRef, setMobileStatus]);
}
