import type { SavedView } from "./types";

const STORAGE_KEY = "workboard.list.views";
const MAX_VIEWS = 30;
const MAX_NAME = 60;

function read(): SavedView[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry: unknown): SavedView[] => {
      if (entry === null || typeof entry !== "object") return [];
      const { name, query } = entry as Record<string, unknown>;
      return typeof name === "string" && typeof query === "string" ? [{ name: name.slice(0, MAX_NAME), query }] : [];
    }).slice(0, MAX_VIEWS);
  } catch {
    return [];
  }
}

function write(views: readonly SavedView[]): readonly SavedView[] {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(views));
  } catch {
    // Private mode or a full quota: the views last for this page only.
  }
  return views;
}

/**
 * Named All-work views (filters, search, and sort), kept in this browser.
 * Saving under an existing name replaces that view.
 */
export const savedViewsStore = {
  list: read,
  save(name: string, query: string): readonly SavedView[] {
    const trimmed = name.trim().slice(0, MAX_NAME);
    const rest = read().filter((view) => view.name.toLowerCase() !== trimmed.toLowerCase());
    return write([...rest, { name: trimmed, query }].slice(-MAX_VIEWS));
  },
  remove(name: string): readonly SavedView[] {
    return write(read().filter((view) => view.name !== name));
  },
};
