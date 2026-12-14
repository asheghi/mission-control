import { useCallback, useState } from "preact/hooks";
import { updateItem } from "../../../api/updateItem";
import { DETAIL_SAVE_ERROR } from "../constants/DETAIL_SAVE_ERROR";
import { createSettledBurstQueue } from "../queue";
import type { SettledBurstQueue } from "../queue";
import type { FieldName, FieldPatch } from "../reconciliation";
import { FIELD_NAMES } from "../reconciliation/FIELD_NAMES";
import { patchValue } from "../reconciliation/patchValue";
import { reapplyIntent } from "../reconciliation/reapplyIntent";
import { withFields } from "../reconciliation/withFields";
import type { DetailItem } from "../types";
import type { DetailContext } from "./context";

/** Status, priority, type, assignee, due date, estimate: one first/latest queue per field. */
export function useFieldPatching({ id, refs, session, notices, server, refresh, applyReturnedItem }: DetailContext) {
  const { fieldQueuesRef, fieldIntentRef, fieldWriteSeqRef, itemRef, participantsRef, mountedRef, terminalRef } = refs;
  const { active, markApplied, failAuthentication } = session;
  const { setNotice } = notices;
  const { publishItem } = server;
  const [fieldsBusy, setFieldsBusy] = useState(false);

  const ensureFieldQueue = useCallback((field: FieldName): SettledBurstQueue<FieldPatch> => {
    const existing = fieldQueuesRef.current.get(field);
    if (existing !== undefined) return existing;
    const queue = createSettledBurstQueue<FieldPatch>(async (patch) => {
      if (id === null || !active()) return;
      const value = patchValue(patch, field);
      const writeSeq = (fieldWriteSeqRef.current.get(field) ?? 0) + 1;
      fieldWriteSeqRef.current.set(field, writeSeq);
      try {
        const response = await updateItem(id, { ...patch });
        if (!active()) return;
        markApplied("item");
        // This write is confirmed for its own field, so the intent that asked
        // for it is settled — but only if no newer write for the same field has
        // been enqueued since, which would still be represented on screen by a
        // later intent of its own.
        if (fieldWriteSeqRef.current.get(field) === writeSeq
          && fieldIntentRef.current.get(field) === value) {
          fieldIntentRef.current.delete(field);
        }
        applyReturnedItem(response, patch);
        if (fieldIntentRef.current.get(field) === undefined) setNotice("Saved.");
      } catch (caught: unknown) {
        if (!active() || failAuthentication(caught)) return;
        const settled = fieldWriteSeqRef.current.get(field) === writeSeq;
        if (settled && fieldIntentRef.current.get(field) === value) {
          // Only the intent this write carried is cleared. A newer local choice
          // is still pending and must stay on screen.
          fieldIntentRef.current.delete(field);
        }
        setNotice(DETAIL_SAVE_ERROR, "error");
        // Roll the field back to authoritative state. The refresh receives no
        // mutation mark: it may have been in flight before this write was even
        // attempted, in which case its payload is not guaranteed to describe
        // this item, and the payload is worth having then anyway.
        const published = await refresh(true);
        if (published) {
          // The payload carries every pending intent, so a newer choice that
          // arrived while this write failed is still what the user sees.
          if (settled && active()) setNotice(DETAIL_SAVE_ERROR);
        } else if (settled && active()) {
          // No authoritative payload arrived, so the rejected value is undone
          // here: leaving it on screen would claim a write that never happened.
          const current = itemRef.current;
          if (current !== null) {
            publishItem(reapplyIntent(current, field, fieldIntentRef.current.get(field), participantsRef.current));
          }
        }
        if (settled) throw caught;
      }
    });
    fieldQueuesRef.current.set(field, queue);
    return queue;
  }, [active, applyReturnedItem, failAuthentication, fieldIntentRef, fieldQueuesRef, fieldWriteSeqRef, id, itemRef, markApplied, participantsRef, publishItem, refresh, setNotice]);

  const publishFieldsBusy = useCallback((): void => {
    let busy = false;
    for (const queue of fieldQueuesRef.current.values()) if (queue.isBusy()) busy = true;
    setFieldsBusy(busy);
  }, [fieldQueuesRef]);

  const patchField = useCallback((patch: FieldPatch): void => {
    if (id === null || !active()) return;
    const fields = FIELD_NAMES.filter((field) => patchValue(patch, field) !== undefined);
    if (fields.length === 0) return;
    if (patch.assigneeId !== undefined && patch.assigneeId !== null
      && !participantsRef.current.some((participant) => participant.id === patch.assigneeId)) {
      setNotice("Choose a valid assignee.", "error");
      return;
    }
    // Optimistic intent: apply locally at once, per field, so a rapid change to
    // one control never shows another control's stale value.
    const current = itemRef.current;
    if (current !== null) {
      for (const field of fields) fieldIntentRef.current.set(field, patchValue(patch, field));
      publishItem(withFields(current, patch, participantsRef.current));
    }
    for (const field of fields) {
      const queue = ensureFieldQueue(field);
      const intent = patchValue(patch, field);
      const single: FieldPatch = field === "status"
        ? { status: intent as DetailItem["status"] }
        : field === "type"
          ? { type: intent as DetailItem["type"] }
          : field === "priority"
            ? { priority: intent as DetailItem["priority"] }
            : field === "dueDate"
              ? { dueDate: intent as string | null }
              : field === "estimate"
                ? { estimate: intent as number | null }
                : { assigneeId: intent as number | null };
      void queue.schedule(single)
        .catch(() => undefined)
        .finally(() => { if (mountedRef.current && !terminalRef.current) publishFieldsBusy(); });
    }
    publishFieldsBusy();
  }, [active, ensureFieldQueue, fieldIntentRef, id, itemRef, mountedRef, participantsRef, publishFieldsBusy, publishItem, setNotice, terminalRef]);

  return { fieldsBusy, patchField };
}
