import type { Database } from "bun:sqlite";
import type { AttachmentRow } from "../attachments";
import { ATTACHMENT_COLUMNS } from "./ATTACHMENT_COLUMNS";

export function listPendingAttachments(db: Database): AttachmentRow[] {
  return db
    .query(`SELECT ${ATTACHMENT_COLUMNS} FROM attachments a WHERE a.state = 'pending' ORDER BY a.created_at ASC, a.id ASC`)
    .all() as AttachmentRow[];
}
