import { useCallback, useState } from "preact/hooks";
import { ApiError } from "../../../api/ApiError";
import { addRelationship as addRelationshipRequest } from "../../../api/addRelationship";
import { createItem } from "../../../api/createItem";
import { removeRelationship as removeRelationshipRequest } from "../../../api/removeRelationship";
import { updateItem } from "../../../api/updateItem";
import { DETAIL_SAVE_ERROR } from "../constants/DETAIL_SAVE_ERROR";
import type { DetailState } from "../types";
import type { DetailContext } from "./context";

/** Parent, sub-tasks, and item links: each write is confirmed by a background refresh. */
export function useDetailRelationships({ id, session, notices, refresh }: DetailContext) {
  const { active, markApplied, failAuthentication } = session;
  const { setNotice } = notices;
  const [relationshipsBusy, setRelationshipsBusy] = useState(false);

  const setParent = useCallback(async (parentId: number | null): Promise<boolean> => {
    if (id === null || !active() || relationshipsBusy) return false;
    setRelationshipsBusy(true);
    try {
      await updateItem(id, { parentId });
      if (!active()) return false;
      markApplied("item");
      setNotice(parentId === null ? "Parent removed." : `Parent set to item #${parentId}.`, "success");
      await refresh(true);
      return true;
    } catch (caught: unknown) {
      if (!active() || failAuthentication(caught)) return false;
      setNotice(caught instanceof ApiError && caught.status === 400
        ? caught.message
        : DETAIL_SAVE_ERROR, "error");
      return false;
    } finally {
      if (active()) setRelationshipsBusy(false);
    }
  }, [active, failAuthentication, id, markApplied, refresh, relationshipsBusy, setNotice]);

  const createSubtask = useCallback(async (title: string): Promise<boolean> => {
    const value = title.trim();
    if (id === null || value === "" || !active() || relationshipsBusy) return false;
    setRelationshipsBusy(true);
    try {
      await createItem({ title: value, parentId: id, type: "task" });
      if (!active()) return true;
      markApplied("item");
      setNotice("Sub-task added.", "success");
      await refresh(true);
      return true;
    } catch (caught: unknown) {
      if (!active() || failAuthentication(caught)) return false;
      setNotice(DETAIL_SAVE_ERROR, "error");
      return false;
    } finally {
      if (active()) setRelationshipsBusy(false);
    }
  }, [active, failAuthentication, id, markApplied, refresh, relationshipsBusy, setNotice]);

  const addRelationship = useCallback(async (name: Parameters<DetailState["addRelationship"]>[0], itemId: number): Promise<boolean> => {
    if (id === null || !active() || relationshipsBusy) return false;
    setRelationshipsBusy(true);
    try {
      await addRelationshipRequest(id, { name, itemId });
      if (!active()) return false;
      markApplied("item");
      setNotice("Link added.", "success");
      await refresh(true);
      return true;
    } catch (caught: unknown) {
      if (!active() || failAuthentication(caught)) return false;
      setNotice(caught instanceof ApiError ? caught.message : DETAIL_SAVE_ERROR, "error");
      return false;
    } finally { if (active()) setRelationshipsBusy(false); }
  }, [active, failAuthentication, id, markApplied, refresh, relationshipsBusy, setNotice]);

  const removeRelationship = useCallback((relationshipId: number): void => {
    if (id === null || !active() || relationshipsBusy) return;
    setRelationshipsBusy(true);
    void removeRelationshipRequest(id, relationshipId).then(() => {
      if (!active()) return;
      markApplied("item");
      setNotice("Link removed.", "success");
      void refresh(true);
    }).catch((caught: unknown) => {
      if (!active() || failAuthentication(caught)) return;
      setNotice(DETAIL_SAVE_ERROR, "error");
    }).finally(() => { if (active()) setRelationshipsBusy(false); });
  }, [active, failAuthentication, id, markApplied, refresh, relationshipsBusy, setNotice]);

  return { relationshipsBusy, setParent, createSubtask, addRelationship, removeRelationship };
}
