import type { Database } from "bun:sqlite";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { parseInput } from "../../domain/validation/parseInput";
import {
  listItemAttachments as listItemAttachmentRows,
} from "../../db/repositories/attachments/listItemAttachments";
import { getItemById } from "../../db/repositories/items/getItemById";
import { toAttachmentDto } from "../dto/toAttachmentDto";
import type { AttachmentDto } from "../dto/types";

export function listItemAttachments(db: Database, itemId: number): readonly AttachmentDto[] {
  parseInput(positiveIdSchema, itemId);
  if (getItemById(db, itemId) === null) throw new NotFoundError("item", itemId);
  return listItemAttachmentRows(db, itemId).map(toAttachmentDto);
}
