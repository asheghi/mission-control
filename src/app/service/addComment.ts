import { z } from "zod";
import { writeTransaction } from "../../db/database/writeTransaction";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { Actor } from "../../domain/types";
import { commentBodySchema } from "../../domain/validation/commentBodySchema";
import { parseInput } from "../../domain/validation/parseInput";
import { createComment } from "../../db/repositories/comments/createComment";
import { getItemById } from "../../db/repositories/items/getItemById";
import { updateItem as updateItemRow } from "../../db/repositories/items/updateItem";
import { replaceCommentMentions } from "../../db/repositories/mentions/replaceCommentMentions";
import { toCommentDto } from "../dto/toCommentDto";
import { toParticipantDto } from "../dto/toParticipantDto";
import type { CommentDto, ParticipantDto } from "../dto/types";
import { listJoinedComment } from "./listJoinedComment";
import { resolveMentionParticipants } from "./resolveMentionParticipants";
import type { ServiceContext } from "./types";

const addCommentInputSchema = z.strictObject({ body: commentBodySchema });

export function addComment(
  ctx: ServiceContext,
  actor: Actor,
  itemId: number,
  input: unknown,
): { comment: CommentDto; mentionedParticipants: readonly ParticipantDto[] } {
  const { db } = ctx;
  const parsed = parseInput(addCommentInputSchema, input);
  const now = ctx.clock.now();
  const result = writeTransaction(db, () => {
    const item = getItemById(db, itemId);
    if (item === null) throw new NotFoundError("item", itemId);

    const mentioned = resolveMentionParticipants(db, parsed.body);
    const comment = createComment(db, {
      itemId,
      authorId: actor.participantId,
      body: parsed.body,
      createdAt: now,
    });
    if (mentioned.length > 0) {
      replaceCommentMentions(db, itemId, comment.id, mentioned.map((p) => p.id), now);
    }
    // A comment is activity: bump the item timestamp without a field history row.
    updateItemRow(db, itemId, {}, now);
    return { comment, mentioned };
  });
  ctx.events?.publish("comment.created", itemId);
  return {
    comment: toCommentDto(listJoinedComment(db, result.comment.id)),
    mentionedParticipants: result.mentioned.map(toParticipantDto),
  };
}
