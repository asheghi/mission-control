import type { Database } from "bun:sqlite";
import type { AttachmentJoinedRow } from "../attachments";
import { ATTACHMENT_SELECT } from "./ATTACHMENT_SELECT";

export function getAttachmentById(db: Database, id: number): AttachmentJoinedRow | null {
  const row = db.query(`${ATTACHMENT_SELECT} WHERE a.id = ? AND a.state = 'committed'`).get(id);
  return (row as AttachmentJoinedRow | null) ?? null;
}
