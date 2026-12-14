import { writeTransaction } from "../../db/database/writeTransaction";
import { ForbiddenError } from "../../domain/errors/ForbiddenError";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { Actor } from "../../domain/types";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { deleteComment as deleteCommentRow } from "../../db/repositories/comments/deleteComment";
import { getCommentById } from "../../db/repositories/comments/getCommentById";
import type { ServiceContext } from "./types";

/** Only the author may delete a comment; its mentions and attachments cascade. */
export function deleteComment(ctx: ServiceContext, actor: Actor, commentId: number): void {
  const { db } = ctx;
  parseInput(positiveIdSchema, commentId);
  const itemId = writeTransaction(db, () => {
    const comment = getCommentById(db, commentId);
    if (comment === null) throw new NotFoundError("comment", commentId);
    if (comment.author_id !== actor.participantId) {
      throw new ForbiddenError("Only the author can delete a comment.");
    }
    deleteCommentRow(db, commentId);
    return comment.item_id;
  });
  ctx.events?.publish("comment.deleted", itemId);
  void ctx.drainBlobDeletions().catch(() => {});
}
