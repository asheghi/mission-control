import { useCallback } from "preact/hooks";
import { BODY_MAX_LENGTH } from "../constants/BODY_MAX_LENGTH";
import { DETAIL_BODY_NOTICE } from "../constants/DETAIL_BODY_NOTICE";
import { DETAIL_DELETE_FLUSH_ERROR } from "../constants/DETAIL_DELETE_FLUSH_ERROR";
import { DETAIL_TITLE_LIMIT_NOTICE } from "../constants/DETAIL_TITLE_LIMIT_NOTICE";
import { DETAIL_TITLE_NOTICE } from "../constants/DETAIL_TITLE_NOTICE";
import type { DetailContext } from "./context";

interface FlushInput {
  readonly titleRejection: () => "empty" | "long" | null;
  readonly queueTitle: () => Promise<boolean>;
  readonly queueBody: () => Promise<boolean>;
}

/** Send every pending title/description edit, or report why the delete must not go ahead. */
export function useFlushBeforeDelete({ refs, session, notices }: DetailContext, { titleRejection, queueTitle, queueBody }: FlushInput) {
  const { titleTimerRef, bodyTimerRef, bodyDraftRef } = refs;
  const { active } = session;
  const { setNotice, setTitleStatus, setBodyStatus } = notices;
  return useCallback(async (): Promise<boolean> => {
    // Stop the autosave timers first: a timer firing after the confirmation
    // prompt would PATCH an item the user is about to delete.
    if (titleTimerRef.current !== null) {
      window.clearTimeout(titleTimerRef.current);
      titleTimerRef.current = null;
    }
    if (bodyTimerRef.current !== null) {
      window.clearTimeout(bodyTimerRef.current);
      bodyTimerRef.current = null;
    }
    // An unsendable draft cannot be flushed, and must not be reported as
    // flushed either — the delete is abandoned instead of silently dropping an
    // edit the user made.
    const rejection = titleRejection();
    if (rejection !== null) {
      setTitleStatus(rejection === "empty" ? DETAIL_TITLE_NOTICE : DETAIL_TITLE_LIMIT_NOTICE);
      setNotice(rejection === "empty" ? DETAIL_TITLE_NOTICE : DETAIL_TITLE_LIMIT_NOTICE, "error");
      return false;
    }
    if (bodyDraftRef.current.length > BODY_MAX_LENGTH) {
      setBodyStatus(DETAIL_BODY_NOTICE);
      setNotice(DETAIL_BODY_NOTICE, "error");
      return false;
    }
    const [titleFlushed, bodyFlushed] = await Promise.all([
      queueTitle().then((sent) => sent, () => false),
      queueBody().then((sent) => sent, () => false),
    ]);
    if (!active()) return false;
    if (!titleFlushed || !bodyFlushed) {
      // A rejected flush means the server never accepted the pending edit. The
      // delete must not proceed: opening the confirmation, let alone issuing
      // DELETE, would destroy an item whose latest edit was never stored.
      setNotice(DETAIL_DELETE_FLUSH_ERROR, "error");
      return false;
    }
    return true;
  }, [active, bodyDraftRef, bodyTimerRef, queueBody, queueTitle, setBodyStatus, setNotice, setTitleStatus, titleRejection, titleTimerRef]);
}
