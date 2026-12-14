import type { AttachmentMediaType } from "../attachments";
import { ATTACHMENT_MEDIA_TYPES } from "./ATTACHMENT_MEDIA_TYPES";

export function isAcceptedMediaType(value: string): value is AttachmentMediaType {
  return (ATTACHMENT_MEDIA_TYPES as readonly string[]).includes(value);
}
