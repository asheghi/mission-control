import type { AttachmentKind } from "../attachments";
import { MEBIBYTE } from "./MEBIBYTE";

/** Per-kind caps. Enforced while streaming, never after the bytes have landed. */
export const ATTACHMENT_MAX_BYTES: Readonly<Record<AttachmentKind, number>> = {
  image: 20 * MEBIBYTE,
  video: 250 * MEBIBYTE,
};
