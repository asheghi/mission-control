import { useCallback } from "preact/hooks";
import { ApiError } from "../../../api/ApiError";
import { getItem } from "../../../api/getItem";
import { listItemAttachments } from "../../../api/listItemAttachments";
import { listLabels } from "../../../api/listLabels";
import { listParticipants } from "../../../api/listParticipants";
import { detailFromResponse } from "../data/detailFromResponse";
import { labelsFromResponse } from "../data/labelsFromResponse";
import { participantsFromResponse } from "../data/participantsFromResponse";
import type { MutationMark } from "../reconciliation";
import type { DetailAttachment, DetailPayload } from "../types";
import { DETAIL_LOAD_ERROR } from "../constants/DETAIL_LOAD_ERROR";
import { DETAIL_NOT_FOUND_NOTICE } from "../constants/DETAIL_NOT_FOUND_NOTICE";
import { DETAIL_OPTIONS_NOTICE } from "../constants/DETAIL_OPTIONS_NOTICE";
import type { DetailNotices, DetailRefs, DetailServer, DetailSession } from "./context";

interface RefreshInput {
  readonly id: number | null;
  readonly refs: DetailRefs;
  readonly session: DetailSession;
  readonly notices: DetailNotices;
  readonly server: DetailServer;
  readonly applyDetail: (detail: DetailPayload, options?: { readonly labelSelection?: "authoritative" }) => void;
}

/**
 * Authoritative read. `mutation` is the write generation this read was issued
 * under: the payload it carries describes the item as of that generation, so
 * a newer local intent is re-applied over it and a read whose generation no
 * longer matches is a *confirmed* read rather than an overwrite.
 *
 * Returns true only when this read actually published an item payload; every
 * other outcome — stale payload, rejected request, unusable body, unmounted
 * view — returns false and leaves the caller free to retry.
 */
export function useDetailRefresh({ id, refs, session, notices, server, applyDetail }: RefreshInput) {
  const { appliedGenerationRef, fetchSequenceRef, itemRef, labelReconciledRef, lastAppliedMarkRef } = refs;
  const { active, failAuthentication } = session;
  const { setNotice, setLabelNotice } = notices;
  const { publishParticipants, publishLabels, publishAttachments, setLoading, setRefreshing, setNotFound, setError } = server;

  return useCallback(async (
    background = false,
    mutation?: MutationMark,
    options: { readonly forceLabelSelection?: boolean } = {},
  ): Promise<boolean> => {
    if (id === null || !active()) return false;
    const generation = mutation?.generation ?? appliedGenerationRef.current;
    const sequence = ++fetchSequenceRef.current;
    if (background && itemRef.current !== null) setRefreshing(true);
    else setLoading(true);
    setError("");
    setLabelNotice("");
    const [detailResult, participantResult, labelResult, attachmentResult] = await Promise.allSettled([
      getItem(id), listParticipants(), listLabels(), listItemAttachments(id),
    ]);
    if (!active() || sequence !== fetchSequenceRef.current) return false;
    // Attachments are supplementary: a failed read leaves the existing list
    // alone rather than emptying it, and never fails the page.
    if (attachmentResult.status === "fulfilled") {
      const loaded: unknown = attachmentResult.value.data;
      if (Array.isArray(loaded)) publishAttachments(loaded as DetailAttachment[]);
    }
    // Keep the label label's own outcome readable inside the label queue's
    // error path, which needs to know whether this read replaced the chips.
    labelReconciledRef.current = options.forceLabelSelection === true && generation >= appliedGenerationRef.current;
    // A write was accepted after this read began, but the read still describes
    // every accepted write up to the mutation the caller named.
    const supersededByWrite = generation < appliedGenerationRef.current;
    for (const result of [detailResult, participantResult, labelResult]) {
      if (result.status === "rejected" && failAuthentication(result.reason)) return false;
    }
    const nextParticipants = participantResult.status === "fulfilled" ? participantsFromResponse(participantResult.value) : null;
    if (nextParticipants !== null) publishParticipants(nextParticipants);
    const nextLabels = labelResult.status === "fulfilled" ? labelsFromResponse(labelResult.value) : null;
    if (nextLabels !== null) publishLabels(nextLabels);
    // A rejected read and an unusable body both leave the roster unavailable.
    if (nextParticipants === null || nextLabels === null) setNotice(DETAIL_OPTIONS_NOTICE, "error");
    if (detailResult.status === "rejected") {
      const caught: unknown = detailResult.reason;
      if (caught instanceof ApiError && caught.status === 404) {
        setNotFound(true);
        setError("");
      } else if (itemRef.current === null) setError(DETAIL_LOAD_ERROR);
      else setNotice(supersededByWrite ? DETAIL_NOT_FOUND_NOTICE : DETAIL_LOAD_ERROR, "error");
      setLoading(false);
      setRefreshing(false);
      return false;
    }
    const detail = detailFromResponse(detailResult.value);
    if (detail === null) {
      if (itemRef.current === null) setError(DETAIL_LOAD_ERROR);
      else setNotice(DETAIL_LOAD_ERROR, "error");
      setLoading(false);
      setRefreshing(false);
      return false;
    }
    applyDetail(detail, options.forceLabelSelection === true ? { labelSelection: "authoritative" } : {});
    lastAppliedMarkRef.current = { kind: mutation?.kind ?? "item", generation };
    setLoading(false);
    setRefreshing(false);
    return true;
  }, [
    active, appliedGenerationRef, applyDetail, failAuthentication, fetchSequenceRef, id, itemRef, labelReconciledRef,
    lastAppliedMarkRef, publishAttachments, publishLabels, publishParticipants, setError, setLabelNotice, setLoading,
    setNotFound, setNotice, setRefreshing,
  ]);
}
