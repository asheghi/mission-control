import { useCallback } from "preact/hooks";
import { updateItem } from "../../../api/updateItem";
import { DETAIL_SAVE_ERROR } from "../constants/DETAIL_SAVE_ERROR";
import { DETAIL_TITLE_LIMIT_NOTICE } from "../constants/DETAIL_TITLE_LIMIT_NOTICE";
import { DETAIL_TITLE_NOTICE } from "../constants/DETAIL_TITLE_NOTICE";
import { TITLE_MAX_LENGTH } from "../constants/TITLE_MAX_LENGTH";
import { createSettledBurstQueue } from "../queue";
import type { DetailContext } from "./context";
import { TITLE_DELAY_MS } from "./TITLE_DELAY_MS";

/** Title autosave: a debounced draft, one write at a time, first/latest bursts. */
export function useTitleEditing({ id, refs, session, notices, drafts, applyReturnedItem }: DetailContext) {
  const { titleDraftRef, titleTimerRef, titleQueueRef, itemRef } = refs;
  const { active, markApplied, failAuthentication } = session;
  const { setTitleStatus, setTitleStatusQuiet, setNotice } = notices;
  const { setTitleDraftValue } = drafts;

  if (titleQueueRef.current === null) {
    titleQueueRef.current = createSettledBurstQueue(async (value: string) => {
      if (id === null || !active()) return;
      setTitleStatus("Saving…");
      try {
        const response = await updateItem(id, { title: value });
        if (!active()) return;
        markApplied("item");
        // The item this write produced is authoritative for the title, so the
        // payload published over any unrelated pending intent carries it.
        applyReturnedItem(response, { title: value });
        setTitleStatus(titleDraftRef.current === value ? "Saved ✓" : "Edited");
      } catch (caught: unknown) {
        if (!active() || failAuthentication(caught)) return;
        setTitleStatus("Not saved");
        setNotice(DETAIL_SAVE_ERROR, "error");
        throw caught;
      }
    });
  }

  /**
   * Why the title draft cannot be sent, or null when it can. The server's own
   * limit is mirrored here so an over-long title is reported before it becomes
   * a 400, and the empty-title guard is preserved for edited and unedited
   * drafts alike.
   */
  const titleRejection = useCallback((): "empty" | "long" | null => {
    const value = titleDraftRef.current.trim();
    if (value === "") return "empty";
    if (value.length > TITLE_MAX_LENGTH) return "long";
    return null;
  }, [titleDraftRef]);

  const queueTitle = useCallback(async (): Promise<boolean> => {
    if (titleTimerRef.current !== null) {
      window.clearTimeout(titleTimerRef.current);
      titleTimerRef.current = null;
    }
    const value = titleDraftRef.current.trim();
    const rejection = titleRejection();
    if (rejection !== null) {
      setTitleStatus(rejection === "empty" ? DETAIL_TITLE_NOTICE : DETAIL_TITLE_LIMIT_NOTICE);
      return false;
    }
    if (value === itemRef.current?.title && !titleQueueRef.current?.isBusy()) {
      setTitleStatus("");
      return true;
    }
    await titleQueueRef.current?.schedule(value);
    return true;
  }, [itemRef, titleDraftRef, titleQueueRef, titleRejection, titleTimerRef, setTitleStatus]);

  const flushTitle = useCallback(async (): Promise<void> => {
    if (id === null || !active()) return;
    // A rejected burst is reported by its own queue; the flush only cares that
    // the pending value is no longer queued.
    await queueTitle().catch(() => undefined);
  }, [active, id, queueTitle]);

  const setTitleDraft = useCallback((value: string): void => {
    // Kept inside the server's own bounds: `titleSchema` is a trimmed 1-256
    // character string, so a value the control cannot send must not be typed
    // into it in the first place.
    const next = value.length > TITLE_MAX_LENGTH ? value.slice(0, TITLE_MAX_LENGTH) : value;
    titleDraftRef.current = next;
    setTitleDraftValue(next);
    // "Edited" must not be announced: it changes on every keystroke.
    setTitleStatusQuiet(next.trim() === "" ? DETAIL_TITLE_NOTICE : "Edited");
    if (titleTimerRef.current !== null) window.clearTimeout(titleTimerRef.current);
    titleTimerRef.current = window.setTimeout(() => { void queueTitle().catch(() => undefined); }, TITLE_DELAY_MS);
  }, [queueTitle, setTitleDraftValue, setTitleStatusQuiet, titleDraftRef, titleTimerRef]);

  return { titleRejection, queueTitle, flushTitle, setTitleDraft };
}
