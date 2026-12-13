// Shell-level commands any view can trigger without prop drilling: open the
// create-item dialog (optionally prefilled) or the command palette.
import type { Priority, WorkItemType, WorkStatus } from "../../domain/types";

export interface CreateItemDefaults {
  readonly parentId?: number;
  readonly type?: WorkItemType;
  readonly status?: WorkStatus;
  readonly priority?: Priority;
  readonly assigneeId?: number;
}

type Listener<T> = (value: T) => void;

function channel<T>() {
  const listeners = new Set<Listener<T>>();
  return {
    emit(value: T): void {
      for (const listener of listeners) listener(value);
    },
    listen(listener: Listener<T>): () => void {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

export const createItemRequests = channel<CreateItemDefaults>();
export const paletteRequests = channel<void>();
/** Fired after the shell creates an item, so the active view can refresh at once. */
export const itemCreated = channel<number>();

export function openCreateItem(defaults: CreateItemDefaults = {}): void {
  createItemRequests.emit(defaults);
}

export function openCommandPalette(): void {
  paletteRequests.emit();
}
