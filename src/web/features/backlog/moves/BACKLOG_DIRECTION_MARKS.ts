import type { BacklogMoveDirection } from "../moves";

/** The arrow/mark drawn for a direction; the label carries the meaning. */
export const BACKLOG_DIRECTION_MARKS: Readonly<Record<BacklogMoveDirection, string>> = {
  up: "\u2191",
  down: "\u2193",
  indent: "\u21b3",
  outdent: "\u21b0",
};
