import type { Database } from "bun:sqlite";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { getAttachmentById } from "../../db/repositories/attachments/getAttachmentById";
import { toAttachmentDto } from "../dto/toAttachmentDto";
import type { AttachmentDto } from "../dto/types";

export function getAttachment(db: Database, attachmentId: number): AttachmentDto {
  parseInput(positiveIdSchema, attachmentId);
  const row = getAttachmentById(db, attachmentId);
  if (row === null) throw new NotFoundError("attachment", attachmentId);
  return toAttachmentDto(row);
}
