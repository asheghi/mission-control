import { ATTACHMENT_MAX_BYTES } from "./ATTACHMENT_MAX_BYTES";
import { mediaKindOf } from "./mediaKindOf";

export function maxBytesFor(mediaType: string): number {
  return ATTACHMENT_MAX_BYTES[mediaKindOf(mediaType)];
}
