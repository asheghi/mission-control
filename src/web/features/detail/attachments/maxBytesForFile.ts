import { ACCEPTED_TYPES } from "./ACCEPTED_TYPES";
import { ATTACHMENT_MAX_BYTES } from "./ATTACHMENT_MAX_BYTES";

/**
 * The largest size allowed for a file, by the type the browser reports.
 *
 * This mirrors the server's caps so a doomed upload is refused before it starts.
 * The server remains authoritative: it re-checks the declared type against the
 * bytes and enforces the cap while streaming, so a client that lies here only
 * wastes its own bandwidth.
 */
export function maxBytesForFile(file: File): number | null {
  // An explicit list, not a prefix test. `image/svg+xml` starts with `image/`
  // and is deliberately refused by the server — treating it as an image here
  // would send a file the client had already promised would work, and the user
  // would learn about it from a server error instead of instantly.
  if (ACCEPTED_TYPES.has(file.type)) {
    return file.type.startsWith("video/") ? ATTACHMENT_MAX_BYTES.video : ATTACHMENT_MAX_BYTES.image;
  }
  return null;
}
