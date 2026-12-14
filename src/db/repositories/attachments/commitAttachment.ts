import type { Database } from "bun:sqlite";
import type { AttachmentRow } from "../attachments";
import { ATTACHMENT_RETURNING_COLUMNS } from "./ATTACHMENT_RETURNING_COLUMNS";

/**
 * Promote a pending row to `committed`.
 *
 * Returns null when the row vanished while its bytes were in flight — the
 * parent was deleted, for instance. The caller must then delete the object it
 * just wrote instead of leaving an orphan.
 */
export function commitAttachment(
  db: Database,
  id: number,
  input: { readonly sizeBytes: number; readonly sha256: string; readonly committedAt: string },
): AttachmentRow | null {
  const row = db
    .query(
      "UPDATE attachments SET state = 'committed', size_bytes = ?, sha256 = ?, committed_at = ? " +
        `WHERE id = ? AND state = 'pending' RETURNING ${ATTACHMENT_RETURNING_COLUMNS}`,
    )
    .get(input.sizeBytes, input.sha256, input.committedAt, id);
  return (row as AttachmentRow | null) ?? null;
}
