import type { Database } from "bun:sqlite";
import type { BlobRange, BlobStore } from "../../storage/types";
import { ConflictError } from "../../domain/errors/ConflictError";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import { getAttachmentRowById } from "../../db/repositories/attachments/getAttachmentRowById";
import type { AttachmentDto } from "../dto/types";
import { getAttachment } from "./getAttachment";
import { openBlob } from "./openBlob";

export async function openAttachment(
  db: Database,
  blobs: BlobStore | undefined,
  attachmentId: number,
  range?: BlobRange,
): Promise<{ attachment: AttachmentDto; body: ReadableStream<Uint8Array>; size: number; mediaType: string }> {
  const attachment = getAttachment(db, attachmentId);
  const row = getAttachmentRowById(db, attachmentId);
  if (row === null) throw new NotFoundError("attachment", attachmentId);
  if (blobs === undefined) throw new ConflictError("No attachment storage is configured for this board.");
  const opened = await openBlob(blobs, row.storage_key, range);
  return { attachment, body: opened.body, size: opened.size, mediaType: row.media_type };
}
