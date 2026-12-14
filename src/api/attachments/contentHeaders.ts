import type { AttachmentDto } from "../../app/dto/types";
import { contentDisposition } from "./contentDisposition";

/**
 * Headers every attachment response carries.
 *
 * The security headers are not decoration. These bytes are served from the
 * application's own origin, so a file that a browser is willing to execute
 * would run with the board's privileges. Uploads are restricted to a small set
 * of image and video types for that reason, and these headers hold the line for
 * anything unforeseen: no sniffing, no script, no embedding elsewhere, and no
 * caching of credential-protected media.
 */
export function contentHeaders(attachment: AttachmentDto, mediaType: string, requestId: string): Headers {
  const headers = new Headers({
    "X-Request-Id": requestId,
    "Content-Type": mediaType,
    "Accept-Ranges": "bytes",
    // The digest of the stored bytes, which is exactly what If-Range compares.
    ...(attachment.sha256 === "" ? {} : { ETag: `"${attachment.sha256}"` }),
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self'; media-src 'self'",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Cache-Control": "private, no-store",
    "Content-Disposition": contentDisposition(attachment.filename),
  });
  return headers;
}
