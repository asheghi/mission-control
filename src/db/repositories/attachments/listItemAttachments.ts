import type { Database } from "bun:sqlite";
import type { AttachmentJoinedRow } from "../attachments";
import { ATTACHMENT_SELECT } from "./ATTACHMENT_SELECT";

export function listItemAttachments(db: Database, itemId: number): AttachmentJoinedRow[] {
  return db
    .query(`${ATTACHMENT_SELECT} WHERE a.item_id = ? AND a.state = 'committed' ORDER BY a.id ASC`)
    .all(itemId) as AttachmentJoinedRow[];
}
