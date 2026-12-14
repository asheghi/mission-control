import type { AttachmentKind } from "../attachments";

export function mediaKindOf(mediaType: string): AttachmentKind {
  return mediaType.startsWith("video/") ? "video" : "image";
}
