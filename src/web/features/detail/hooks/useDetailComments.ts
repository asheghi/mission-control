import { useCallback, useState } from "preact/hooks";
import { ApiError } from "../../../api/ApiError";
import { addComment } from "../../../api/addComment";
import { deleteComment as deleteCommentRequest } from "../../../api/deleteComment";
import { updateComment } from "../../../api/updateComment";
import { commentFromResponse } from "../data/commentFromResponse";
import { mentionedNamesFromResponse } from "../data/mentionedNamesFromResponse";
import { DETAIL_COMMENT_NOTICE } from "../constants/DETAIL_COMMENT_NOTICE";
import type { MutationMark } from "../reconciliation";
import type { DetailComment } from "../types";
import { byCommentOrder } from "./byCommentOrder";
import { COMMENT_REFRESH_ATTEMPTS } from "./COMMENT_REFRESH_ATTEMPTS";
import type { DetailContext } from "./context";
import { useMentions } from "./useMentions";

/** Posting, editing, and deleting comments, with the refresh that confirms each. */
export function useDetailComments({ id, refs, session, notices, server, refresh }: DetailContext) {
  const { lastAppliedMarkRef } = refs;
  const { active, markApplied, failAuthentication } = session;
  const { setNotice } = notices;
  const { setComments } = server;
  const mentions = useMentions(refs);
  const { commentDraft, setCommentDraftState, setMention } = mentions;
  const [commentBusy, setCommentBusy] = useState(false);

  /**
   * Make an accepted comment visible.
   *
   * The POST reply is appended when it carries the comment — the server bumps
   * the item's `updated_at` on comment creation, so a read is not guaranteed to
   * include it. Dupes are impossible: a comment already in the list is dropped,
   * and a read replaces the list wholesale. The refresh loop then runs until an
   * authoritative payload is *published*; a read discarded because an unrelated
   * mutation was accepted while it was in flight is retried rather than treated
   * as the last word. The comment's own mutation mark is not lowered by those
   * unrelated writes, so the loop cannot be silently satisfied by a payload
   * that predates the comment.
   */
  const confirmComment = useCallback(async (mark: MutationMark, accepted: DetailComment | null): Promise<void> => {
    if (accepted !== null) {
      setComments((current) => (current.some((comment) => comment.id === accepted.id)
        ? current
        : [...current, accepted].sort(byCommentOrder)));
    }
    for (let attempt = 0; attempt < COMMENT_REFRESH_ATTEMPTS; attempt += 1) {
      if (!active()) return;
      if (lastAppliedMarkRef.current.kind === "comment"
        && lastAppliedMarkRef.current.generation >= mark.generation) return;
      const published = await refresh(true, mark);
      if (published && lastAppliedMarkRef.current.kind === "comment"
        && lastAppliedMarkRef.current.generation >= mark.generation) {
        return;
      }
    }
  }, [active, lastAppliedMarkRef, refresh, setComments]);

  const submitComment = useCallback((): void => {
    if (id === null || !active() || commentBusy) return;
    const body = commentDraft.trim();
    if (body === "") return;
    setCommentBusy(true);
    void addComment(id, body).then((response) => {
      if (!active()) return;
      const mentioned = mentionedNamesFromResponse(response);
      const accepted = commentFromResponse(response);
      const mark = markApplied("comment");
      // The draft is cleared only here, after the server accepted the write.
      setCommentDraftState("");
      setMention(null);
      setNotice(mentioned === null || mentioned.length === 0 ? "Comment added." : `Comment added; notified ${mentioned.map((name) => `@${name}`).join(", ")}.`, "success");
      void confirmComment(mark, accepted);
    }).catch((caught: unknown) => {
      if (!active() || failAuthentication(caught)) return;
      setNotice(DETAIL_COMMENT_NOTICE, "error");
    }).finally(() => {
      if (active()) setCommentBusy(false);
    });
  }, [active, commentBusy, commentDraft, confirmComment, failAuthentication, id, markApplied, setCommentDraftState, setMention, setNotice]);

  /**
   * Edit one of the signed-in participant's own comments. The server refuses
   * anyone else's with a 403, so the view only offers this on own comments.
   * The accepted body is shown at once and a refresh then confirms it.
   */
  const editComment = useCallback(async (commentId: number, body: string): Promise<boolean> => {
    const value = body.trim();
    if (id === null || !active() || value === "") return false;
    try {
      const response = await updateComment(commentId, value);
      if (!active()) return false;
      const accepted = commentFromResponse(response);
      setComments((current) => current.map((comment) => comment.id !== commentId ? comment
        : accepted ?? { ...comment, body: value, editedAt: new Date().toISOString() }));
      const mark = markApplied("comment");
      setNotice("Comment updated.", "success");
      void refresh(true, mark);
      return true;
    } catch (caught: unknown) {
      if (!active() || failAuthentication(caught)) return false;
      setNotice(caught instanceof ApiError && caught.status === 403
        ? "You can only edit your own comments."
        : "Your comment could not be updated. Please try again.", "error");
      return false;
    }
  }, [active, failAuthentication, id, markApplied, refresh, setComments, setNotice]);

  const deleteComment = useCallback(async (commentId: number): Promise<boolean> => {
    if (id === null || !active()) return false;
    try {
      await deleteCommentRequest(commentId);
      if (!active()) return false;
      setComments((current) => current.filter((comment) => comment.id !== commentId));
      const mark = markApplied("comment");
      setNotice("Comment deleted.", "success");
      void refresh(true, mark);
      return true;
    } catch (caught: unknown) {
      if (!active() || failAuthentication(caught)) return false;
      setNotice(caught instanceof ApiError && caught.status === 403
        ? "You can only delete your own comments."
        : "The comment could not be deleted. Please try again.", "error");
      return false;
    }
  }, [active, failAuthentication, id, markApplied, refresh, setComments, setNotice]);

  return {
    commentDraft,
    commentBusy,
    mention: mentions.mention,
    setCommentDraft: mentions.setCommentDraft,
    chooseMention: mentions.chooseMention,
    moveMention: mentions.moveMention,
    closeMention: mentions.closeMention,
    submitComment,
    editComment,
    deleteComment,
  };
}
