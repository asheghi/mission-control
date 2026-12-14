import type { Database } from "bun:sqlite";
import type { AttachmentJoinedRow } from "../attachments";
import { ATTACHMENT_SELECT } from "./ATTACHMENT_SELECT";

export function listCommentAttachments(db: Database, commentId: number): AttachmentJoinedRow[] {
  return db
    .query(`${ATTACHMENT_SELECT} WHERE a.comment_id = ? AND a.state = 'committed' ORDER BY a.id ASC`)
    .all(commentId) as AttachmentJoinedRow[];
}
