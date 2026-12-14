import type { ATTACHMENT_MEDIA_TYPES } from "./attachments/ATTACHMENT_MEDIA_TYPES";
import type { ATTACHMENT_KINDS } from "./attachments/ATTACHMENT_KINDS";

export type AttachmentMediaType = (typeof ATTACHMENT_MEDIA_TYPES)[number];

export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];
