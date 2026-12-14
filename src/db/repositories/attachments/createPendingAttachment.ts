import type { Database } from "bun:sqlite";
import type { AttachmentRow } from "../attachments";
import { ATTACHMENT_RETURNING_COLUMNS } from "./ATTACHMENT_RETURNING_COLUMNS";

/**
 * Reserve a row before its bytes exist.
 *
 * The row is `pending` so the serving and listing paths never see a half-written
 * upload. The order matters: a row with no object is invisible and cheap, an
 * object with no row is an orphan that only maintenance can find.
 */
export function createPendingAttachment(
  db: Database,
  input: {
    readonly itemId: number | null;
    readonly commentId: number | null;
    readonly storageKey: string;
    readonly filename: string;
    readonly mediaType: string;
    readonly createdBy: number;
    readonly createdAt: string;
  },
): AttachmentRow {
  const row = db
    .query(
      "INSERT INTO attachments (item_id, comment_id, storage_key, filename, media_type, state, created_by, created_at) " +
        `VALUES (?, ?, ?, ?, ?, 'pending', ?, ?) RETURNING ${ATTACHMENT_RETURNING_COLUMNS}`,
    )
    .get(
      input.itemId,
      input.commentId,
      input.storageKey,
      input.filename,
      input.mediaType,
      input.createdBy,
      input.createdAt,
    );
  return row as AttachmentRow;
}
