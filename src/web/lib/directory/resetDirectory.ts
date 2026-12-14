import { directoryStore } from "./directoryStore";
import { EMPTY_DIRECTORY } from "./emptyDirectory";

export function resetDirectory(): void {
  directoryStore.inflight = null;
  directoryStore.publish(EMPTY_DIRECTORY);
}
