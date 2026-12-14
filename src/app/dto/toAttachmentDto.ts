import { mediaKindOf } from "../../domain/attachments/mediaKindOf";
import type { AttachmentJoinedRow } from "../../db/repositories/attachments";
import { attachmentContentPath } from "./attachmentContentPath";
import type { AttachmentDto } from "./types";

/** Map a committed, fully described attachment row to its wire shape. */
export function toAttachmentDto(row: AttachmentJoinedRow): AttachmentDto {
  // A committed row always carries size, hash, and commit time (the table's
  // CHECK guarantees it); these fallbacks exist only so the mapper itself is
  // total and never throws on a row that slipped in another way.
  return {
    id: row.id,
    itemId: row.item_id,
    commentId: row.comment_id,
    filename: row.filename,
    mediaType: row.media_type,
    kind: mediaKindOf(row.media_type),
    sizeBytes: row.size_bytes ?? 0,
    sha256: row.sha256 ?? "",
    uploadedBy: { id: row.created_by, name: row.created_by_name, kind: row.created_by_kind },
    createdAt: row.created_at,
    committedAt: row.committed_at ?? row.created_at,
    contentPath: attachmentContentPath(row.id),
  };
}
