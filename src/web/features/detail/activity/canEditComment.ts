import type { DetailComment } from "../types";

/**
 * Whether the signed-in participant may edit or delete a comment. The server
 * enforces author-only (403 otherwise); the view mirrors it so the actions are
 * never offered on someone else's comment.
 */
export function canEditComment(comment: Pick<DetailComment, "author">, meId: number | null | undefined): boolean {
  return meId !== null && meId !== undefined && comment.author.id === meId;
}
