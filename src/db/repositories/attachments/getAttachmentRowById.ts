import type { Database } from "bun:sqlite";
import type { AttachmentRow } from "../attachments";
import { ATTACHMENT_COLUMNS } from "./ATTACHMENT_COLUMNS";

/**
 * The row behind an object, whatever its state. Used by the upload path to
 * finish a write it started, which is the one place a pending row is read back.
 */
export function getAttachmentRowById(db: Database, id: number): AttachmentRow | null {
  const row = db
    .query(`SELECT ${ATTACHMENT_COLUMNS} FROM attachments a WHERE a.id = ?`)
    .get(id);
  return (row as AttachmentRow | null) ?? null;
}
