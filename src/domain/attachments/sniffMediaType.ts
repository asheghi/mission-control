import type { AttachmentMediaType } from "../attachments";
import { startsWith } from "./startsWith";
import { asciiAt } from "./asciiAt";
import { hasIsoBrand } from "./hasIsoBrand";
import { hasEbmlDocType } from "./hasEbmlDocType";

/**
 * The media type these leading bytes actually are, or null when unrecognised.
 *
 * Recognises the six accepted formats by signature. It proves the format
 * family, not that the whole file is valid media — a full parse would need a
 * real demuxer, which is out of scope for an attachment store.
 */
export function sniffMediaType(prefix: Uint8Array): AttachmentMediaType | null {
  if (startsWith(prefix, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(prefix, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(prefix, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (startsWith(prefix, [0x52, 0x49, 0x46, 0x46]) && asciiAt(prefix, 8, "WEBP")) return "image/webp";
  // ISO base media file format: a 4-byte box length, then `ftyp`, then a brand.
  if (asciiAt(prefix, 4, "ftyp") && hasIsoBrand(prefix)) return "video/mp4";
  if (startsWith(prefix, [0x1a, 0x45, 0xdf, 0xa3]) && hasEbmlDocType(prefix, "webm")) return "video/webm";
  return null;
}
