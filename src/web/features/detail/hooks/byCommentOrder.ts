import type { DetailComment } from "../types";

/** Oldest first, by id, so an appended comment lands at the end of the thread. */
export function byCommentOrder(left: DetailComment, right: DetailComment): number {
  return left.id - right.id;
}
