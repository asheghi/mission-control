// Board-wide reference data every view needs: who "I" am, the participants
// (assignees, mentions) and the labels. Loaded once per sign-in and refreshed
// by the shell when a participant or label event arrives, so pickers in every
// view read the same snapshot instead of each fetching its own copy.
import type { Directory } from "./directoryTypes";
import { EMPTY_DIRECTORY } from "./emptyDirectory";

export const directoryStore = {
  snapshot: EMPTY_DIRECTORY,
  inflight: null as Promise<void> | null,
  listeners: new Set<(value: Directory) => void>(),
  publish(next: Directory): void {
    directoryStore.snapshot = next;
    for (const listener of directoryStore.listeners) listener(next);
  },
};
