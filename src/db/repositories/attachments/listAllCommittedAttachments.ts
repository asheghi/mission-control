import type { Database } from "bun:sqlite";
import type { AttachmentRow } from "../attachments";
import { ATTACHMENT_COLUMNS } from "./ATTACHMENT_COLUMNS";

/** Every committed attachment, for maintenance passes that must see all of them. */
export function listAllCommittedAttachments(db: Database): AttachmentRow[] {
  return db
    .query(`SELECT ${ATTACHMENT_COLUMNS} FROM attachments a WHERE a.state = 'committed' ORDER BY a.id ASC`)
    .all() as AttachmentRow[];
}
