import { ValidationError } from "../errors/ValidationError";
import type { AttachmentMediaType } from "../attachments";
import { isAcceptedMediaType } from "./isAcceptedMediaType";
import { ATTACHMENT_MEDIA_TYPES } from "./ATTACHMENT_MEDIA_TYPES";
import { sniffMediaType } from "./sniffMediaType";

/**
 * Validate a claimed media type against sniffed bytes. A mismatch is refused
 * outright: rewriting the claim would hide a lying or buggy client, and the
 * declared type is what later decides response headers.
 */
export function assertMediaTypeMatches(declared: string, prefix: Uint8Array): AttachmentMediaType {
  const normalized = declared.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!isAcceptedMediaType(normalized)) {
    throw new ValidationError(`Unsupported attachment type ${normalized === "" ? "(none)" : normalized}.`, {
      accepted: [...ATTACHMENT_MEDIA_TYPES],
    });
  }
  const sniffed = sniffMediaType(prefix);
  if (sniffed === null) {
    throw new ValidationError("The uploaded file is not a recognised image or video.");
  }
  if (sniffed !== normalized) {
    throw new ValidationError(`The uploaded file is ${sniffed}, not ${normalized}.`, {
      declared: normalized,
      detected: sniffed,
    });
  }
  return sniffed;
}
