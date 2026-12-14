import { ApiError } from "../../../api/ApiError";
import { createLabel } from "../../../api/createLabel";
import { listLabels } from "../../../api/listLabels";
import { updateItem } from "../../../api/updateItem";
import { itemFromDetailResponse } from "../data/itemFromDetailResponse";
import { labelFromResponse } from "../data/labelFromResponse";
import { labelsFromResponse } from "../data/labelsFromResponse";
import { deterministicLabelColor } from "../helpers/deterministicLabelColor";
import { DETAIL_LABEL_ERROR } from "../constants/DETAIL_LABEL_ERROR";
import { createSettledBurstQueue } from "../queue";
import type { DetailContext } from "./context";
import { NEW_LABEL_COLORS } from "./NEW_LABEL_COLORS";

/**
 * The label write queue: create any label the server does not know yet, then
 * PATCH the item's label set. A failure discards the optimistic selection and
 * reconciles against the server's own label list.
 */
export function useLabelQueue({ id, refs, session, notices, server, refresh, applyReturnedItem }: DetailContext): void {
  const { labelQueueRef, labelsRef, labelReconciledRef, itemRef } = refs;
  const { active, markApplied, failAuthentication } = session;
  const { setNotice, setLabelNotice } = notices;
  const { publishLabels, publishSelectedLabels } = server;
  const reconciled = (): boolean => labelReconciledRef.current;
  if (labelQueueRef.current !== null) return;

  labelQueueRef.current = createSettledBurstQueue(async (names) => {
    if (id === null || !active()) return;
    try {
      // A label created elsewhere (the shared label picker creates its own)
      // is not in this view's vocabulary yet; re-read it once rather than
      // provoking a 409 by creating it a second time.
      if (names.some((name) => !labelsRef.current.some((label) => label.name === name))) {
        const listed = labelsFromResponse(await listLabels());
        if (!active()) return;
        if (listed !== null) publishLabels(listed);
      }
      // Create only labels the server does not already have. Each create
      // response carries the real id; a 409 means someone else created it
      // concurrently, so the authoritative list is re-read instead of
      // inventing an id for it.
      for (const name of names) {
        if (labelsRef.current.some((label) => label.name === name)) continue;
        const color = deterministicLabelColor(name, NEW_LABEL_COLORS);
        let conflict = false;
        try {
          const created = await createLabel({ name, color });
          if (!active()) return;
          const label = labelFromResponse(created);
          if (label === null) throw new Error("Label create returned an unusable payload");
          if (!labelsRef.current.some((candidate) => candidate.name === label.name)) {
            publishLabels([...labelsRef.current, label]);
          }
        } catch (caught: unknown) {
          if (failAuthentication(caught)) return;
          if (!(caught instanceof ApiError) || caught.status !== 409) throw caught;
          conflict = true;
        }
        if (conflict) {
          // Authoritative recovery: the 409 body tells us nothing about the
          // existing label's id, so ask the server for the real list.
          const response = await listLabels();
          if (!active()) return;
          const authoritative = labelsFromResponse(response);
          if (authoritative === null) throw new Error("Label list returned an unusable payload");
          publishLabels(authoritative);
        }
      }
      const response = await updateItem(id, { labels: names });
      if (!active()) return;
      // The accepted item owns the selection from here on, whatever the queue
      // reports while this burst finishes.
      markApplied("item");
      const returned = itemFromDetailResponse(response);
      const acceptedLabels = returned !== null && returned.id === id
        ? returned.labels
        : labelsRef.current.filter((label) => names.includes(label.name));
      const mergedLabels = new Map(labelsRef.current.map((label) => [label.id, label]));
      for (const label of acceptedLabels) mergedLabels.set(label.id, label);
      publishLabels([...mergedLabels.values()]);
      applyReturnedItem(response, { labels: acceptedLabels });
      publishSelectedLabels(names);
      setNotice("Labels saved.");
    } catch (caught: unknown) {
      if (!active() || failAuthentication(caught)) return;
      setLabelNotice(DETAIL_LABEL_ERROR);
      // A failed create/PATCH leaves the optimistic selection unverified, so
      // it is discarded rather than kept on screen as though it had saved.
      // The refresh below is *forced* to publish the server's own label set
      // even though this queue still counts as busy: reconciliation must not
      // be blocked by the very write it is recovering from.
      try {
        const response = await listLabels();
        if (!active()) return;
        const authoritative = labelsFromResponse(response);
        if (authoritative !== null) publishLabels(authoritative);
      } catch (error: unknown) {
        if (failAuthentication(error)) return;
      }
      labelReconciledRef.current = false;
      const published = await refresh(true, undefined, { forceLabelSelection: true });
      if (!published || !reconciled()) {
        // The authoritative payload never arrived, so the selection is reset
        // from what is actually known: the item's own labels, filtered to the
        // vocabulary the server has confirmed. A rejected label must never
        // remain visible.
        if (active()) {
          const known = new Set(labelsRef.current.map((label) => label.name));
          publishSelectedLabels((itemRef.current?.labels ?? []).map((label) => label.name).filter((name) => known.has(name)));
        }
      }
      throw caught;
    }
  });
}
