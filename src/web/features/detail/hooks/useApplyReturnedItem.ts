import { useCallback } from "preact/hooks";
import { itemFromDetailResponse } from "../data/itemFromDetailResponse";
import type { AcceptedItemPatch } from "../reconciliation";
import { reconcileItem } from "../reconciliation/reconcileItem";
import { withFields } from "../reconciliation/withFields";
import type { DetailRefs, DetailServer } from "./context";

/**
 * Fold a write's response into the published item. A mutation response is
 * authoritative only for the fields in its PATCH.
 */
export function useApplyReturnedItem(id: number | null, refs: DetailRefs, publishItem: DetailServer["publishItem"]) {
  const { itemRef, fieldIntentRef, participantsRef } = refs;
  return useCallback((response: unknown, fields: AcceptedItemPatch): void => {
    const returned = itemFromDetailResponse(response);
    const current = itemRef.current;
    if (current === null) {
      if (returned !== null && returned.id === id) {
        publishItem(reconcileItem(returned, fieldIntentRef.current, participantsRef.current));
      }
      return;
    }

    // A mutation response is authoritative only for the fields in its PATCH.
    // Publishing its whole item can erase a newer external change that already
    // arrived through SSE while this request was in flight.
    let next = withFields(current, fields, participantsRef.current);
    if (fields.title !== undefined) next = { ...next, title: returned?.title ?? fields.title };
    if (fields.body !== undefined) next = { ...next, body: returned?.body ?? fields.body };
    if (fields.labels !== undefined) next = { ...next, labels: returned?.labels ?? fields.labels };
    publishItem(reconcileItem(next, fieldIntentRef.current, participantsRef.current));
  }, [fieldIntentRef, id, itemRef, participantsRef, publishItem]);
}
