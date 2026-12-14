import { useCallback, useState } from "preact/hooks";
import { createItem } from "../../../api/createItem";
import { WORK_ITEM_TYPES } from "../../../../domain/types/WORK_ITEM_TYPES";
import type { WorkItemType } from "../../../../domain/types";
import type { BacklogApi } from "../hooks";
import { BACKLOG_ADD_ERROR } from "./BACKLOG_ADD_ERROR";
import { DEFAULT_QUICK_ADD_TYPE } from "./DEFAULT_QUICK_ADD_TYPE";
import type { BacklogSession } from "./useBacklogSession";

function isQuickAddType(value: unknown): value is WorkItemType {
  return typeof value === "string" && (WORK_ITEM_TYPES as readonly string[]).includes(value);
}

/** Creating a top-level item from the quick-add row, then re-reading the backlog. */
export function useBacklogQuickAdd(api: BacklogApi, session: BacklogSession, refreshBacklog: (preserveMessage?: boolean) => Promise<boolean>) {
  const { isActive, mountedRef, terminalRef, resets, terminalAuthentication } = session;
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState("");
  const [addNotice, setAddNotice] = useState("");
  const [quickAddType, setQuickAddType] = useState<WorkItemType>(DEFAULT_QUICK_ADD_TYPE);

  const stopAdding = useCallback((): void => {
    setAdding(false);
  }, []);
  resets.current.add(stopAdding);

  const addItem = useCallback((title: string): void => {
    const trimmed = title.trim();
    if (!isActive() || trimmed === "" || adding) return;
    setAdding(true);
    setAddError("");
    setAddNotice("");
    // A top-level item can never be a Task, so the picker does not offer one;
    // the guard repeats the rule rather than trusting the control's options.
    const requested: unknown = quickAddType;
    const type: WorkItemType = isQuickAddType(requested) && requested !== "task" ? requested : DEFAULT_QUICK_ADD_TYPE;
    void createItem({ title: trimmed, type }).then(async () => {
      if (!isActive()) return;
      const added = await refreshBacklog(true);
      if (!isActive()) return;
      if (added) setAddNotice(`Added “${trimmed}” to the backlog.`);
      else setAddError(BACKLOG_ADD_ERROR);
    }).catch((caught: unknown) => {
      if (!isActive() || terminalAuthentication(caught)) return;
      setAddError(BACKLOG_ADD_ERROR);
    }).finally(() => {
      if (mountedRef.current && !terminalRef.current) setAdding(false);
    });
  }, [adding, api, isActive, mountedRef, quickAddType, refreshBacklog, terminalAuthentication, terminalRef]);

  return { adding, addError, addNotice, quickAddType, setQuickAddType, addItem };
}
