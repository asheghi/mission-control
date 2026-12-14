// Module-level store behind toast() and <Toaster/>: one list, one set of
// subscribers, and the auto-dismiss timers.
import type { ToastEntry, ToastInput } from "./toastTypes";

const DEFAULT_DURATION_MS = 4000;
const MAX_VISIBLE = 4;
let nextId = 1;
let entries: ToastEntry[] = [];
const listeners = new Set<(entries: ToastEntry[]) => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit(): void {
  for (const listener of listeners) listener(entries);
}

export const toastStore = {
  current(): ToastEntry[] {
    return entries;
  },
  subscribe(listener: (entries: ToastEntry[]) => void): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  dismiss(id: number): void {
    const timer = timers.get(id);
    if (timer !== undefined) clearTimeout(timer);
    timers.delete(id);
    entries = entries.filter((entry) => entry.id !== id);
    emit();
  },
  push(value: ToastInput): number {
    const id = nextId++;
    entries = [...entries, { ...value, id }].slice(-MAX_VISIBLE);
    timers.set(id, setTimeout(() => { toastStore.dismiss(id); }, value.durationMs ?? DEFAULT_DURATION_MS));
    emit();
    return id;
  },
};
