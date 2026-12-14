import type { BacklogItem } from "../types";
import type { BacklogMoveDirection } from "../moves";
import { backlogItemLabel } from "./backlogItemLabel";

/**
 * Why this row cannot move in `direction`, in the words a screen reader will
 * read from the disabled control's own label.
 */
export function backlogMoveDirectionReason(
  item: BacklogItem,
  direction: BacklogMoveDirection,
): string {
  const name = backlogItemLabel(item);
  switch (direction) {
    case "up":
      return `Cannot move ${name} up one place: it is already the first item in this group`;
    case "down":
      return `Cannot move ${name} down one place: it is already the last item in this group`;
    case "indent":
      return `Cannot make ${name} a child of the previous item: it has no previous sibling`;
    case "outdent":
      return `Cannot move ${name} out of its parent: it is already at the top level`;
    default:
      // Unreachable for a typed caller; kept so an unexpected id cannot render
      // an unlabelled control.
      return `Cannot move ${name} in that direction`;
  }
}
