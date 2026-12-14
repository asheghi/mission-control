import type { BacklogMoveDirection } from "../moves";

/** Alt+Arrow → move direction; the same gestures the row menu advertises. */
export const KEY_DIRECTIONS: Readonly<Record<string, BacklogMoveDirection>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowRight: "indent",
  ArrowLeft: "outdent",
};
