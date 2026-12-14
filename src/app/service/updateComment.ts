import { z } from "zod";
import { writeTransaction } from "../../db/database/writeTransaction";
import { ForbiddenError } from "../../domain/errors/ForbiddenError";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { Actor } from "../../domain/types";
import { commentBodySchema } from "../../domain/validation/commentBodySchema";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { getCommentById } from "../../db/repositories/comments/getCommentById";
import { updateCommentBody } from "../../db/repositories/comments/updateCommentBody";
import { replaceCommentMentions } from "../../db/repositories/mentions/replaceCommentMentions";
import { toCommentDto } from "../dto/toCommentDto";
import type { CommentDto } from "../dto/types";
import { listJoinedComment } from "./listJoinedComment";
import { resolveMentionParticipants } from "./resolveMentionParticipants";
import type { ServiceContext } from "./types";

const updateCommentInputSchema = z.strictObject({ body: commentBodySchema });

/** Only the author may edit a comment; mentions are re-resolved from the new body. */
export function updateComment(ctx: ServiceContext, actor: Actor, commentId: number, input: unknown): CommentDto {
  const { db } = ctx;
  parseInput(positiveIdSchema, commentId);
  const parsed = parseInput(updateCommentInputSchema, input);
  const now = ctx.clock.now();
  const itemId = writeTransaction(db, () => {
    const comment = getCommentById(db, commentId);
    if (comment === null) throw new NotFoundError("comment", commentId);
    if (comment.author_id !== actor.participantId) {
      throw new ForbiddenError("Only the author can edit a comment.");
    }
    if (comment.body === parsed.body) return null;
    updateCommentBody(db, commentId, parsed.body, now);
    const mentioned = resolveMentionParticipants(db, parsed.body);
    replaceCommentMentions(db, comment.item_id, commentId, mentioned.map((p) => p.id), now);
    return comment.item_id;
  });
  if (itemId !== null) ctx.events?.publish("comment.updated", itemId);
  return toCommentDto(listJoinedComment(db, commentId));
}
