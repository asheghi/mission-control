import { useCallback, useState } from "preact/hooks";
import { LIST_COLUMNS } from "./LIST_COLUMNS";
import type { ColumnVisibility, ListColumnId } from "./types";

const STORAGE_KEY = "workboard.list.columns";

function defaults(): Set<ListColumnId> {
  return new Set(LIST_COLUMNS.filter((column) => column.hiddenByDefault !== true).map((column) => column.id));
}

function load(): Set<ListColumnId> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return defaults();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaults();
    return new Set(LIST_COLUMNS.map((column) => column.id).filter((id) => parsed.includes(id)));
  } catch {
    return defaults();
  }
}

function persist(visible: ReadonlySet<ListColumnId>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...visible]));
  } catch {
    // Private mode or a full quota: the choice lasts for this page only.
  }
}

/** Which optional columns the table shows, remembered per browser. */
export function useColumnVisibility(): ColumnVisibility {
  const [visible, setVisible] = useState<ReadonlySet<ListColumnId>>(load);
  const toggle = useCallback((id: ListColumnId): void => {
    setVisible((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      persist(next);
      return next;
    });
  }, []);
  const reset = useCallback((): void => {
    const next = defaults();
    persist(next);
    setVisible(next);
  }, []);
  return { visible, toggle, reset };
}
