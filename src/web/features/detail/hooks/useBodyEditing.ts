import { useCallback, useState } from "preact/hooks";
import { updateItem } from "../../../api/updateItem";
import { BODY_MAX_LENGTH } from "../constants/BODY_MAX_LENGTH";
import { DETAIL_BODY_NOTICE } from "../constants/DETAIL_BODY_NOTICE";
import { DETAIL_SAVE_ERROR } from "../constants/DETAIL_SAVE_ERROR";
import { createSettledBurstQueue } from "../queue";
import type { BodyTab } from "../types";
import { BODY_DELAY_MS } from "./BODY_DELAY_MS";
import type { DetailContext } from "./context";
import { readBodyTab } from "./readBodyTab";

/** Description autosave, plus which tab (preview or edit) is showing. */
export function useBodyEditing({ id, refs, session, notices, drafts, applyReturnedItem }: DetailContext) {
  const { bodyDraftRef, bodyTimerRef, bodyQueueRef, itemRef } = refs;
  const { active, markApplied, failAuthentication } = session;
  const { setBodyStatus, setBodyStatusQuiet, setNotice } = notices;
  const { setBodyDraftValue } = drafts;
  const [bodyTab, setBodyTabState] = useState<BodyTab>(() => readBodyTab(id));

  if (bodyQueueRef.current === null) {
    bodyQueueRef.current = createSettledBurstQueue(async (value: string) => {
      if (id === null || !active()) return;
      setBodyStatus("Saving…");
      try {
        const response = await updateItem(id, { body: value });
        if (!active()) return;
        markApplied("item");
        applyReturnedItem(response, { body: value });
        setBodyStatus(bodyDraftRef.current === value ? "Saved ✓" : "Edited");
      } catch (caught: unknown) {
        if (!active() || failAuthentication(caught)) return;
        setBodyStatus("Not saved");
        setNotice(DETAIL_SAVE_ERROR, "error");
        throw caught;
      }
    });
  }

  const queueBody = useCallback(async (): Promise<boolean> => {
    if (bodyTimerRef.current !== null) {
      window.clearTimeout(bodyTimerRef.current);
      bodyTimerRef.current = null;
    }
    const value = bodyDraftRef.current;
    if (value.length > BODY_MAX_LENGTH) {
      setBodyStatus(DETAIL_BODY_NOTICE);
      return false;
    }
    if (value === itemRef.current?.body && !bodyQueueRef.current?.isBusy()) {
      setBodyStatus("");
      return true;
    }
    await bodyQueueRef.current?.schedule(value);
    return true;
  }, [bodyDraftRef, bodyQueueRef, bodyTimerRef, itemRef, setBodyStatus]);

  // Mirrors flushTitle. The description debounce is longer than the title's, so
  // without this a description typed just before navigating away was still
  // sitting in its timer when the view unmounted and was discarded.
  const flushBody = useCallback(async (): Promise<void> => {
    if (id === null || !active()) return;
    await queueBody().catch(() => undefined);
  }, [active, id, queueBody]);

  const setBodyDraft = useCallback((value: string): void => {
    // `bodySchema` caps the body at 100000 characters; the editor enforces the
    // same bound so the draft can always be sent as it stands.
    const next = value.length > BODY_MAX_LENGTH ? value.slice(0, BODY_MAX_LENGTH) : value;
    bodyDraftRef.current = next;
    setBodyDraftValue(next);
    setBodyStatusQuiet("Edited");
    if (bodyTimerRef.current !== null) window.clearTimeout(bodyTimerRef.current);
    bodyTimerRef.current = window.setTimeout(() => { void queueBody().catch(() => undefined); }, BODY_DELAY_MS);
  }, [bodyDraftRef, bodyTimerRef, queueBody, setBodyDraftValue, setBodyStatusQuiet]);

  const setBodyTab = useCallback((tab: BodyTab): void => {
    setBodyTabState(tab);
    try { if (id !== null) sessionStorage.setItem(`wb-body-tab-${id}`, tab); } catch { /* storage can be unavailable */ }
    void queueBody().catch(() => undefined);
  }, [id, queueBody]);

  return { bodyTab, queueBody, flushBody, setBodyDraft, setBodyTab };
}
