import type { BacklogItem } from "../types";
import { rootRefusalMessage } from "./rootRefusalMessage";
import { backlogItemLabel } from "./backlogItemLabel";

/**
 * Why a locally refused move was refused, in the user's words.
 *
 * The pointer path and the keyboard path both ask this, so a Task dropped at
 * the top level and the same rule hit by a move button cannot explain
 * themselves differently. Callers only ask once they know the move will not be
 * issued, so every branch here describes a real refusal; a `null` parentId
 * with a non-Task item is therefore not reachable.
 */
export function dropRefusalMessage(item: BacklogItem, parentId: number | null): string {
  if (item.type === "task" && parentId === null) return rootRefusalMessage(item);
  return `Cannot move ${backlogItemLabel(item)} there.`;
}
