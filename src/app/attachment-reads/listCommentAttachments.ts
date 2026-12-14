import type { Database } from "bun:sqlite";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { parseInput } from "../../domain/validation/parseInput";
import {
  listCommentAttachments as listCommentAttachmentRows,
} from "../../db/repositories/attachments/listCommentAttachments";
import { getCommentById } from "../../db/repositories/comments/getCommentById";
import { toAttachmentDto } from "../dto/toAttachmentDto";
import type { AttachmentDto } from "../dto/types";

export function listCommentAttachments(db: Database, commentId: number): readonly AttachmentDto[] {
  parseInput(positiveIdSchema, commentId);
  if (getCommentById(db, commentId) === null) throw new NotFoundError("comment", commentId);
  return listCommentAttachmentRows(db, commentId).map(toAttachmentDto);
}
