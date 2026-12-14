import { useState } from "preact/hooks";
import type { DetailState, DetailViewProps } from "../types";
import type { DetailContext } from "./context";
import { useApplyDetail } from "./useApplyDetail";
import { useApplyReturnedItem } from "./useApplyReturnedItem";
import { useBodyEditing } from "./useBodyEditing";
import { useDetailAttachments } from "./useDetailAttachments";
import { useDetailComments } from "./useDetailComments";
import { useDetailDelete } from "./useDetailDelete";
import { useDetailDrafts } from "./useDetailDrafts";
import { useDetailLabels } from "./useDetailLabels";
import { useDetailLifecycle } from "./useDetailLifecycle";
import { useDetailNotices } from "./useDetailNotices";
import { useDetailRefresh } from "./useDetailRefresh";
import { useDetailRefs } from "./useDetailRefs";
import { useDetailRelationships } from "./useDetailRelationships";
import { useDetailServer } from "./useDetailServer";
import { useDetailSession } from "./useDetailSession";
import { useFieldPatching } from "./useFieldPatching";
import { useFlushBeforeDelete } from "./useFlushBeforeDelete";
import { useTitleEditing } from "./useTitleEditing";
import { validItemId } from "./validItemId";

/**
 * All state and behaviour of the item page. The pieces are separate hooks that
 * share one context (refs, session, notices, server state), so each concern —
 * autosave, field writes, labels, comments, links, deletion — reads on its own.
 */
export function useDetail({ params, refreshGeneration, onAuthenticationFailure }: DetailViewProps): DetailState {
  const id = validItemId(params.id);
  const refs = useDetailRefs(onAuthenticationFailure);
  const notices = useDetailNotices();
  const session = useDetailSession(refs, onAuthenticationFailure);
  const server = useDetailServer(id, refs);
  const drafts = useDetailDrafts();
  const applyDetail = useApplyDetail({ refs, server, drafts, notices });
  const refresh = useDetailRefresh({ id, refs, session, notices, server, applyDetail });
  const applyReturnedItem = useApplyReturnedItem(id, refs, server.publishItem);
  const ctx: DetailContext = { id, refs, session, notices, server, drafts, refresh, applyReturnedItem };

  const title = useTitleEditing(ctx);
  const body = useBodyEditing(ctx);
  const fields = useFieldPatching(ctx);
  const labels = useDetailLabels(ctx);
  const comments = useDetailComments(ctx);
  const relationships = useDetailRelationships(ctx);
  const flushBeforeDelete = useFlushBeforeDelete(ctx, { titleRejection: title.titleRejection, queueTitle: title.queueTitle, queueBody: body.queueBody });
  const deletion = useDetailDelete(ctx, flushBeforeDelete);
  const attachments = useDetailAttachments(ctx);
  useDetailLifecycle(ctx, refreshGeneration);
  const [expandedHistory, setExpandedHistory] = useState<ReadonlySet<number>>(new Set());

  return {
    id,
    item: server.item,
    comments: server.comments,
    history: server.history,
    parent: server.parent,
    children: server.children,
    related: server.related,
    predecessors: server.predecessors,
    successors: server.successors,
    duplicates: server.duplicates,
    duplicateOf: server.duplicateOf,
    participants: server.participants,
    labels: server.labels,
    loading: server.loading,
    refreshing: server.refreshing,
    notFound: server.notFound,
    error: server.error,
    notice: notices.notice,
    announcement: notices.announcement,
    titleDraft: drafts.titleDraft,
    titleStatus: notices.titleStatus,
    bodyDraft: drafts.bodyDraft,
    bodyStatus: notices.bodyStatus,
    bodyTab: body.bodyTab,
    commentDraft: comments.commentDraft,
    commentBusy: comments.commentBusy,
    mention: comments.mention,
    labelDraft: labels.labelDraft,
    labelNotice: notices.labelNotice,
    selectedLabelNames: server.selectedLabelNames,
    labelsBusy: labels.labelsBusy,
    fieldsBusy: fields.fieldsBusy,
    relationshipsBusy: relationships.relationshipsBusy,
    deleting: deletion.deleting,
    expandedHistory,
    attachments: server.attachments,
    uploads: attachments.uploads,
    openAttachment: attachments.openAttachment,
    removeAttachment: attachments.removeAttachment,
    retry: () => void refresh(false),
    reload: () => void refresh(true),
    setTitleDraft: title.setTitleDraft,
    flushTitle: title.flushTitle,
    setTitleFocused: (focused) => { refs.titleFocusedRef.current = focused; },
    setBodyDraft: body.setBodyDraft,
    flushBody: body.flushBody,
    setBodyFocused: (focused) => { refs.bodyFocusedRef.current = focused; },
    setBodyTab: body.setBodyTab,
    patchField: fields.patchField,
    setParent: relationships.setParent,
    createSubtask: relationships.createSubtask,
    addRelationship: relationships.addRelationship,
    removeRelationship: relationships.removeRelationship,
    setLabelDraft: labels.setLabelDraft,
    addLabel: labels.addLabel,
    removeLabel: labels.removeLabel,
    setLabelNames: labels.setLabelNames,
    setCommentDraft: comments.setCommentDraft,
    moveMention: comments.moveMention,
    closeMention: comments.closeMention,
    chooseMention: comments.chooseMention,
    submitComment: comments.submitComment,
    editComment: comments.editComment,
    deleteComment: comments.deleteComment,
    toggleHistory: (entryId) => setExpandedHistory((current) => {
      const next = new Set(current);
      if (next.has(entryId)) next.delete(entryId); else next.add(entryId);
      return next;
    }),
    deleteItem: deletion.deleteItem,
  };
}
