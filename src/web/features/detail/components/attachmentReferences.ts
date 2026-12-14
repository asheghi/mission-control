import type { UploadedAttachment } from "../attachments";

/**
 * Markdown references for uploaded files, built from the file/id pairs the hook
 * returns rather than from positions.
 *
 * Uploads complete out of order, so zipping ids against the input array would
 * name a fast file after a slow one and mislabel everything after a failure.
 */
export function attachmentReferences(uploaded: readonly UploadedAttachment[]): string {
  return uploaded
    .map((entry) => `![${entry.file.name || "attachment"}](/api/attachments/${entry.id}/content)`)
    .join("\n");
}
