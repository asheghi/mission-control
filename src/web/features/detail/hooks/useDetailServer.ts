import { useCallback, useState } from "preact/hooks";
import type { DetailAttachment, DetailComment, DetailItem, DetailLabel, DetailParticipant, DetailPayload, DetailState } from "../types";
import type { DetailRefs, DetailServer } from "./context";

/** State that mirrors the server: the item, its lists, and the rosters. */
export function useDetailServer(id: number | null, refs: DetailRefs): DetailServer {
  const { itemRef, participantsRef, labelsRef, selectedLabelsRef } = refs;
  const [item, setItem] = useState<DetailItem | null>(null);
  const [comments, setCommentsState] = useState<readonly DetailComment[]>([]);
  const [history, setHistory] = useState<DetailState["history"]>([]);
  const [parent, setParentState] = useState<DetailItem | null>(null);
  const [children, setChildren] = useState<readonly DetailItem[]>([]);
  const [related, setRelated] = useState<DetailState["related"]>([]);
  const [predecessors, setPredecessors] = useState<DetailState["predecessors"]>([]);
  const [successors, setSuccessors] = useState<DetailState["successors"]>([]);
  const [duplicates, setDuplicates] = useState<DetailState["duplicates"]>([]);
  const [duplicateOf, setDuplicateOf] = useState<DetailState["duplicateOf"]>(null);
  const [participants, setParticipants] = useState<readonly DetailParticipant[]>([]);
  const [labels, setLabels] = useState<readonly DetailLabel[]>([]);
  const [selectedLabelNames, setSelectedLabelNames] = useState<readonly string[]>([]);
  const [attachments, setAttachments] = useState<readonly DetailAttachment[]>([]);
  const [loading, setLoading] = useState(id !== null);
  const [refreshing, setRefreshing] = useState(false);
  const [notFound, setNotFound] = useState(id === null);
  const [error, setError] = useState("");

  const publishItem = useCallback((next: DetailItem): void => {
    itemRef.current = next;
    setItem(next);
  }, [itemRef]);

  const publishParticipants = useCallback((next: readonly DetailParticipant[]): void => {
    participantsRef.current = next;
    setParticipants(next);
  }, [participantsRef]);

  const publishLabels = useCallback((next: readonly DetailLabel[]): void => {
    labelsRef.current = next;
    setLabels(next);
  }, [labelsRef]);

  const publishSelectedLabels = useCallback((next: readonly string[]): void => {
    selectedLabelsRef.current = next;
    setSelectedLabelNames(next);
  }, [selectedLabelsRef]);

  const publishCollections = useCallback((detail: DetailPayload): void => {
    setCommentsState(detail.comments);
    setHistory(detail.history);
    setParentState(detail.parent);
    setChildren(detail.children);
    setRelated(detail.related);
    setPredecessors(detail.predecessors);
    setSuccessors(detail.successors);
    setDuplicates(detail.duplicates);
    setDuplicateOf(detail.duplicateOf);
  }, []);

  const setComments = useCallback((update: (current: readonly DetailComment[]) => readonly DetailComment[]): void => {
    setCommentsState(update);
  }, []);

  return {
    item, comments, history, parent, children, related, predecessors, successors, duplicates, duplicateOf,
    participants, labels, selectedLabelNames, attachments, loading, refreshing, notFound, error,
    publishItem, publishParticipants, publishLabels, publishSelectedLabels, publishAttachments: setAttachments,
    setComments, publishCollections, setLoading, setRefreshing, setNotFound, setError,
  };
}
