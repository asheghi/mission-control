import { useCallback } from "preact/hooks";
import { reconcileItem } from "../reconciliation/reconcileItem";
import type { DetailPayload } from "../types";
import type { DetailDrafts, DetailNotices, DetailRefs, DetailServer } from "./context";

interface ApplyDetailInput {
  readonly refs: DetailRefs;
  readonly server: DetailServer;
  readonly drafts: DetailDrafts;
  readonly notices: DetailNotices;
}

/**
 * Apply an authoritative payload, preserving drafts that are focused or
 * differ from the last known server value. A focused editor keeps whatever
 * the user is typing; an already-diverged draft is a pending intent and is not
 * discarded just because a read landed.
 *
 * `labelSelection` decides who owns the label chips: `authoritative` publishes
 * the server's own set (used while reconciling a rejected label write), while
 * the default defers to a label write that is still in flight and owns the
 * selection until it settles.
 */
export function useApplyDetail({ refs, server, drafts, notices }: ApplyDetailInput) {
  const { itemRef, titleDraftRef, bodyDraftRef, titleFocusedRef, bodyFocusedRef, fieldIntentRef, participantsRef, labelQueueRef } = refs;
  const { publishItem, publishCollections, publishSelectedLabels, setNotFound, setError } = server;
  const { setTitleDraftValue, setBodyDraftValue } = drafts;
  const { setTitleStatus, setBodyStatus } = notices;
  return useCallback((
    detail: DetailPayload,
    options: { readonly labelSelection?: "authoritative" } = {},
  ): void => {
    const previous = itemRef.current;
    const titleDirty = previous !== null && titleDraftRef.current !== previous.title;
    const bodyDirty = previous !== null && bodyDraftRef.current !== previous.body;
    publishItem(reconcileItem(detail.item, fieldIntentRef.current, participantsRef.current));
    publishCollections(detail);
    if (!titleDirty && !titleFocusedRef.current) {
      titleDraftRef.current = detail.item.title;
      setTitleDraftValue(detail.item.title);
      setTitleStatus("");
    }
    if (!bodyDirty && !bodyFocusedRef.current) {
      bodyDraftRef.current = detail.item.body;
      setBodyDraftValue(detail.item.body);
      setBodyStatus("");
    }
    if (options.labelSelection === "authoritative" || !labelQueueRef.current?.isBusy()) {
      publishSelectedLabels(detail.item.labels.map((label) => label.name));
    }
    setNotFound(false);
    setError("");
  }, [
    bodyDraftRef, bodyFocusedRef, fieldIntentRef, itemRef, labelQueueRef, participantsRef, publishCollections, publishItem,
    publishSelectedLabels, setBodyDraftValue, setBodyStatus, setError, setNotFound, setTitleDraftValue, setTitleStatus,
    titleDraftRef, titleFocusedRef,
  ]);
}
